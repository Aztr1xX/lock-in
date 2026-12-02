class Component extends DCLogic {
  // Home, wired to the game. Built from the SiegeHome mockup (which is the Garden window plus the
  // siege layer); the calm, storm and guardian states come from the Garden window and ExamHome.
  constructor(props) {
    super(props);
    this.state = { count: 0, addingSubject: false, newSubject: '', monthOffset: 0, selected: null, monthOpen: false, addingExam: false, exName: '', exDate: '', examError: false, open: null, sgRs: false };
  }
  componentWillUnmount() { clearInterval(this.timer); clearTimeout(this.rsT); }
  componentDidUpdate(pp) { if (pp.siegeAnim !== this.props.siegeAnim && this.props.siegeAnim) this.replay(); }
  replay() { clearTimeout(this.rsT); this.setState({ sgRs: true }); this.rsT = setTimeout(() => this.setState({ sgRs: false }), 40); }
  renderVals() {
    const P = this.props, s = this.state, g = P.game, data = P.data, set = data.settings;
    const H = P.helpers;
    const colorOf = (n) => H.subjectColor(n, set.subjects);
    const fmt = (m) => { m = Math.round(m); return m <= 0 ? '0m' : (m >= 60 ? Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '') : m + 'm'); };
    const nowD = new Date(P.now);

    // ---------- time of day ----------
    const h = nowD.getHours();
    const t = h >= 5 && h < 11 ? 'morning' : h < 17 && h >= 11 ? 'afternoon' : h >= 17 && h < 20 ? 'evening' : 'night';
    const SKY = {
      morning:   { tree: '#7A8A66', ink: '#2A2418', birds: 0.7, glow: 0.25, dot: '#F1DDBA', tuft: '#3E5A2E', sb: '#93BE5A', ss: '#739F45', sh: '#BCD982', top: '#3F4B60', mid: '#9C8790', low: '#D6A982', sun: '#F0C27A', sx: 856, sy: 390, sr: 46, cloud: '#E7CDBA', h: ['#8E9B78', '#6F8558', '#56703F', '#435A33'], path: '#A88F6C', leaf: '#86A259', shrub: '#567A3D', greet: '#F1E7D2', lf: '#F1E7D2', lh: '#2A2620', stars: 0, greetText: 'Good morning.', glass: 'rgba(24,26,40,0.6)', hatch: 'rgba(40,42,58,0.6)' },
      afternoon: { tree: '#8E9D64', ink: '#2A2418', birds: 0.8, glow: 0, dot: '#F6E9C8', tuft: '#3E5A2E', sb: '#9BC65E', ss: '#739F45', sh: '#C4E08A', top: '#7E9C98', mid: '#B4B48C', low: '#D2B884', sun: '#EBC45E', sx: 860, sy: 170, sr: 44, cloud: '#E9DFC4', h: ['#A3AE76', '#86995A', '#688246', '#4F6A37'], path: '#BFA376', leaf: '#8DAA5B', shrub: '#5E7E43', greet: '#1E1A14', lf: '#1E1A14', lh: '#E9DFC4', stars: 0, greetText: 'Good afternoon.', glass: 'rgba(30,34,22,0.68)', hatch: 'rgba(44,48,34,0.68)' },
      evening:   { tree: '#6A6A4C', ink: '#2A2026', birds: 0.5, glow: 0.6, dot: '#E8B8A0', tuft: '#2C3A22', sb: '#86AE52', ss: '#5F8A3C', sh: '#AECB78', top: '#3A3050', mid: '#7C4F5E', low: '#C9805A', sun: '#E2774A', sx: 820, sy: 405, sr: 52, cloud: '#B87A6E', h: ['#7B7656', '#5D6643', '#475436', '#36432B'], path: '#8E7656', leaf: '#7A9450', shrub: '#4D6B37', greet: '#F1E7D2', lf: '#F1E7D2', lh: '#2A2026', stars: 0.35, greetText: 'Good evening.', glass: 'rgba(32,20,32,0.5)', hatch: 'rgba(48,32,46,0.5)' },
      night:     { tree: '#2C3829', ink: '#8C8670', birds: 0, glow: 0.6, dot: '#9FA4B8', tuft: '#1A2418', sb: '#6F9447', ss: '#55753A', sh: '#8DAE5E', top: '#141A28', mid: '#1F2A3A', low: '#2F3B45', sun: '#EDE3C6', sx: 862, sy: 104, sr: 30, cloud: '#3A4656', h: ['#3A4636', '#2F3B2C', '#273224', '#1E281C'], path: '#4A4636', leaf: '#4F6B3A', shrub: '#3E5A2E', greet: '#F1E7D2', lf: '#E9DFC4', lh: '#141A28', stars: 1, greetText: 'Late one tonight.', glass: 'rgba(10,14,24,0.5)', hatch: 'rgba(24,30,44,0.5)' }
    };
    const k = SKY[t];

    // ---------- today ----------
    const todayRec = g.days.get(g.today) || { min: 0, rounds: 0, subjects: {} };
    const todayMin = todayRec.min, goal = set.goalMin;
    const left = Math.max(0, goal - todayMin);
    const dayLine = todayMin === 0 ? 'Nothing logged yet today.' : left > 0 ? fmt(left).replace('h', ' h').replace('m', ' min').replace('  ', ' ') + ' to go for today.' : 'Goal met. Anything more is extra.';
    const circ = 113;
    const startLabel = todayRec.rounds === 0 ? 'Start focusing' : 'Start round ' + (todayRec.rounds + 1);

    // ---------- the siege layer ----------
    const anim = P.siegeAnim; // 'arrive' | 'win' | null
    const win = P.lastWin;
    let mode = 'calm';
    if (anim === 'arrive' && g.siege) mode = 'arrive';
    else if (g.siege) mode = 'siege';
    else if (anim === 'win' && win) mode = 'win';
    else if (g.raiderDue) mode = 'warn';
    const boss = mode === 'win' ? win.boss : g.siege;
    const art = boss ? boss.key : 'slug';
    const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
    const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
    const tool = g.items.find((i) => i.id === g.equipped.tool);
    const perGood = boss ? H.previewDamage(boss, tool, 'good') : 1;
    const roundsLeft = boss ? Math.max(1, Math.ceil(boss.hp / Math.max(1, perGood))) : 0;
    const roundsText = roundsLeft === 1 ? 'One more Good round does it' : 'About ' + roundsLeft + ' more Good rounds';
    const heldN = Math.floor(g.held.nectar), heldGrow = g.held.growth;
    const warnLine = { rot: "Something's sliding past the fence.", swarms: "Something's buzzing by the fence.", brambles: "Something's creeping under the fence." };
    let bub1 = '', bub2 = '';
    if (mode === 'warn') { bub1 = g.tutorialDone ? "Something's rustling by the fence." : "Something's sliding past the fence."; bub2 = "It'll be here next round."; }
    else if (mode === 'arrive') { bub1 = cap(boss.the) + "! It's after the beds."; bub2 = H.tip(boss, tool); }
    else if (mode === 'siege') { bub1 = roundsLeft === 1 ? "It's nearly done for." : H.tip(boss, tool); bub2 = roundsLeft === 1 ? 'One more Good round does it.' : 'About ' + roundsLeft + ' Good rounds to go.'; }
    else if (mode === 'win') { bub1 = "We did it! Your plant's growing again."; bub2 = 'Your Nectar came back with extra.'; }

    // greeting
    let line = dayLine;
    if (mode === 'warn') line = 'A raider arrives next round.';
    if (mode === 'arrive') line = cap(boss.the) + ' has moved into your garden.';
    if (mode === 'siege') line = cap(boss.the) + ' is camped in your garden.';
    if (mode === 'win') line = 'You beat ' + boss.the + '!';

    // ---------- the bottom strip ----------
    let strip = { kind: 'none' };
    if (mode === 'warn') strip = { kind: 'warn' };
    else if (mode === 'arrive' || mode === 'siege') strip = { kind: 'fight', name: boss.name, fam: cap(H.famName(boss.family)), hp: boss.hp, max: boss.max, art, family: boss.family, rounds: mode === 'arrive' ? (roundsLeft === 1 ? 'One Good round does it' : 'About ' + roundsLeft + ' Good rounds') : roundsText, held: heldN === 0 && heldGrow < 1 ? 'nothing yet' : heldN + ' Nectar' + (heldGrow >= 1 ? ' and ' + H.hm(heldGrow) + ' of growth' : ''), canReplay: mode === 'arrive', mechanics: boss.mechanics.map((m) => H.mechanicName(m)) };
    else if (mode === 'win') strip = { kind: 'win', name: boss.name, grew: win.growth >= 1 ? H.hm(win.growth) + ' of growth' : '', finished: win.finished ? H.plantName(win.finished) : '', nectar: Math.floor(win.nectar) + ' Nectar', loot: P.lastDrop ? H.itemName(P.lastDrop) : '', dropId: P.lastDrop?.id, canEquip: P.lastDrop && !Object.values(g.equipped).includes(P.lastDrop.id) };
    else if (g.guardian) strip = { kind: 'guardian', name: g.guardian.name, hp: g.guardian.hp, max: g.guardian.max, rounds: ((n) => n === 1 ? 'One Good round does it' : 'About ' + n + ' Good rounds')(Math.max(1, Math.ceil(g.guardian.hp / Math.max(1, H.previewDamage(g.guardian, tool, 'good'))))) };
    else if (g.guardianReady) strip = { kind: 'gate', name: H.regionAt(g.region).guardian.name, region: H.regionAt(g.region + 1).name };
    else {
      const ex = g.exams.find((e) => e.visible);
      if (ex) {
        const leftMin = Math.max(0, ex.exam.goalMin - ex.progress);
        const perDay = Math.ceil(leftMin / Math.max(1, ex.daysLeft));
        strip = { kind: 'storm', id: ex.exam.id, name: ex.exam.title || ex.exam.subject, subject: ex.exam.subject, size: ex.size, when: ex.daysLeft === 0 ? 'today' : ex.daysLeft === 1 ? 'tomorrow' : 'in ' + ex.daysLeft + ' days, ' + new Date(ex.exam.date).toLocaleDateString('en-GB', { weekday: 'long' }), leftText: H.hm(leftMin) + ' left of ' + H.hm(ex.exam.goalMin), pct: Math.round(100 * leftMin / ex.exam.goalMin), hint: 'Every focused minute of ' + ex.exam.subject + ' takes 1 off. ' + H.hm(perDay) + ' a day breaks it in time.' };
      } else {
        strip = { kind: 'none' };
      }
    }
    // the round hits whatever the strip shows
    let against = '';
    if (mode === 'warn' || mode === 'siege' || mode === 'arrive') against = mode === 'warn' ? '' : ', against ' + boss.the;
    else if (g.guardian) against = ', against ' + g.guardian.name;
    else if (strip.kind === 'storm' && strip.subject === set.subject) against = ', hits the storm';

    // ---------- calendar ----------
    const off = s.monthOffset;
    const first = new Date(nowD.getFullYear(), nowD.getMonth() + off, 1);
    const yr = first.getFullYear(), mo = first.getMonth();
    const daysIn = new Date(yr, mo + 1, 0).getDate();
    const lead = (first.getDay() + 6) % 7;
    const pad = (n) => (n < 10 ? '0' : '') + n;
    const key = (d) => yr + '-' + pad(mo + 1) + '-' + pad(d);
    const examByKey = {};
    data.exams.forEach((e) => { examByKey[H.dayKeyOfDate(e.date)] = e; });
    const level = (m) => m <= 0 ? 0 : m < 25 ? 1 : m < 60 ? 2 : m < 120 ? 3 : 4;
    const LV = [{ bg: 'transparent', fg: '#F1E7D2' }, { bg: '#34402A', fg: '#F1E7D2' }, { bg: '#4A5E35', fg: '#F1E7D2' }, { bg: '#6E8E48', fg: '#14110C' }, { bg: '#9DBB6A', fg: '#14110C' }];
    const selKey = s.selected || g.today;
    const cells = [];
    for (let i = 0; i < lead; i++) cells.push({ blank: true, real: false });
    let monthMin = 0, monthDays = 0;
    for (let d = 1; d <= daysIn; d++) {
      const kk = key(d);
      const rec = g.days.get(kk);
      const mins = rec ? rec.min : 0;
      monthMin += mins;
      if (mins >= 25) monthDays++;
      const lv = LV[level(mins)];
      const ex = examByKey[kk];
      const fut = kk > g.today;
      const sel = selKey === kk;
      const dateLabel = new Date(yr, mo, d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
      cells.push({
        blank: false, real: true, day: d, bg: lv.bg, fg: fut ? '#A2967D' : lv.fg,
        border: sel ? '#F1E7D2' : (kk === g.today ? '#D2C8B0' : 'transparent'), weight: kk === g.today ? '700' : '500',
        examDot: ex ? '#E3B341' : 'transparent', selected: sel ? 'true' : 'false',
        aria: dateLabel + ', ' + (mins ? fmt(mins) + ' studied' : (fut ? 'not yet' : 'no study')) + (ex ? ', ' + (ex.title || ex.subject) : ''),
        pick: () => this.setState({ selected: kk })
      });
    }
    const selRec = g.days.get(selKey);
    const selParts0 = selRec ? selRec.subjects : {};
    const selMins = selRec ? selRec.min : 0;
    const selEx = examByKey[selKey];
    const [sy, sm, sd] = selKey.split('-').map(Number);
    const selTitle = selKey === g.today ? 'Today' : new Date(sy, sm - 1, sd).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
    const selParts = Object.keys(selParts0).map((n) => ({ name: n, color: colorOf(n), time: fmt(selParts0[n]), pct: (selParts0[n] / Math.max(1, selMins) * 100).toFixed(1) + '%' }));
    let selNoteText = '';
    if (!selMins) selNoteText = selKey > g.today ? (selEx ? (selEx.title || selEx.subject) + ' is on this day.' : 'Nothing planned yet.') : (selKey === g.today ? 'Nothing yet today. Your first round shows up here.' : 'No study logged this day.');
    else if (selEx) selNoteText = (selEx.title || selEx.subject) + ' is on this day.';

    // storms in the sky: nearest on the right, next on the left, third low in the middle; within
    // 3 weeks; they grow as the day nears and leave once weathered (layout from ExamHome)
    const SLOT = [{ x: 822, hill: 452, cap: 0.62 }, { x: 132, hill: 470, cap: 0.6 }, { x: 512, hill: 452, cap: 0.4 }];
    const skyStorms = g.exams.filter((x) => x.daysLeft <= 21).slice(0, 3).map((x, i) => {
      const sl = SLOT[i], days = x.daysLeft, goal = x.exam.goalMin;
      const pctLeft = 100 * Math.max(0, goal - x.progress) / goal;
      const hpCls = pctLeft < 25 ? 'hp-low' : pctLeft < 50 || x.size === 'shower' ? 'hp-mid' : 'hp-full';
      const face = days > 7 ? '' : pctLeft < 25 ? 'fc-worry' : 'fc-grump';
      const sc = days === 0 ? 0.7 : Math.max(0.3, Math.min(sl.cap, 0.62 - (days - 1) * 0.022));
      const by = days === 0 ? sl.hill - 18 : sl.hill + 12 - (sc - 0.3) * 120;
      const cx = days === 0 ? sl.x - 90 : sl.x;
      return {
        id: x.exam.id, op: days > 14 ? 0.6 : days > 7 ? 0.82 : 1, delay: (-1.3 * i).toFixed(1) + 's',
        tf: 'translate(' + (cx - 150 * sc).toFixed(1) + ' ' + (by - 172 * sc).toFixed(1) + ') scale(' + sc.toFixed(3) + ')',
        cls: hpCls + ' ' + face + (x.size === 'shower' ? ' sz-shower' : '') + ' st-blink', col: colorOf(x.exam.subject),
        svg: H.stormCloud('hsky' + i),
      };
    });
    const bowOp = g.jars.some((x) => x.beaten && x.beatenAt && H.dayKey(x.beatenAt) === g.today) ? 1 : 0;
    const examsList = g.exams.slice(0, 4).map((x) => ({
      name: x.exam.title || x.exam.subject, color: colorOf(x.exam.subject),
      dateText: new Date(x.exam.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
      inText: x.daysLeft === 0 ? 'Today' : x.daysLeft === 1 ? 'Tomorrow' : 'in ' + x.daysLeft + ' days',
      open: () => P.onstrip?.('storm', x.exam.id), aria: 'Open the ' + (x.exam.title || x.exam.subject) + ' storm'
    }));

    // ---------- this week by subject ----------
    const weekMins = {};
    for (let i = 0; i < 7; i++) { const rec = g.days.get(H.addDays(g.today, -i)); if (rec) for (const n in rec.subjects) weekMins[n] = (weekMins[n] || 0) + rec.subjects[n]; }
    const weekOf = (n) => weekMins[n] ? fmt(weekMins[n]) + ' this week' : '';

    // ---------- start ----------
    const tick = () => {
      const n = this.state.count - 1;
      if (n <= 0) { clearInterval(this.timer); this.setState({ count: 0 }); P.onstart?.(); }
      else this.setState({ count: n });
    };
    const addSubject = () => {
      const name = this.state.newSubject.trim().slice(0, 24);
      if (!name) { this.setState({ addingSubject: false }); return; }
      const found = set.subjects.find((n) => n.toLowerCase() === name.toLowerCase());
      P.setSettings({ subjects: found ? set.subjects : set.subjects.concat([name]), subject: found || name });
      this.setState({ newSubject: '', addingSubject: false, open: null });
    };
    const len = set.roundMin;
    const lens = [...new Set([25, 50, len])].sort((a, b) => a - b);
    const cams = P.cameras || [];
    const camOn = set.camera && cams.length > 0;
    const camName = camOn ? ((cams.find((c) => c.id === P.camId) || cams[0]).name) : (cams.length ? 'No camera' : 'No camera found');

    // ---------- the plant you're growing, in the ground beside Shrubert ----------
    const gw = g.growing;
    const growPlant = { x: 250, y: 664, soil: H.soilSvg(), svg: gw ? H.growSvg(gw) : H.seedSvg(), aria: gw ? 'Growing now: ' + H.speciesName(gw.species) + '. Open your garden' : 'Nothing growing. Open your garden to pick a plant' };

    // ---------- this week, Monday to Sunday ----------
    const wk = H.weekKey(g.today);
    let weekMin = 0;
    const week = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l, i) => {
      const kk = H.addDays(wk, i);
      const rec = g.days.get(kk), mins = rec ? rec.min : 0;
      weekMin += mins;
      const lv = LV[level(mins)], fut = kk > g.today, ex = examByKey[kk];
      const [yy, mm, dd] = kk.split('-').map(Number);
      return {
        l, day: dd, bg: lv.bg, fg: fut ? '#A2967D' : lv.fg, today: kk === g.today, sel: s.selected === kk, examDot: ex ? '#E3B341' : 'transparent',
        aria: new Date(yy, mm - 1, dd).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) + ', ' + (mins ? fmt(mins) + ' studied' : fut ? 'not yet' : 'no study') + (ex ? ', ' + (ex.title || ex.subject) : ''),
        pick: () => this.setState({ selected: this.state.selected === kk ? null : kk }),
      };
    });

    return {
      sgCls: 'sg-' + mode + (s.sgRs ? ' sg-skip' : ''),
      heroFace: { calm: 'hx-calm hi-idle', warn: 'hx-alert', arrive: 'hx-arr', siege: 'hx-determined', win: 'hx-win' }[mode],
      shrubMode: mode === 'warn' ? 'sh-alert' : mode === 'win' ? 'sh-cheer' : (mode === 'siege' || mode === 'arrive') ? 'sh-worry' : 'sh-idle',
      heroSvg: P.heroSvg, raiderSvg: boss ? H.raiderSvg(boss.key, boss.family) : '', raiderPeek: mode === 'warn',
      raider_slug: true, raider_aphids: false, raider_bindweed: false,
      hpW: boss ? Math.max(4, Math.round(120 * boss.hp / boss.max)) : 0,
      hasBubble: !!bub1, bub1, bub2,
      growPlant, growHit: { ...H.toScreen(growPlant.x, growPlant.y - 40), aria: growPlant.aria },
      openGarden: () => P.onplot?.(), growing: g.growing, bank: g.bank, heldGrow: g.siege ? 1 : 0,
      week, weekTotal: fmt(weekMin), monthOpen: s.monthOpen, weekOpen: !s.monthOpen,
      openMonth: () => this.setState({ monthOpen: true, monthOffset: 0 }), closeMonth: () => this.setState({ monthOpen: false }),
      selShow: !!s.selected, guardNote: P.guard === 'missing',
      strip, onStrip: P.onstrip,

      glass: k.glass, glassHatch: k.hatch,
      treeFar: k.tree, inkSoft: k.ink, birdOpacity: k.birds, glow: k.glow, dotFlower: k.dot, tuft: k.tuft,
      shrubBody: k.sb, shrubShade: k.ss, shrubHi: k.sh,
      skyTop: k.top, skyMid: k.mid, skyLow: k.low,
      sunFill: k.sun, sunX: k.sx, sunY: k.sy, sunR: k.sr, craterX: k.sx - 10, craterY: k.sy - 8,
      cloud: k.cloud, hill1: k.h[0], hill2: k.h[1], hill3: k.h[2], hill4: k.h[3],
      pathColor: k.path, leaf: k.leaf, shrub: k.shrub, labelFill: k.lf, labelHalo: k.lh, starOpacity: k.stars,
      eyesOpen: t === 'night' && mode === 'calm' ? 0 : 1, eyesClosed: t === 'night' && mode === 'calm' ? 1 : 0,
      shrubLabel: t === 'night' && mode === 'calm' ? 'Shrubert, asleep' : 'Shrubert',
      greetColor: k.greet,
      greeting: k.greetText + ' ' + line,

      todayText: fmt(todayMin), goalText: fmt(goal),
      rounds: String(todayRec.rounds),
      ringDash: Math.min(circ, Math.round(todayMin / goal * circ)) + ' ' + circ,
      ringColor: todayMin >= goal ? '#E3B341' : '#9DBB6A',
      ringLabel: fmt(todayMin) + ' of a ' + fmt(goal) + ' goal today',

      startLabel, startSub: set.subject + ', ' + (set.countUp ? 'counting up' : len + ' min') + against, startAria: startLabel + ': ' + set.subject + ', ' + (set.countUp ? 'counting up' : len + ' minutes') + against,
      idle: s.count === 0, counting: s.count > 0, count: s.count,
      start: () => {
        if (this.state.count > 0) return;
        clearInterval(this.timer);
        P.onpress?.();
        this.setState({ count: 3, open: null });
        this.timer = setInterval(tick, 1000);
      },
      cancel: () => { clearInterval(this.timer); this.setState({ count: 0 }); P.oncancel?.(); },

      subjExp: s.open === 'subject' ? 'true' : 'false', subjOpen: s.open === 'subject',
      lenExp: s.open === 'length' ? 'true' : 'false', lenOpen: s.open === 'length',
      camExp: s.open === 'camera' ? 'true' : 'false', camOpen: s.open === 'camera',
      toggleSubj: () => this.setState({ open: this.state.open === 'subject' ? null : 'subject' }),
      toggleLen: () => this.setState({ open: this.state.open === 'length' ? null : 'length' }),
      toggleCam: () => this.setState({ open: this.state.open === 'camera' ? null : 'camera' }),
      popKey: (e) => { if (e.key === 'Escape') this.setState({ open: null }); },
      subject: set.subject, subjColor: colorOf(set.subject),
      lenText: set.countUp ? 'Count up' : len + ' min focus',
      lens: lens.map((m) => ({ text: m + ' min', pressed: m === len ? 'true' : 'false', bg: m === len ? 'rgba(241,231,210,0.14)' : 'transparent', pick: () => { P.setSettings({ roundMin: m }); this.setState({ open: null }); } })),
      shortBg: !set.countUp && len === 25 ? 'rgba(241,231,210,0.14)' : 'transparent', longBg: !set.countUp && len === 50 ? 'rgba(241,231,210,0.14)' : 'transparent',
      shortPressed: !set.countUp && len === 25 ? 'true' : 'false', longPressed: !set.countUp && len === 50 ? 'true' : 'false',
      upBg: set.countUp ? 'rgba(241,231,210,0.14)' : 'transparent', upPressed: set.countUp ? 'true' : 'false',
      pickShort: () => { P.setSettings({ roundMin: 25, breakMin: 5, countUp: false }); this.setState({ open: null }); }, pickLong: () => { P.setSettings({ roundMin: 50, breakMin: 10, countUp: false }); this.setState({ open: null }); },
      pickUp: () => { P.setSettings({ countUp: true }); this.setState({ open: null }); },
      camText: camName,
      cams: cams.map((c) => ({ name: c.name, checked: camOn && c.id === P.camId ? 'true' : 'false', bg: camOn && c.id === P.camId ? 'rgba(241,231,210,0.14)' : 'transparent', pick: () => { P.onpickcam?.(c.id); P.setSettings({ camera: true }); this.setState({ open: null }); } }))
        .concat([{ name: 'No camera this round', checked: !camOn ? 'true' : 'false', bg: !camOn ? 'rgba(241,231,210,0.14)' : 'transparent', pick: () => { P.setSettings({ camera: false }); this.setState({ open: null }); } }]),
      blockTitle: P.blockTitle || '',
      subjects: set.subjects.map((n) => ({ name: n, color: colorOf(n), checked: n === set.subject ? 'true' : 'false', bg: n === set.subject ? 'rgba(241,231,210,0.14)' : 'transparent', week: weekOf(n), pick: () => { P.setSettings({ subject: n }); this.setState({ open: null }); } })),
      addingSubject: s.addingSubject, notAddingSubject: !s.addingSubject,
      openAddSubject: () => this.setState({ addingSubject: true }),
      newSubject: s.newSubject, typeSubject: (e) => this.setState({ newSubject: e.target.value }),
      subjectKey: (e) => { if (e.key === 'Enter') addSubject(); if (e.key === 'Escape') this.setState({ newSubject: '', open: null }); },
      addSubject,
      guardReady: P.guard !== 'missing', guardMissing: P.guard === 'missing',
      setupGuard: () => P.onsetupguard?.(),
      blockOn: set.blocking ? 'true' : 'false',
      switchBg: set.blocking ? '#6E8E48' : '#8F846E',
      knobShift: set.blocking ? 'translateX(18px)' : 'translateX(0)',
      blockText: set.blocking ? 'Blocking on' : 'Blocking off',
      toggleBlock: () => P.setSettings({ blocking: !set.blocking }),
      camFound: cams.length > 0, camMissing: cams.length === 0,

      todayWeekday: nowD.toLocaleDateString('en-GB', { weekday: 'long' }),
      todayLong: nowD.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
      monthName: first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
      prevMonth: () => this.setState({ monthOffset: Math.max(-12, this.state.monthOffset - 1) }),
      nextMonth: () => this.setState({ monthOffset: Math.min(12, this.state.monthOffset + 1) }),
      weekdays: ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l) => ({ l })),
      cells, monthTotal: fmt(monthMin), monthDays: String(monthDays),
      selTitle, selTotal: selMins ? fmt(selMins) : '', selParts, selNote: !!selNoteText, selNoteText,

      exams: examsList, skyStorms, bowOp, rainbow: H.rainbow,
      addingExam: s.addingExam, notAddingExam: !s.addingExam,
      openAddExam: () => this.setState({ addingExam: true, examError: false }),
      exName: s.exName, exDate: s.exDate,
      typeExName: (e) => this.setState({ exName: e.target.value.slice(0, 60) }),
      typeExDate: (e) => this.setState({ exDate: e.target.value }),
      examError: s.examError,
      addExam: () => {
        const name = this.state.exName.trim();
        const date = this.state.exDate;
        if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < g.today) { this.setState({ examError: true }); return; }
        const [y, m, d] = date.split('-').map(Number);
        const isTest = /test|quiz/i.test(name);
        P.addExam?.({ title: name, subject: set.subject, kind: isTest ? 'test' : 'exam', date: new Date(y, m - 1, d).getTime(), goalMin: isTest ? 240 : 600 });
        this.setState({ exName: '', exDate: '', addingExam: false, examError: false });
      }
    };
  }
}
