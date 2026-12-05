"""Slows the flowers' breeze on every screen (Ryan, 0.2.2: "a slow, calm rise and fall, then a good
pause"). The mockups had four quick gusts in 13 s; this makes one gentle sway of about 4 s, then
about 8 s of stillness, and spreads the ripple across the row more slowly. Run after re-converting
a mockup; files already calmed are left alone."""
import glob, re

KEYS = ('{0%{transform:rotate(0deg);animation-timing-function:ease-in-out}'
        '17%{transform:rotate(3deg);animation-timing-function:ease-in-out}'
        '31%{transform:rotate(-0.8deg);animation-timing-function:ease-in-out}'
        '38%,100%{transform:rotate(0deg)}}')
MARK = '/* gf-calm */'

for css in glob.glob('src/dc/*.css'):
    s = open(css).read()
    if 'gf-gust__' not in s or MARK in s:
        continue
    s = re.sub(r'(@keyframes gf-gust__\w+)\{.*?\}\}', lambda m: m.group(1) + KEYS, s, flags=re.S)
    s = re.sub(r'(animation:gf-gust__\w+) 13s linear infinite', r'\1 12s linear infinite', s)
    open(css, 'w').write(MARK + '\n' + s)
    svelte = css[:-4] + '.svelte'
    t = open(svelte).read()
    t = re.sub(r'class="gf-f" style="animation-delay: ([0-9.]+)s"', lambda m: 'class="gf-f" style="animation-delay: %.2fs"' % (float(m.group(1)) * 2.5), t)
    open(svelte, 'w').write(t)
    print('calmed', css)
