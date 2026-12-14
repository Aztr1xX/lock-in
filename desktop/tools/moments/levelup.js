class Component extends DCLogic {
  // Level up after a round. props: L (worked out by AfterRound), onnext, onspend.
  constructor(props) { super(props); this.state = { rs: false }; }
  replay() { clearTimeout(this.t); this.setState({ rs: true }); this.t = setTimeout(() => this.setState({ rs: false }), 40); }
  renderVals() {
    const d = this.props.L || {};
    return {
      rootCls: this.state.rs ? 'lv-skip' : '',
      lv: d.lv, nextLv: d.lv + 1,
      xpText: d.after + ' / ' + d.costAfter + ' XP',
      after: d.after, costAfter: d.costAfter,
      aPct: 100, bPct: Math.round(100 * d.after / Math.max(1, d.costAfter)),
      budTitle: d.nectar + ' Nectar to spend',
      ptsLine: d.ready ? 'Enough for ' + (d.ready === 1 ? 'an ability' : d.ready + ' abilities') + ' in Hero.' : 'Clean rounds earn 3 every 25 minutes. Abilities cost Nectar.',
      spendLabel: 'See abilities',
      hasUnlock: (d.row !== null && d.row !== undefined) || !!d.gift, un_shears: false, un_hoe: false,
      unlockTitle: d.gift ? d.gift.title : 'Row ' + ((d.row || 0) + 1) + ' of abilities is open', unlockLine: d.gift ? d.gift.line : 'New abilities on all three branches, ' + (d.rowCost || 0) + ' Nectar each.',
      gainLine: d.gainLine || '',
      nextLine: d.nextLine || '',
      heroSvg: d.heroSvg || '',
      replay: () => this.replay(),
      next: () => this.props.onnext && this.props.onnext(),
      spend: () => this.props.onspend && this.props.onspend()
    };
  }
}
