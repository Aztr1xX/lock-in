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
src = src.replace('import "./SiegeHome.css";', 'import "../dc/SiegeHome.css";\n  import HomeStrip from "./HomeStrip.svelte";\n  import GrowingCard from "../garden/GrowingCard.svelte";')
src = src.replace('from "../lib/dc.svelte.js"', 'from "../lib/dc.svelte.js"')

# the warning peek (raider poking over the fence) -> generic rustle only
src = cut(src, '<g class="sg-peek">{#if v.raider_slug}', '{/if}</g>', '<g class="sg-peek"></g>')

# mockup plants -> real plots
src = cut(src, '    <g class="sg-plants"', '<path d="M66 540 L58 518 M312 584 L318 572" stroke={v.labelFill} stroke-width="0.9"></path>\n    </g>',
  '''    <g class="sg-plants" style="transform-origin: 250px 664px">
      <g class="hm-grow" transform="translate({v.growPlant.x} {v.growPlant.y}) scale(1.7)"><g filter="url(#g2-wob)">{@html v.growPlant.soil}</g>{@html v.growPlant.svg}</g>
    </g>''')

# the hero -> your gardener
i = src.index('    <g class="sg-herohop">')
j = src.index('</g></g></g></g>', i) + len('</g></g></g></g>')
src = src[:i] + '    <g class="sg-herohop"><g class="sg-hero" transform="translate(623 519) scale(0.9)"><g class={v.heroFace}>{@html v.heroSvg}</g></g></g>' + src[j:]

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

# bottom strip -> one slim event strip under the round setup (raider, storm, gate); nothing on a calm day
i = src.index('      <section aria-label={v.panelAria}')
j = src.index('      </section>', i) + len('      </section>')
src = src[:i] + src[j:]
_g = "      {#if v.idle}\n        <button type=\"button\" class=\"g2-start\""
if src.count(_g) != 1: sys.exit('start button not found')


# the mockup's "Shrubert" caption and its pointer line go: he needs no label
_lab = '    <g font-family="Figtree, sans-serif" font-size="12" fill={v.labelFill} stroke={v.labelHalo} stroke-width="3" stroke-linejoin="round" paint-order="stroke"><text x="388" y="548">{v.shrubLabel}</text></g>\n    <path d="M438 554 L462 578" stroke={v.labelFill} stroke-width="0.9"></path>\n'
if src.count(_lab) != 1: sys.exit('shrubert caption not found')
src = src.replace(_lab, '')

# the right column is only as tall as what's in it, so the scene shows below it
_as = '<aside aria-label="Calendar" style="flex: 1 1 320px;'
if src.count(_as) != 1: sys.exit('aside not found')
src = src.replace(_as, '<aside aria-label="Calendar" style="align-self: flex-start; flex: 1 1 320px;')

# the length popover: offer 25, 50 and your own length
src = src.replace('>21 November 2026<', '>{v.todayLong}<')
src = src.replace('{v.monthDays}</strong> days studied', '{v.monthDays}</strong> {v.monthDays === "1" ? "day" : "days"} studied')
src = src.replace('of 2h</span>', 'of {v.goalText}</span>')

# clickable plots on top of the scene
src = src.replace('\n  <header style="position: relative;', '''
  <div class="hm-hits">
    <button type="button" class="hm-plot" style="left: {v.growHit.left}px; top: {v.growHit.top}px" aria-label={v.growHit.aria} onclick={v.openGarden}></button>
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

# ---------- calmer right column: this week, the plant you're growing, what's coming up ----------
_m0 = '      <div style="display: flex; flex-direction: column; gap: 8px">\n        <div style="display: flex; justify-content: space-between; align-items: center">\n          <button type="button" class="g2-ghost" onclick={v.prevMonth}'
_m1 = ' studied</span>\n        </div>\n      </div>'
if src.count(_m0) != 1 or _m1 not in src: sys.exit('month block not found')
i = src.index(_m0); j = src.index(_m1, i) + len(_m1)
month = src[i:j].replace('<h2 style="margin: 0; font-size: 15px; font-weight: 700">{v.monthName}</h2>', '<h2 style="margin: 0; font-size: 15px; font-weight: 700">{v.monthName}</h2>', 1)
week = """      {#if v.weekOpen}
      <div class="hm-week">
        <div class="hm-days">
          {#each v.week as d}
            <button type="button" class="hm-day" class:today={d.today} class:sel={d.sel} onclick={d.pick} aria-label={d.aria} aria-pressed={d.sel} style="background: {d.bg}; color: {d.fg}"><span class="l">{d.l}</span><span class="n">{d.day}</span><span class="ex" style="background: {d.examDot}"></span></button>
          {/each}
        </div>
        <div class="hm-weekfoot"><span><strong>{v.weekTotal}</strong> this week</span><button type="button" class="hm-link" onclick={v.openMonth}>Open month</button></div>
      </div>
      {:else}
      <div class="hm-month">
""" + month + """
        <button type="button" class="hm-link" onclick={v.closeMonth} style="align-self: flex-start">Back to this week</button>
      </div>
      {/if}"""
src = src[:i] + week + src[j:]

_s0 = '<div style="display: flex; flex-direction: column; gap: 8px; padding-top: 12px; border-top: 1.5px solid rgba(241,231,210,0.16)" aria-live="polite">'
_s1 = '{#if v.selNote}<span style="font-size: 13px; color: #D2C8B0">{v.selNoteText}</span>{/if}\n      </div>'
if src.count(_s0) != 1 or _s1 not in src: sys.exit('selected day block not found')
i = src.index(_s0); j = src.index(_s1, i) + len(_s1)
src = src[:i] + '{#if v.selShow}' + src[i:j] + '{/if}' + src[j:]

_c0 = '      <div style="display: flex; flex-direction: column; gap: 6px; padding-top: 12px; border-top: 1.5px solid rgba(241,231,210,0.16)">\n        <h2 style="margin: 0; font-size: 12px; font-weight: 700; letter-spacing: 1.2px; text-transform: uppercase; color: #D2C8B0">Coming up</h2>'
if src.count(_c0) != 1: sys.exit('coming up block not found')
src = src.replace(_c0, """      <div style="padding-top: 12px; border-top: 1.5px solid rgba(241,231,210,0.16)">
        <GrowingCard growing={v.growing} bank={v.bank} held={v.heldGrow} compact onopen={v.openGarden} onpick={v.openGarden} />
      </div>
""" + _c0)
src = src.replace('<aside aria-label="Calendar"', '<aside aria-label="This week"', 1)

# ---------- one connected setup pill under Start, and a gentle note when blocking isn't set up ----------
_p0 = '<section aria-label="This round" style="display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; position: relative; z-index: 3">'
if src.count(_p0) != 1: sys.exit('setup section not found')
i = src.index(_p0); j = src.index('      </section>', i) + len('      </section>')
sec = src[i:j].replace(_p0, '<section aria-label="This round" class="hm-setup" style="background: {v.glass}">')
_gm = re.search(r'\s*\{#if v\.guardMissing\}\s*<button[^>]*>Blocking not set up: set up now</button>\s*\{/if\}', sec)
if not _gm: sys.exit('guard pill not found')
sec = sec[:_gm.start()] + sec[_gm.end():]
sec += """
      {#if v.guardNote}<p class="hm-note">Blocking isn't set up yet, so sites stay open during rounds. <button type="button" class="hm-link" onclick={v.setupGuard}>Set it up</button></p>{/if}
      <HomeStrip strip={v.strip} glass={v.glass} onaction={v.onStrip} />"""
src = src[:i] + sec + src[j:]

open('src/screens/Home.svelte', 'w').write(src)
print('ok', len(src))
open('src/screens/Home.svelte', 'a').write('''
<style>
  .hm-hits { position: absolute; inset: 0; z-index: 2; pointer-events: none; }
  .hm-plot { position: absolute; width: 120px; height: 150px; transform: translate(-50%, -50%); border: 0; border-radius: 18px; background: transparent; cursor: pointer; pointer-events: auto; }
  .hm-plot:hover { background: radial-gradient(closest-side, rgba(241,231,210,0.22), rgba(241,231,210,0)); }
  .hm-plot:focus-visible { outline: 3px solid #E3B341; outline-offset: 2px; }
  .hm-row { display: flex; gap: 10px; align-items: center; width: calc(100% + 12px); min-height: 34px; padding: 0 6px; margin: 0 -6px; border: 0; border-radius: 10px; background: transparent; color: inherit; font: inherit; font-size: 14px; text-align: left; cursor: pointer; }
  .hm-row:hover { background: rgba(241,231,210,0.1); }
  .hm-row:focus-visible { outline: 3px solid #E3B341; outline-offset: 1px; }
  .hm-setup { display: flex; flex-wrap: wrap; justify-content: center; gap: 2px; padding: 4px; position: relative; z-index: 3; border-radius: 999px; border: 1px solid rgba(241,231,210,0.22); backdrop-filter: blur(14px) saturate(1.15); -webkit-backdrop-filter: blur(14px) saturate(1.15); }
  .hm-setup .g2-pill { background: transparent !important; border-color: transparent !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; height: 38px !important; transition: background-color 140ms; }
  .hm-setup .g2-pill:hover { background: rgba(241,231,210,0.14) !important; }
  .hm-setup > div + div, .hm-setup > div + button, .hm-setup > button + div { box-shadow: -1px 0 0 rgba(241,231,210,0.16); }
  .hm-note { margin: -6px 0 0; font-size: 13px; color: #F1E7D2; text-shadow: 0 1px 6px rgba(0,0,0,0.45); }
  .hm-link { padding: 0 2px; border: 0; background: none; color: inherit; font: 600 13px Figtree, sans-serif; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
  .hm-link:hover { color: #F2D98A; }
  .hm-link:focus-visible { outline: 3px solid #E3B341; outline-offset: 2px; border-radius: 4px; }
  .hm-week { display: flex; flex-direction: column; gap: 8px; }
  .hm-days { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 5px; }
  .hm-day { position: relative; display: flex; flex-direction: column; align-items: center; gap: 1px; height: 52px; justify-content: center; border-radius: 12px; border: 2px solid transparent; font: 500 13px Figtree, sans-serif; font-variant-numeric: tabular-nums; cursor: pointer; padding: 0; }
  .hm-day .l { font-size: 11px; font-weight: 600; opacity: 0.75; }
  .hm-day .n { font-size: 15px; font-weight: 600; }
  .hm-day.today { border-color: #D2C8B0; }
  .hm-day.sel { border-color: #F1E7D2; }
  .hm-day .ex { position: absolute; right: 4px; top: 4px; width: 6px; height: 6px; border-radius: 50%; }
  .hm-day:hover { filter: brightness(1.15); }
  .hm-day:focus-visible { outline: 3px solid #E3B341; outline-offset: 1px; }
  .hm-weekfoot { display: flex; justify-content: space-between; align-items: center; font-size: 13px; color: #D2C8B0; }
  .hm-weekfoot strong { color: #F1E7D2; font-weight: 600; }
  .hm-month { display: flex; flex-direction: column; gap: 8px; animation: hm-in 220ms cubic-bezier(0.22, 1, 0.36, 1); }
  @keyframes hm-in { from { opacity: 0; transform: translateY(-6px); } }
  @media (prefers-reduced-motion: reduce) { .hm-month { animation: none; } }
</style>
''')
