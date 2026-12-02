"""Carves SHRUBERT into the front of Shrubert's pot on every screen he appears (Ryan, 0.2.2).
Pressed-in letters: a darker groove with a thin light edge underneath, so it reads as carved
terracotta in any light. Run after re-converting a mockup, before the make_* scripts; pots already
carved are left alone."""
import glob

BOTTOM = '<path d="M42 156 L98 156 L98.5 160 L41.5 160 Z" fill="#9E5234" opacity="0.5"></path>'
CARVE = ('<g class="pot-name" font-family="Figtree, sans-serif" font-weight="800" font-size="8.6" letter-spacing="1.3" text-anchor="middle" aria-hidden="true">'
         '<text x="70.6" y="143.2" fill="#EDAE82" opacity="0.55">SHRUBERT</text>'
         '<text x="70" y="142.4" fill="#7E3F27" opacity="0.85">SHRUBERT</text></g>')

for f in glob.glob('src/dc/*.svelte'):
    s = open(f).read()
    if BOTTOM not in s or 'class="pot-name"' in s:
        continue
    n = s.count(BOTTOM)
    s = s.replace(BOTTOM, BOTTOM + CARVE)
    open(f, 'w').write(s)
    print(f'carved {n} in {f}')
