class Component extends DCLogic {
  // The hero strike after a round (charged strike B). props: S (the strike, worked out by
  // AfterRound), onnext. Click or Space skips to the end frame; a second press moves on.
  constructor(props) {
    super(props);
    this.state = { skipped: false, endT: false };
  }
  componentDidMount() {
    this.onKey = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); this.press(); } };
    window.addEventListener('keydown', this.onKey);
    // the strike plays once (3.8 s); hold the end frame a moment, then move on by itself
    this.endTimer = setTimeout(() => this.setState({ endT: true, skipped: true }), 3800);
    this.nextTimer = setTimeout(() => this.props.onnext && this.props.onnext(), 6300);
  }
  componentWillUnmount() { window.removeEventListener('keydown', this.onKey); clearTimeout(this.endTimer); clearTimeout(this.nextTimer); }
  press() {
    if (!this.state.skipped) {
      this.setState({ skipped: true });
      clearTimeout(this.nextTimer);
      this.nextTimer = setTimeout(() => this.props.onnext && this.props.onnext(), 2500);
    } else if (this.props.onnext) this.props.onnext();
  }
  renderVals() {
    const S = this.props.S || {}, s = this.state;
    const G = { clean: ['Clean', '#F2CF66', '#9DBB6A', '60px'], good: ['Good', '#EBDDB4', '#D9C27A', '54px'], rough: ['Rough', '#E9DFC4', '#D98A5F', '46px'] };
    const g = G[S.grade] || G.clean;
    const max = Math.max(1, S.max || 1);
    const tool = S.tool || 'trowel';
    const r = S.raider || 'slug';
    const fin = !!S.beaten;
    const ended = s.skipped || s.endT;
    return {
      skCls: 'sk-root sk-' + (G[S.grade] ? S.grade : 'clean') + (fin ? ' sk-fin' : ' sk-hit') + ' sk-t-' + tool + ' sk-r-' + r +
        (S.bonus ? ' sk-bonus' : '') + ' sk-once' + (s.skipped ? ' sk-skipped' : ''),
      skNum: String(S.dmg || 0), skNumFill: g[1], skNumSize: g[3], skChip: g[0] + ' ×' + (S.mult || 1), skChipFill: g[2],
      skF0: ((S.before || 0) / max).toFixed(3), skF1: ((S.after || 0) / max).toFixed(3),
      skHp0: Math.round(S.before || 0) + ' / ' + Math.round(max), skHp1: Math.round(S.after || 0) + ' / ' + Math.round(max),
      skName: S.name || '', skFinText: 'Beaten', skLoot: S.loot || 'A loot pouch',
      skMin: (S.minutes || 0) + ' min', skPow: '× ' + (S.power || '10') + ' power', skMul: '×' + (S.mult || 1) + ' ' + g[0], skBonus: S.bonus || '',
      skG1: '#86995A', skG2: '#688246', skShr: S.shrubert !== false,
      skShrBody: '#9BC65E', skShrShade: '#739F45', skShrHi: '#C4E08A',
      heroSvg: S.heroSvg || '', raiderSvg: S.raiderSvg || '',
      title: S.title || 'Round done',
      hint: ended ? 'Click or press Space to carry on' : 'Click or press Space to skip',
      skAria: 'Your gardener strikes ' + (S.the || 'the raider') + ' for ' + (S.dmg || 0) + ' damage' + (fin ? ' and beats it.' : '.') + ' Click or press Space to ' + (ended ? 'carry on.' : 'skip.'),
      skip: () => this.press()
    };
  }
}
