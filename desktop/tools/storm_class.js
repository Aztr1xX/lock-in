class Component extends DCLogic {
  // One exam storm. props: X (a plain snapshot built by StormPage), A (setGoal, pick, setHow,
  // setMark, close). Before the exam it is a fight; on the day it eases off; weathered early it
  // rains out; once the date has gone it is a jar, and you can say how it went.
  constructor(props) { super(props); this.state = { editing: false, picked: false, rs: false, mark: null }; }
  replay() { clearTimeout(this.t); this.setState({ rs: true }); this.t = setTimeout(() => this.setState({ rs: false }), 40); }
  componentWillUnmount() { clearTimeout(this.t); }
  renderVals() {
    const X = this.props.X, A = this.props.A, s = this.state;
    const goalH = X.goalMin / 60, hp = X.goalMin, done = Math.min(hp, X.done);
    const left = Math.max(0, hp - done), prevLeft = Math.max(0, hp - Math.min(hp, X.prevDone ?? X.done));
    const pct = 100 * left / hp, fromPct = 100 * prevLeft / hp;
    const hm = (m) => { m = Math.max(0, Math.round(m)); const h = Math.floor(m / 60), r = m % 60; return h && r ? h + ' h ' + r + ' m' : h ? h + ' h' : r + ' m'; };
    const st = X.passed ? 'passed' : X.beaten ? 'weathered' : X.daysLeft === 0 ? 'exam day' : X.hit ? 'after a round' : 'closing in';
    const fight = st === 'closing in' || st === 'after a round' || st === 'exam day';
    const hpCls = left === 0 ? 'hp-done' : pct < 25 ? 'hp-low' : pct < 50 || X.size === 'shower' ? 'hp-mid' : 'hp-full';
    const face = st === 'passed' ? '' : left === 0 ? 'fc-calm' : pct < 25 ? 'fc-worry' : 'fc-grump';
    const per = X.daysLeft > 0 ? Math.ceil(left / X.daysLeft / 5) * 5 : left;
    const week = X.log.slice(-7).reduce((a, b) => a + b, 0) / 7;
    const onPace = week >= per;
    const top = Math.max(75, ...X.log);
    const chart = X.log.map((m, i) => ({ h: Math.round(m / top * 44), d: X.logDays[i], bg: i === X.log.length - 1 && st === 'after a round' ? '#C4E08A' : X.color }));
    const subj = X.subject;
    const rounds = Math.max(1, Math.round(per / X.roundMin));
    const lines = {
      'closing in': left <= X.roundMin ? 'One more round of ' + subj + ' and it is gone!' : (rounds === 1 ? 'A round of ' : rounds + ' rounds of ') + subj + ' a day and it is gone by ' + X.examDay + '.',
      'after a round': 'Ha! That round knocked a chunk off it.',
      'exam day': 'You have got this. Tell me how it went after!',
      'weathered': 'It rained on the whole garden! Look at everything grow.',
      'passed': X.how === 'Rough' ? 'Rough ones happen. You still put in ' + hm(done) + ', and that counts.' : X.how === 'Okay' ? 'Okay is good! On to the next one.' : X.how === 'Went well' ? 'Yes! All that revision paid off.' : 'It is done! However it went, you showed up for it.'
    };
    const markStr = s.mark !== null ? s.mark : X.mark === null || X.mark === undefined ? '' : String(X.mark);
    const markN = parseInt(markStr, 10);
    return {
      rootCls: (st === 'after a round' ? 'es-hit ' : st === 'weathered' ? 'es-rainout ' : st === 'passed' ? 'es-drift ' : st === 'exam day' ? 'es-near ' : '') + (s.rs ? 'es-skip' : ''),
      stCls: hpCls + ' ' + face, bolt: X.color,
      gloom: { 'closing in': 0.85 * Math.max(0.3, pct / 100), 'after a round': 0.8 * Math.max(0.3, pct / 100), 'exam day': 0.4, 'weathered': 0, 'passed': 0.1 }[st],
      heroFace: { 'closing in': 'hx-alert', 'after a round': 'hx-happy', 'exam day': 'hx-determined', 'weathered': 'hx-happy', 'passed': 'hx-calm' }[st],
      heroSvg: X.heroSvg,
      shLine: lines[st],
      tag: (subj + ' · ' + X.kind + ' · ' + X.dateText).toUpperCase(), title: X.name, aria: X.name + ' storm',
      whenText: X.passed ? 'Done' : X.daysLeft === 0 ? 'Today' : X.daysLeft === 1 ? 'Tomorrow' : 'in ' + X.daysLeft + ' days',
      whenBg: X.daysLeft === 0 && !X.passed ? '#E3B341' : X.passed ? 'rgba(241,231,210,0.16)' : 'rgba(227,179,65,0.22)', whenFg: X.daysLeft === 0 && !X.passed ? '#1E1A14' : '#F1E7D2',
      leftText: left === 0 ? 'Weathered' : st === 'passed' ? 'Passed' : hm(left) + ' left',
      ofText: st === 'passed' ? hm(done) + ' of ' + hm(hp) + ' revised' : hm(done) + ' of ' + hm(hp) + ' done',
      hpMax: hp, hpNow: left, pct: pct.toFixed(1), fromPct: fromPct.toFixed(1),
      showPace: fight,
      paceChip: X.daysLeft === 0 ? 'Exam day' : onPace ? 'On pace' : 'A bit behind',
      paceBg: X.daysLeft === 0 ? '#E3B341' : onPace ? '#C4E08A' : '#F2D98A',
      paceMain: X.daysLeft === 0 ? 'Rounds today still count.' : hm(per) + ' a day breaks it by ' + X.examDay,
      paceSub: X.daysLeft === 0 ? 'A short warm-up is plenty. You did ' + hm(done) + '.' : 'Your last 7 days averaged ' + hm(week) + ' of ' + subj + '.',
      chart, chartLabel: subj + ' minutes on each of the last 14 days',
      ruleText: 'Every focused minute of ' + subj + ' takes 1 off. Grades and gear don\'t change it.',
      isFight: fight, isWon: st === 'weathered', isPassed: st === 'passed',
      wonTag: X.daysEarly > 0 ? 'WEATHERED ' + X.daysEarly + (X.daysEarly === 1 ? ' DAY' : ' DAYS') + ' EARLY' : 'WEATHERED',
      wonLine: 'Its rain watered your garden: every plant grew a stage' + (X.nectar ? ', and it left ' + X.nectar + ' Nectar' : '') + '. The storm is bottled in a jar in your shed.',
      passedLine: done >= hp ? 'The exam is done, and you revised your whole ' + hm(hp) + '. That is what the jar holds.' : 'The exam is done. You put in ' + hm(done) + ' of your ' + hm(hp) + ', and that is what the jar holds. No penalty for the rest.',
      editing: s.editing && st !== 'exam day', editExp: s.editing ? 'true' : 'false',
      editBtn: st === 'exam day' ? 'Close' : s.editing ? 'Done' : 'Change goal',
      toggleEdit: () => { if (st === 'exam day') A.close(); else this.setState({ editing: !this.state.editing }); },
      goal: Math.round(goalH * 10) / 10,
      goalDown: () => A.setGoal(Math.max(Math.ceil((done + 1) / 60), Math.ceil(goalH) - 1) * 60),
      goalUp: () => A.setGoal(Math.min(100, Math.floor(goalH) + 1) * 60),
      mainBtn: st === 'exam day' ? 'Warm up with ' + subj : 'Revise ' + subj + ' now',
      picked: s.picked, pickedText: subj + ' is picked for your next round.' + (st === 'exam day' ? ' A short one is plenty today.' : ''),
      pick: () => { A.pick(subj); this.setState({ picked: true }); },
      startNow: () => A.start(subj),
      canReplay: st === 'after a round' || st === 'weathered', replay: () => this.replay(),
      hows: ['Rough', 'Okay', 'Went well'].map((l) => ({ label: l, on: X.how === l ? 'true' : 'false', pick: () => A.setHow(l) })),
      mark: markStr, typeMark: (e) => {
        const m = e.target.value.replace(/[^0-9]/g, '').slice(0, 3);
        this.setState({ mark: m });
        const n = parseInt(m, 10);
        if (m === '') A.setMark(null); else if (n >= 0 && n <= 100) A.setMark(n);
      },
      markOk: markN >= 0 && markN <= 100 && markStr !== '',
      close: () => A.close()
    };
  }
}
