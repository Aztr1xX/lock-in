#!/usr/bin/env python3
"""Turn a design-canvas mockup (.dc.html) into a Svelte 5 component.

The mockup's markup, CSS and logic class are kept as they are, so the component looks and
behaves exactly like the approved mockup; the app then feeds it real data. Holes ({{x}}) become
{v.x}, <sc-if>/<sc-for> become {#if}/{#each}, React-style events become Svelte ones, and the CSS
is scoped under .dc-<Name> with its keyframes renamed so mockups can't clash.

usage: dc2svelte.py input.dc.html Output.svelte [--name Name]
"""
import json, re, sys, os, html
from html.parser import HTMLParser

VOID = {'br', 'img', 'input', 'hr', 'meta', 'link', 'source', 'area', 'col', 'wbr'}


class Balancer(HTMLParser):
    """Re-emits markup with every element properly closed, the way a browser would read it."""

    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.out, self.stack = [], []

    def handle_starttag(self, tag, attrs):
        raw = self.get_starttag_text()
        self.out.append(raw)
        if tag not in VOID:
            self.stack.append((tag, re.match(r'<([\w:-]+)', raw).group(1)))

    def handle_startendtag(self, tag, attrs):
        self.out.append(self.get_starttag_text())

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        if tag not in [t for t, _ in self.stack]:
            return  # stray closing tag: the browser ignores it too
        while self.stack:
            t, orig = self.stack.pop()
            self.out.append(f'</{orig}>')
            if t == tag:
                break

    def handle_data(self, d):
        self.out.append(d)

    def handle_entityref(self, name):
        self.out.append(f'&{name};')

    def handle_charref(self, name):
        self.out.append(f'&#{name};')

    def handle_comment(self, d):
        pass


def balance(body):
    b = Balancer()
    b.feed(body)
    b.close()
    while b.stack:
        b.out.append(f'</{b.stack.pop()[1]}>')
    return ''.join(b.out)

EVENTS = {'onClick': 'onclick', 'onKeyDown': 'onkeydown', 'onKeyUp': 'onkeyup', 'onInput': 'oninput', 'onChange': 'onchange',
          'onPointerDown': 'onpointerdown', 'onPointerUp': 'onpointerup', 'onPointerLeave': 'onpointerleave',
          'onPointerEnter': 'onpointerenter', 'onMouseEnter': 'onmouseenter', 'onMouseLeave': 'onmouseleave',
          'onFocus': 'onfocus', 'onBlur': 'onblur', 'onSubmit': 'onsubmit', 'onAnimationEnd': 'onanimationend'}
RENAME = {'autoFocus': 'autofocus'}
LIT = re.compile(r'^\s*(true|false|null|-?\d+(\.\d+)?|\'[^\']*\'|"[^"]*")\s*$')


def split_parts(src):
    m = re.search(r'<helmet>(.*?)</helmet>', src, re.S)
    helmet = m.group(1) if m else ''
    body = src[m.end():] if m else src[src.index('<x-dc>') + 6:]
    body = body[:body.index('</x-dc>')]
    css = '\n'.join(re.findall(r'<style>(.*?)</style>', helmet, re.S))
    sm = re.search(r'<script type="text/x-dc" data-dc-script(?: data-props=\'(.*?)\')?>(.*?)</script>', src, re.S)
    props = json.loads(sm.group(1)) if sm and sm.group(1) else {}
    code = sm.group(2) if sm else 'class Component extends DCLogic { renderVals() { return {}; } }'
    return body, css, props, code


def scope_css(css, name):
    """Rename keyframes and nest everything else under .dc-<name>."""
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    frames = {}
    out_frames = []
    rest = []
    i = 0
    while i < len(css):
        m = re.compile(r'@keyframes\s+([\w-]+)\s*\{').search(css, i)
        if not m:
            rest.append(css[i:])
            break
        rest.append(css[i:m.start()])
        # find matching brace
        depth, j = 1, m.end()
        while depth and j < len(css):
            if css[j] == '{':
                depth += 1
            elif css[j] == '}':
                depth -= 1
            j += 1
        kname = m.group(1)
        new = f'{kname}__{name}'
        frames[kname] = new
        out_frames.append(f'@keyframes {new}{{' + css[m.end():j - 1] + '}')
        i = j
    rest = ''.join(rest)
    if frames:
        pat = re.compile(r'(?<![\w-])(' + '|'.join(re.escape(k) for k in sorted(frames, key=len, reverse=True)) + r')(?![\w-])')

        def fix_decl(mm):
            return mm.group(1) + pat.sub(lambda x: frames[x.group(1)], mm.group(2))
        rest = re.sub(r'(animation(?:-name)?\s*:)([^;}]*)', fix_decl, rest)
    rest = re.sub(r'(^|[{};])\s*(?:html|body)\s*\{[^}]*\}', r'\1', rest)
    return f'.dc-{name}{{\n{rest}\n}}\n' + '\n'.join(out_frames) + '\n'


def convert_markup(body):
    extra_css = []

    def grab_style(m):
        extra_css.append(m.group(1))
        return ''
    body = re.sub(r'<style>(.*?)</style>', grab_style, body, flags=re.S)
    body = balance(body)
    stack = []  # loop variable names in scope

    def hole(expr):
        e = expr.strip()
        if LIT.match(e):
            return e
        head = re.split(r'[.\[]', e, maxsplit=1)[0]
        if head in stack:
            return e
        return 'v.' + e

    tok = re.compile(r'<sc-for\s+([^>]*)>|</sc-for>|<sc-if\s+([^>]*)>|</sc-if>|<[a-zA-Z][^>]*>|\{\{(.*?)\}\}|[{}]', re.S)
    out = []
    pos = 0
    for m in tok.finditer(body):
        out.append(body[pos:m.start()])
        pos = m.end()
        t = m.group(0)
        if t.startswith('<sc-for'):
            a = dict(re.findall(r'([\w-]+)="([^"]*)"', m.group(1)))
            lst = re.match(r'\{\{(.*?)\}\}', a['list']).group(1)
            var = a.get('as', 'item')
            out.append('{#each ' + hole(lst) + ' as ' + var + '}')
            stack.append(var)
        elif t == '</sc-for>':
            stack.pop()
            out.append('{/each}')
        elif t.startswith('<sc-if'):
            a = dict(re.findall(r'([\w-]+)="([^"]*)"', m.group(2)))
            val = re.match(r'\{\{(.*?)\}\}', a['value']).group(1)
            out.append('{#if ' + hole(val) + '}')
        elif t == '</sc-if>':
            out.append('{/if}')
        elif t.startswith('<'):
            out.append(convert_tag(t, hole))
        elif t.startswith('{{'):
            out.append('{' + hole(m.group(3)) + '}')
        elif t == '{':
            out.append("{'{'}")
        elif t == '}':
            out.append("{'}'}")
    out.append(body[pos:])
    return ''.join(out), '\n'.join(extra_css)


def convert_tag(t, hole):
    m = re.match(r'<([a-zA-Z][\w:-]*)(.*?)(/?)>$', t, re.S)
    if not m:
        return t
    tag, attrs, selfc = m.group(1), m.group(2), m.group(3)
    parts = []
    for am in re.finditer(r'\s+([\w:.-]+)(?:="([^"]*)"|=\'([^\']*)\')?', attrs):
        name, val = am.group(1), am.group(2) if am.group(2) is not None else am.group(3)
        if name.startswith('hint-placeholder'):
            continue
        name = EVENTS.get(name, RENAME.get(name, name))
        if val is None:
            parts.append(' ' + name)
            continue
        whole = re.fullmatch(r'\{\{(.*?)\}\}', val.strip())
        if whole:
            parts.append(f' {name}={{{hole(whole.group(1))}}}')
            continue

        def sub(mm):
            return '{' + hole(mm.group(1)) + '}'
        v2 = re.sub(r'\{\{(.*?)\}\}', lambda mm: '\x00' + str(len(mm.group(0))) + '\x01' + mm.group(1) + '\x02', val)
        # escape literal braces, then restore holes
        v2 = v2.replace('{', "{'{'}").replace('}', "{'}'}")
        v2 = re.sub(r'\x00\d+\x01(.*?)\x02', lambda mm: '{' + hole(mm.group(1)) + '}', v2)
        parts.append(f' {name}="{v2}"')
    return f'<{tag}{"".join(parts)}{" /" if selfc else ""}>'


def main():
    src_path, out_path = sys.argv[1], sys.argv[2]
    name = sys.argv[sys.argv.index('--name') + 1] if '--name' in sys.argv else os.path.basename(out_path).split('.')[0]
    src = open(src_path).read()
    body, css, props, code = split_parts(src)
    markup, extra = convert_markup(body)
    defaults = {k: v.get('default') for k, v in props.items() if not k.startswith('$') and isinstance(v, dict)}
    css_out = scope_css(css + '\n' + extra, name)
    css_file = os.path.splitext(out_path)[0] + '.css'
    open(css_file, 'w').write(css_out)
    script = f'''<script>
  // Generated by tools/dc2svelte.py from {os.path.basename(src_path)}. The class below is the
  // mockup's own logic; edit it to feed real data.
  import {{ dcMount, DCLogic }} from "../lib/dc.svelte.js";
  import "./{os.path.basename(css_file)}";

  const DEFAULTS = {json.dumps(defaults)};
  let props = $props();
{code}
  const dc = dcMount(Component, DEFAULTS, () => props);
  let v = $derived(dc.vals());
</script>

<div class="dc-{name} dc-root">
{markup.strip()}
</div>
'''
    open(out_path, 'w').write(script)
    print(f'{out_path}: {len(script)} bytes, css {len(css_out)} bytes')


if __name__ == '__main__':
    main()
