class Component extends DCLogic {
  // Your map (region map + guardians). props: M (a plain snapshot built by MapPage), A (actions:
  // challenge, seenReveal, openGate). Regions past the eighth are wild lands drawn on the last node.
  constructor(props) { super(props); this.state = { sel: null, note: '', rs: false }; }
  componentDidMount() {
    // a region that just opened plays its reveal once
    if (this.props.M && this.props.M.reveal) this.rvTimer = setTimeout(() => this.props.A.seenReveal(), 3200);
  }
  componentDidUpdate(pp) {
    const M = this.props.M;
    if (pp.M && M && pp.M.cur !== M.cur) this.setState({ sel: null, note: '' });
    if (pp.M && M && !pp.M.reveal && M.reveal) { clearTimeout(this.rvTimer); this.rvTimer = setTimeout(() => this.props.A.seenReveal(), 3200); }
  }
  componentWillUnmount() { clearTimeout(this.rvTimer); clearTimeout(this.t); }
  replay() { clearTimeout(this.t); this.setState({ rs: true }); this.t = setTimeout(() => this.setState({ rs: false }), 40); }
  renderVals() {
    const M = this.props.M, A = this.props.A, s = this.state;
    const R = M.regions, POS = [[110, 560], [300, 560], [490, 560], [680, 560], [680, 250], [490, 250], [300, 250], [110, 250]];
    const cur = M.cur, ready = M.gate === 'ready', fighting = M.gate === 'fighting';
    const sel = s.sel === null ? cur : s.sel;
    const r = R[sel];
    const fmt = (n) => Math.round(n).toLocaleString('en-US');
    const hrs = (h) => { const x = Math.round(h * 10) / 10; return (x === Math.floor(x) ? String(x) : x.toFixed(1)) + ' h'; };
    const reveal = !!M.reveal && cur > 0;
    const out = {
      rootCls: 'rg-c' + cur + (reveal ? ' rg-rvon rg-rv' + cur : '') + (s.rs ? ' rg-skip' : ''),
      showOpened: reveal, canReplay: reveal, replay: () => this.replay(),
      openedTitle: (R[cur - 1] ? R[cur - 1].guardian + ' beaten' : '').toUpperCase(),
      openedLine: M.dropName ? 'It dropped ' + M.dropName + '. Equip it from Hero, Gear.' : 'The way on is open.',
      petX: POS[cur][0], petY: POS[cur][1],
    };
    out.headLine = (M.wild ? M.wild + ' · ' : (cur < 4 ? 'Act 1 · ' : 'Act 2 · ')) + Math.min(8, cur + 1) + ' of 8 regions open · ' + hrs(M.total).replace(' h', '') + ' focused hours so far';
    R.forEach((g, k) => {
      const done = k < cur, isCur = k === cur;
      out['walk_' + k] = k < cur ? 1 : 0;
      out['lb_' + k] = {
        sel: sel === k ? 'true' : 'false', done, locked: k > cur,
        aria: g.name + (done ? ', explored' : isCur ? ', you are here' : ', locked'),
        bg: isCur ? '#B85E38' : done ? '#E9DCBC' : '#D6C49C', fg: isCur ? '#F6EEDC' : '#2A2418',
        pick: () => this.setState({ sel: k, note: '' })
      };
      const met = isCur && (ready || fighting);
      out['gt_' + k] = {
        show: isCur && !M.wild, met, unmet: !met,
        svg: met ? M.guardianSvg : '', box: M.guardianBox,
        cls: ready ? 'rg-ready' : '', aria: 'Guardian at the gate: ' + g.guardian,
        pick: () => { this.setState({ sel: k, note: '' }); if (met && A.openGate) A.openGate(); }
      };
    });
    out.heroX = POS[cur][0]; out.heroY = POS[cur][1];
    out.heroCls = reveal && !s.rs ? 'rg-hopv' : '';
    out.heroStyle = reveal ? '--fx: ' + POS[cur - 1][0] + 'px; --fy: ' + POS[cur - 1][1] + 'px; --tx: ' + POS[cur][0] + 'px; --ty: ' + POS[cur][1] + 'px' : '';
    out.heroSvg = M.heroSvg;
    // the panel
    const isCur = sel === cur, done = sel < cur, locked = sel > cur;
    out.pTag = 'REGION ' + (sel + 1) + ' · ' + r.tag.toUpperCase();
    out.pName = isCur && M.wild ? M.wild : r.name;
    out.pHours = r.hours; out.pExplored = isCur ? M.explored : done ? r.hours : 0;
    out.pPct = Math.min(100, Math.round(100 * out.pExplored / r.hours));
    out.pHasBar = isCur || done;
    const left = Math.max(0, r.hours - M.explored);
    if (reveal && isCur) out.pStatus = 'The ' + r.name + ' is open! Explore it for ' + hrs(r.hours) + ' of focus and its guardian appears at the far gate.';
    else if (isCur && fighting) out.pStatus = M.siegeOn
      ? 'You are fighting the ' + r.guardian + ', paused while a raider camps in your garden. Beat the raider first.'
      : 'You are fighting the ' + r.guardian + '. ' + fmt(M.fightHp) + ' of ' + fmt(r.hp) + ' health left. Every round hits it.';
    else if (isCur && ready) out.pStatus = 'Fully explored. The ' + r.guardian + ' is waiting at the gate' + (R[sel + 1] ? ' to the ' + R[sel + 1].name : '') + '. Fight it whenever you like.';
    else if (isCur) out.pStatus = 'You are here. ' + hrs(M.explored) + ' of ' + hrs(r.hours) + ' explored. ' + hrs(left) + ' more and the ' + r.guardian + ' appears at the gate.';
    else if (done) out.pStatus = 'Explored, and its guardian is beaten. Visit any time.';
    else out.pStatus = 'Opens when you beat the ' + R[sel - 1].guardian + '. Then ' + hrs(r.hours) + ' of focus to explore.';
    const ns = r.species.length;
    out.pSpecies = (locked ? ns + ' new plants: ' : M.found[sel] + ' of ' + ns + ' plants grown: ') + r.species.join(', ');
    out.pPlots = r.gear ? 'New gear from its bosses: ' + r.gear : 'Its bosses drop the gear you already know, a little stronger';
    out.pMaterial = '';
    out.pVisitor = 'New visitor: ' + r.visitor.toLowerCase();
    out.pHasRecipe = false; out.pRecipe = '';
    out.gMet = done || (isCur && (ready || fighting)); out.gUnmet = !out.gMet;
    out.gSvg = out.gMet ? M.guardianSvgs[sel] : ''; out.gBox = M.guardianBoxes[sel];
    out.gName = (locked && sel > cur + 1) ? 'Not met yet' : r.guardian;
    out.gLine = r.family + ' · ' + fmt(r.hp) + ' health' + (isCur && M.roundsText ? ' · ' + M.roundsText : '');
    out.gMech = done ? 'Beaten.' : r.mech;
    out.canChallenge = isCur && ready && !s.note;
    out.challenge = () => {
      const err = A.challenge();
      this.setState({ note: err ? 'Could not start the fight: ' + err : 'Challenge accepted. Your next round hits the ' + r.guardian + '.' + (M.toolNote ? ' ' + M.toolNote : '') });
    };
    out.notYet = () => this.setState({ note: 'No rush. It waits at the gate, and your garden keeps growing meanwhile.' });
    out.hasNote = !!s.note; out.note = s.note;
    return out;
  }
}
