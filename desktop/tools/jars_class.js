class Component extends DCLogic {
  // Your storm jars (the shed). props: J (shelves of jars, built by StatsPage), onback.
  constructor(props) { super(props); this.state = { sel: null }; }
  renderVals() {
    const J = this.props.J || { shelves: [] }, s = this.state;
    const all = J.shelves.flatMap((sh) => sh.jars);
    const j = all.find((x) => x.id === s.sel) || all[0] || null;
    const hm = (m) => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return h && r ? h + ' h ' + r + ' m' : h ? h + ' h' : r + ' m'; };
    return {
      shelves: J.shelves.map((sh) => ({ label: sh.label, jars: sh.jars.map((x) => ({ ...x, pressed: j && j.id === x.id ? 'true' : 'false', pick: () => this.setState({ sel: x.id }) })) })),
      empty: all.length === 0, hasSel: !!j,
      dCol: j ? j.color : '', dTag: j ? (j.subject + ' · ' + j.kind).toUpperCase() : '', dName: j ? j.name : '', dDate: j ? j.dateLong : '',
      dRev: j ? 'Revised ' + hm(j.done) + ' of ' + hm(j.goal) : '', dDays: j ? j.days + (j.days === 1 ? ' day' : ' days') + ' of revision' : '',
      dPct: j ? Math.min(100, Math.round(100 * j.done / j.goal)) : 0,
      dRes: j ? j.result : '', dHow: j ? j.how || 'Not saved' : '', dMark: j ? (j.mark === null ? 'Not added yet' : j.mark + '%') : '',
      openSel: () => j && this.props.onopen && this.props.onopen(j.id),
      back: () => this.props.onback && this.props.onback()
    };
  }
}
