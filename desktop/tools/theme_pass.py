"""The 0.4 shared look for screens built from the mockups: each tab sits on the one paper-garden
world (src/ui/World.svelte) instead of painting its own sky, and its panels, borders and main
buttons use the shared tokens (src/ui/tokens.css) so they change with the time of day.
Used by the make_* scripts as the last step; can also be run on its own:
  python3 tools/theme_pass.py src/screens/Hero.svelte ..."""
import re, sys

SCENERY = re.compile(r'<svg aria-hidden="true" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMax slice" style="position: absolute; inset: 0; width: 100%; height: 100%[^"]*">.*?</svg>', re.S)
SWAPS = [
    # panels: the mockups' dark green and brown glass -> the vellum of the hour
    ('rgba(30,34,22,0.74)', 'var(--paper-panel)'), ('rgba(30,34,22,0.7)', 'var(--paper-panel)'), ('rgba(30,34,22,0.68)', 'var(--paper-panel)'),
    ('rgba(30,26,20,0.32)', 'var(--paper-panel)'), ('rgba(24,20,14,0.72)', 'var(--paper-panel)'),
    # their edges
    ('rgba(241,231,210,0.2)', 'var(--paper-edge)'), ('rgba(241,231,210,0.22)', 'var(--paper-edge)'),
    # the main green button
    ('background: #4F6B3A', 'background: var(--cta)'), ('box-shadow: 0 3px 0 #2B3B20', 'box-shadow: 0 3px 0 var(--cta-shadow)'),
]
OVERLAY = '<div style="position: absolute; inset: 0; background: rgba(20,17,12,0.12)"></div>'


def theme(s: str, root_bg: str | None = None, min_h: str | None = None) -> str:
    s = SCENERY.sub('', s)
    s = s.replace(OVERLAY, '')
    if root_bg:
        s = s.replace(f'background: {root_bg}; color: #F1E7D2', 'background: transparent; color: #F1E7D2', 1)
    if min_h:
        s = re.sub(r'min-height: \d+px; overflow: hidden; background: transparent', f'min-height: {min_h}; overflow: hidden; background: transparent', s, count=1)
    for a, b in SWAPS:
        s = s.replace(a, b)
    return s


if __name__ == '__main__':
    for f in sys.argv[1:]:
        t = theme(open(f).read())
        open(f, 'w').write(t)
        print('themed', f)
