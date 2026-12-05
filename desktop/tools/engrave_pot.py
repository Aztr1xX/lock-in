"""Carves SHRUBERT into the top lip (rim) of Shrubert's pot on every screen he appears.
Ryan (0.3 review): the old carving sat on the pot's front and looked like text laid on top.
A real carving into terracotta reads as three things: the cut itself, a little darker and
less saturated than the clay; a dark sliver along its top edge, where the cut is in shadow;
and a bright sliver along its bottom edge, where the far wall of the cut catches the light.
Serif capitals (Fraunces), tightly spaced, sized to the rim. Safe to run again: the old
front carving is removed and pots already carved on the rim are left alone.
usage: python3 tools/engrave_pot.py   (from desktop/)"""
import glob, re

RIM_HI = '<path d="M31 109.5 L96 109.5" stroke="#EDAE82" stroke-width="2.6" stroke-linecap="round"></path>'
OLD = re.compile(r'<g class="pot-name"[^>]*>.*?</g>', re.S)
TXT = 'SHRUBERT'
CARVE = ('<g class="pot-name" font-family="Fraunces, Georgia, serif" font-weight="700" font-size="8.2" letter-spacing="0.9" text-anchor="middle" aria-hidden="true">'
         f'<text x="70" y="118.7" fill="#F6C29C" opacity="0.9">{TXT}</text>'
         f'<text x="70" y="117.5" fill="#6E3420" opacity="0.7">{TXT}</text>'
         f'<text x="70" y="118.1" fill="#A4532F">{TXT}</text></g>')

for f in glob.glob('src/**/*.svelte', recursive=True) + glob.glob('src/**/*.ts', recursive=True):
    s = open(f).read()
    if RIM_HI not in s:
        continue
    t = OLD.sub('', s)
    if CARVE not in t:
        t = t.replace(RIM_HI, RIM_HI + CARVE)
    if t != s:
        open(f, 'w').write(t)
        print('carved', f, t.count(CARVE))
