class Component extends DCLogic {
  // Level up after a round. props: L (worked out by AfterRound), onnext, onspend.
  constructor(props) { super(props); this.state = { rs: false }; }
  replay() { clearTimeout(this.t); this.setState({ rs: true }); this.t = setTimeout(() => this.setState({ rs: false }), 40); }
  renderVals() {
    const d = this.props.L || {};
    const UN = {
      shears: ['Shears unlocked', 'Strong against bramble raiders. Find them in your gear.'],
      hoe: ['Hoe and wool beanie unlocked', 'The hoe is good against everything. The beanie is yours to wear.'],
      stone: ['River stone unlocked', 'A charm that finds Nectar on your first Clean round of the week.']
    };
    const u = d.unlock ? UN[d.unlock] : ['', ''];
    const plot = d.plot ? (d.unlock ? ', plus a new plot' : 'A new plot') : '';
    return {
      rootCls: this.state.rs ? 'lv-skip' : '',
      lv: d.lv, nextLv: d.lv + 1,
      xpText: d.after + ' / ' + d.costAfter + ' XP',
      after: d.after, costAfter: d.costAfter,
      aPct: 100, bPct: Math.round(100 * d.after / Math.max(1, d.costAfter)),
      budTitle: '+' + d.buds + ' buds',
      ptsLine: 'Each level grows as many buds as its number. Spend them to open abilities on your branches.',
      spendLabel: 'Spend your buds',
      hasUnlock: !!(d.unlock || d.plot), un_shears: d.unlock === 'shears', un_hoe: d.unlock === 'hoe',
      unlockTitle: (u[0] || '') + plot, unlockLine: u[1] || 'Plant something new in it from the garden.',
      gainLine: d.gainLine || '',
      nextLine: d.nextLine || '',
      heroSvg: d.heroSvg || '',
      replay: () => this.replay(),
      next: () => this.props.onnext && this.props.onnext(),
      spend: () => this.props.onspend && this.props.onspend()
    };
  }
}
