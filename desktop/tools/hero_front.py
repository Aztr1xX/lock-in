"""Writes src/art/front.ts: the gardener facing the front, for everywhere except fights (the
strike keeps the side-on parts in parts.ts). Same hand-drawn style and colour tokens as
tools/gen_art.py, built on the mockups' art generator for the face and outfit colours.

usage: python3 tools/hero_front.py /path/to/herostrike/gen > src/art/front.ts
"""
import json, sys
sys.path.insert(0, sys.argv[1])
import art

INK = art.INK
FID = 'FIDX'
art.SKIN['X'] = ('#E00001', '#E00002', '#E00003')
art.HAIRC['X'] = ('#E00004', '#E00005')
art.OUTFIT['apron'] = ('#E00006', '#E00007')
HAIRS = ['short', 'crop', 'bob', 'curls', 'pony', 'long']


def mirror(d):
    """Mirrors an absolute-coordinate path (M, C, L, Q, Z only) across x = 72."""
    import re
    out, toks = [], re.findall(r'[A-Za-z]|-?\d+(?:\.\d+)?', d)
    i = 0
    while i < len(toks):
        t = toks[i]
        if t.isalpha():
            out.append(t)
            i += 1
            continue
        x, y = float(toks[i]), toks[i + 1]
        out.append(f'{144 - x:g} {y}')
        i += 2
    return ' '.join(out)


def legs():
    left = 'M52 190 Q52 184 60 184 L68 184 Q71 185 71 190 Q71 197 64 197 L57 197 Q52 197 52 190 Z'
    return f'''<g class="h-legs">
<path d="M58 166 L70 166 L69.5 186 L59 186 Z" fill="#5B4A3A"></path>
<path d="M74 166 L86 166 L85 186 L74.5 186 Z" fill="#6A5644"></path>
<path d="M58 166 L70 166 L69.5 186 L59 186 Z M74 166 L86 166 L85 186 L74.5 186 Z" fill="none" stroke="{INK}" stroke-width="2" stroke-linejoin="round"></path>
<path d="{left}" fill="#3B2E25" stroke="{INK}" stroke-width="2" stroke-linejoin="round"></path>
<path d="{mirror(left)}" fill="#44352A" stroke="{INK}" stroke-width="2" stroke-linejoin="round"></path>
<path d="M56 189 q5 -2 10 -1 M78 188 q5 -1 10 1" stroke="#6A5644" stroke-width="1.5" fill="none" stroke-linecap="round"></path>
</g>'''


def ears(skin):
    b, sh, _ = art.SKIN[skin]
    return f'''<ellipse cx="33" cy="92" rx="6.5" ry="8.5" fill="{b}" stroke="{INK}" stroke-width="2"></ellipse>
<path d="M34 88 q-3 4 0 8" stroke="{sh}" stroke-width="2" fill="none" stroke-linecap="round"></path>
<ellipse cx="111" cy="92" rx="6.5" ry="8.5" fill="{sh}" stroke="{INK}" stroke-width="2"></ellipse>
<path d="M110 88 q3 4 0 8" stroke="{b}" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.6"></path>'''


def face(skin):
    """The side-on face, evened out (both eyes and cheeks the same size) and moved to the middle
    of the head. Keeps every expression part, so the same face classes work."""
    s = art.face(skin)
    _, _, bl = art.SKIN[skin]
    swaps = [
        ('<ellipse cx="102" cy="93" rx="4" ry="5.6"', '<ellipse cx="102" cy="93" rx="4.4" ry="5.8"'),
        ('<circle cx="103.4" cy="90.6" r="1.5"', '<circle cx="103.6" cy="90.6" r="1.7"'),
        (f'<ellipse cx="107" cy="103" rx="3.6" ry="3" fill="{bl}"', f'<ellipse cx="108" cy="104" rx="6" ry="3.4" fill="{bl}"'),
        ('M97.5 93 q4.5 -4 9 0', 'M97 93 q5 -4 10 0'),
    ]
    for a, b in swaps:
        if a not in s:
            raise SystemExit(f'face part not found: {a}')
        s = s.replace(a, b)
    return f'<g transform="translate(-20.5 0)">{s}</g>'


def _hair(d, c, cs, fid, shade, shine=True):
    out = [f'<path d="{d}" fill="{c}"></path>',
           f'<path d="{shade}" stroke="{cs}" stroke-width="2.6" fill="none" stroke-linecap="round" opacity="0.7"></path>']
    if shine:
        out.append('<path d="M90 50 q6 4 9 10" stroke="#FBF3E2" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.25"></path>')
    out.append(f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="2.2" stroke-linejoin="round" filter="url(#{fid}-w)"></path>')
    return ''.join(out)


def hair(style, color, fid):
    c, cs = art.HAIRC[color]
    if style == 'short':
        d = ('M31 96 C26 58 46 39 72 39 C98 39 118 58 113 96 C109 92 107 84 105 76 C100 72 94 70 89 64 '
             'C84 71 76 72 70 66 C64 72 55 72 50 68 C46 74 40 78 39 86 C37 92 34 96 31 96 Z')
        return _hair(d, c, cs, fid, 'M40 72 C46 54 60 45 76 44')
    if style == 'crop':
        d = ('M34 88 C30 58 48 41 72 41 C96 41 114 58 110 88 C107 80 104 72 98 66 C88 62 80 63 72 62 '
             'C64 63 54 62 46 66 C40 72 37 80 34 88 Z')
        return _hair(d, c, cs, fid, 'M44 64 C52 52 62 47 78 46')
    if style == 'pony':
        d = ('M33 92 C28 58 48 39 72 39 C96 39 116 58 111 92 C107 80 100 70 88 65 C80 62 70 62 62 64 '
             'C52 67 44 74 40 84 C38 90 36 93 33 92 Z')
        return _hair(d, c, cs, fid, 'M42 70 C48 56 62 46 78 44 M58 62 C66 56 78 54 90 56')
    if style in ('bob', 'long'):
        d = ('M28 118 C18 62 44 37 72 37 C100 37 126 62 116 118 C110 121 104 120 100 116 C103 102 104 86 101 74 '
             'C94 74 87 70 82 63 C76 70 66 71 60 66 C55 71 49 74 43 74 C40 86 41 102 44 116 C40 120 33 121 28 118 Z')
        return _hair(d, c, cs, fid, 'M35 104 C31 82 37 62 50 52')
    # curls: a ring of curls round the top and sides that leaves the face clear
    pts = [(36, 96, 9), (32, 82, 10), (36, 66, 11), (46, 54, 12), (60, 46, 12), (74, 43, 12), (88, 46, 12), (100, 54, 12),
           (108, 66, 11), (112, 82, 10), (108, 96, 9), (50, 66, 10), (64, 60, 10), (80, 60, 10), (94, 66, 10)]
    circ = ''.join(f'<circle cx="{x}" cy="{y}" r="{r}"></circle>' for x, y, r in pts)
    return (f'<g stroke="{INK}" stroke-width="4.4" fill="{c}">{circ}</g><g fill="{c}">{circ}</g>'
            f'<g fill="{cs}" opacity="0.6"><circle cx="38" cy="98" r="4"></circle><circle cx="34" cy="84" r="4"></circle><circle cx="108" cy="98" r="4"></circle><circle cx="110" cy="84" r="4"></circle></g>'
            f'<g fill="none" stroke="{cs}" stroke-width="1.6" stroke-linecap="round" opacity="0.8"><path d="M56 48 q4 -3 8 0 M72 44 q4 -3 8 0 M88 48 q4 -3 8 0 M44 60 q3 -3 7 -1 M96 60 q3 -2 6 1"></path></g>')


def hair_back(style, color, fid):
    c, cs = art.HAIRC[color]
    if style == 'long':
        left = 'M36 72 C16 88 14 126 20 152 C30 158 44 158 54 150 C50 132 48 112 50 96 Z'
        right = mirror(left)
        return ''.join(f'<path d="{d}" fill="{c}"></path><path d="{d}" fill="none" stroke="{INK}" stroke-width="2.2" stroke-linejoin="round" filter="url(#{fid}-w)"></path>' for d in (left, right)) + \
            f'<path d="M26 104 C23 122 25 138 28 148 M118 104 C121 122 119 138 116 148" stroke="{cs}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity="0.7"></path>'
    if style == 'pony':
        d = 'M98 52 C120 46 134 70 128 98 C126 108 118 110 116 102 C120 86 116 70 102 64 Z'
        return (f'<path d="{d}" fill="{c}"></path><path d="M112 60 C122 68 124 82 121 96" stroke="{cs}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity="0.7"></path>'
                f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="2.2" stroke-linejoin="round" filter="url(#{fid}-w)"></path>'
                f'<ellipse cx="104" cy="56" rx="5" ry="7" transform="rotate(30 104 56)" fill="#C2564F" stroke="{INK}" stroke-width="1.8"></ellipse>')
    return ''


def arm(outfit, skin, side):
    """An arm hanging at the side, in front of the body. side 'left' is the empty hand; the right
    one is drawn by hero.ts around the tool so the idle animation can move it."""
    s, ss = art.OUTFIT[outfit]
    hand = '#D9A441' if outfit == 'bee' else art.SKIN[skin][0]
    return f'''<path d="M-6.5 -3 Q0 -7 6.5 -3 L6 19 Q0 22 -6 19 Z" fill="{s}" stroke="{INK}" stroke-width="2" stroke-linejoin="round"></path>
<path d="M{'-3.5' if side == 'left' else '3.5'} 1 L{'-3.5' if side == 'left' else '3.5'} 16" stroke="{ss}" stroke-width="2.2" stroke-linecap="round" opacity="0.7"></path>
<circle cx="0" cy="24" r="6.5" fill="{hand}" stroke="{INK}" stroke-width="2"></circle>
<path d="M-4 22 q4 3 8 0" stroke="{INK}" stroke-width="1.2" fill="none" opacity="0.5"></path>'''


front = {
    'legs': legs(),
    'ears': ears('X'),
    'face': face('X'),
    'hair': {h: hair(h, 'X', FID) for h in HAIRS},
    'hairBack': {h: hair_back(h, 'X', FID) for h in HAIRS},
    'leftArm': {o: arm(o, 'X', 'left') for o in ['apron', 'bee', 'cloak']},
    'rightSleeve': {o: arm(o, 'X', 'right') for o in ['apron', 'bee', 'cloak']},
}
print('// Generated by tools/hero_front.py: the gardener facing the front. Do not edit by hand.')
print('// Same tokens as parts.ts: FIDX, #E00001-3 skin, #E00004-5 hair, #E00006-7 shirt.')
print('export const FRONT = ' + json.dumps(front, indent=1) + ' as const;')
