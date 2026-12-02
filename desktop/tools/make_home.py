"""Builds src/screens/Home.svelte from the converted SiegeHome mockup plus tools/home_class.js.
Run again after re-converting the mockup. Each replacement checks that its marker was found."""
import re, sys
src = open('src/dc/SiegeHome.svelte').read()
cls = open('tools/home_class.js').read()

def cut(s, start_pat, end_pat, new, after_start=0):
    i = s.index(start_pat)
    j = s.index(end_pat, i + after_start) + len(end_pat)
    return s[:i] + new + s[j:]

# logic class
i = src.index('class Component extends DCLogic')
j = src.index('  const dc = dcMount')
src = src[:i] + cls + '\n' + src[j:]
src = src.replace('import "./SiegeHome.css";', 'import "../dc/SiegeHome.css";\n  import HomeStrip from "./HomeStrip.svelte";')
src = src.replace('from "../lib/dc.svelte.js"', 'from "../lib/dc.svelte.js"')

# the warning peek (raider poking over the fence) -> generic rustle only
src = cut(src, '<g class="sg-peek">{#if v.raider_slug}', '{/if}</g>', '<g class="sg-peek"></g>')

# mockup plants -> real plots
src = cut(src, '    <g class="sg-plants"', '<path d="M66 540 L58 518 M312 584 L318 572" stroke={v.labelFill} stroke-width="0.9"></path>\n    </g>',
  '''    <g class="sg-plants" style="transform-origin: 200px 672px">
      {#each v.plots as p (p.i)}<g transform="translate({p.x} {p.y}) scale(1.45)"><g filter="url(#g2-wob)">{@html p.soil}</g>{@html p.svg}</g>{/each}
      <g font-family="Figtree, sans-serif" font-size="12" fill={v.labelFill} stroke={v.labelHalo} stroke-width="3" stroke-linejoin="round" paint-order="stroke">
        {#each v.plots as p (p.i)}{#if p.label}<text x={p.x} y={p.y - 112} text-anchor="middle">{p.label}</text>{/if}{/each}
      </g>
    </g>''')

# the hero -> your gardener
i = src.index('    <g class="sg-herohop">')
j = src.index('</g></g></g></g>', i) + len('</g></g></g></g>')
src = src[:i] + '    <g class="sg-herohop"><g class="sg-hero" transform="translate(632 542) scale(0.78)"><g class={v.heroFace}>{@html v.heroSvg}</g></g></g>' + src[j:]

# the raider -> whichever raider is camped
i = src.index('    <g class="sg-raider">')
j = src.index('{/if}</g></g></g>', i) + len('{/if}</g></g></g>')
src = src[:i] + '    <g class="sg-raider"><g class="sg-ghost"><g transform="translate(772 600) scale(0.82)">{@html v.raiderSvg}</g></g></g>' + src[j:]

# Shrubert's speech bubbles -> one bubble with live lines
i = src.index('    {#if v.bub_warn_slug}<g>')
end_marker = 'Your Nectar came back with extra.</text></g>{/if}'
j = src.rindex(end_marker) + len(end_marker)
bubble = re.search(r'<path d="M390 452 H650[^>]*></path>', src).group(0)
src = src[:i] + ('    {#if v.hasBubble}<g class="hm-bubble">' + bubble +
  '\n<text x="520" y="475" text-anchor="middle" font-family="Figtree, sans-serif" font-size="14" font-weight="600" fill="#2A2418">{v.bub1}</text>'
  '\n<text x="520" y="495" text-anchor="middle" font-family="Figtree, sans-serif" font-size="14" fill="#4A4032">{v.bub2}</text></g>{/if}') + src[j:]

# exam storms over the hills, and the rainbow on the day one is weathered (from ExamHome)
cloud_end = '<ellipse cx="800" cy="230" rx="62" ry="12"></ellipse><ellipse cx="832" cy="220" rx="34" ry="14"></ellipse>\n    </g>\n'
if src.count(cloud_end) != 1: sys.exit('clouds not found')
src = src.replace(cloud_end, cloud_end + """    <g opacity={v.bowOp}>{@html v.rainbow}</g>
    {#each v.skyStorms as st (st.id)}<g class="ex-slot" opacity={st.op}><g transform={st.tf}><g class="st-bob {st.cls}" style="--sb: {st.col}; animation-delay: {st.delay}">{@html st.svg}</g></g></g>{/each}
""")

# the main nav lives in the app shell now
src = cut(src, '    <nav aria-label="Main"', '    </nav>\n', '')

# bottom strip -> HomeStrip (all states)
i = src.index('      <section aria-label={v.panelAria}')
j = src.index('      </section>', i) + len('      </section>')
src = src[:i] + '      <HomeStrip strip={v.strip} glass={v.glass} onaction={v.onStrip} />' + src[j:]

# the length popover: offer 25, 50 and your own length
src = src.replace('>21 November 2026<', '>{v.todayLong}<')
src = src.replace('{v.monthDays}</strong> days studied', '{v.monthDays}</strong> {v.monthDays === "1" ? "day" : "days"} studied')
src = src.replace('of 2h</span>', 'of {v.goalText}</span>')

# clickable plots on top of the scene
src = src.replace('\n  <header style="position: relative;', '''
  <div class="hm-hits">
    {#each v.plotHits as p (p.i)}<button type="button" class="hm-plot" style="left: {p.left}px; top: {p.top}px" aria-label={p.aria} onclick={p.pick}></button>{/each}
  </div>
  <header style="position: relative;''', 1)
# Coming up rows open their storm
old_li = """            <li style="display: flex; gap: 10px; align-items: center; min-height: 34px; font-size: 14px">
              <span style="flex: none; width: 9px; height: 9px; border-radius: 50%; background: {ex.color}"></span>
              <span style="flex: 1; min-width: 0">{ex.name} <span style="color: #D2C8B0">{ex.dateText}</span></span>
              <span style="flex: none; font-weight: 700; color: #E3B341; font-variant-numeric: tabular-nums">{ex.inText}</span>
            </li>"""
if old_li not in src: sys.exit('coming up row not found')
src = src.replace(old_li, """            <li><button type="button" class="hm-row" onclick={ex.open} aria-label={ex.aria}>
              <span style="flex: none; width: 9px; height: 9px; border-radius: 50%; background: {ex.color}"></span>
              <span style="flex: 1; min-width: 0">{ex.name} <span style="color: #D2C8B0">{ex.dateText}</span></span>
              <span style="flex: none; font-weight: 700; color: #E3B341; font-variant-numeric: tabular-nums">{ex.inText}</span>
            </button></li>""")
for bad in ['bub_warn_slug', 'raiderm_slug', 'v.panelAria']:
    if bad in src: sys.exit('leftover: ' + bad)

# count up: a third choice in the length picker, with no set length
_long = '50 min focus <span style="color: #D2C8B0">10 break</span></button>'
if _long not in src: sys.exit('marker not found: long length option')
src = src.replace(_long, _long + '\n              <button type="button" role="radio" class="g2-opt" aria-checked={v.upPressed} onclick={v.pickUp} style="display: flex; justify-content: space-between; align-items: center; height: 40px; padding: 0 10px; border: 0; border-radius: 10px; background: {v.upBg}; color: #F1E7D2; font: 500 15px Figtree, sans-serif; cursor: pointer">Count up <span style="color: #D2C8B0">break 1/5</span></button>', 1)
open('src/screens/Home.svelte', 'w').write(src)
print('ok', len(src))
open('src/screens/Home.svelte', 'a').write('''
<style>
  .hm-hits { position: absolute; inset: 0; z-index: 2; pointer-events: none; }
  .hm-plot { position: absolute; width: 96px; height: 96px; transform: translate(-50%, -50%); border: 0; border-radius: 18px; background: transparent; cursor: pointer; pointer-events: auto; }
  .hm-plot:hover { background: radial-gradient(closest-side, rgba(241,231,210,0.22), rgba(241,231,210,0)); }
  .hm-plot:focus-visible { outline: 3px solid #E3B341; outline-offset: 2px; }
  .hm-row { display: flex; gap: 10px; align-items: center; width: calc(100% + 12px); min-height: 34px; padding: 0 6px; margin: 0 -6px; border: 0; border-radius: 10px; background: transparent; color: inherit; font: inherit; font-size: 14px; text-align: left; cursor: pointer; }
  .hm-row:hover { background: rgba(241,231,210,0.1); }
  .hm-row:focus-visible { outline: 3px solid #E3B341; outline-offset: 1px; }
</style>
''')
