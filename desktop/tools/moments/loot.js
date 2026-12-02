class Component extends DCLogic {
  // The loot pouch. props: I (the drop and its comparison, worked out by AfterRound), onequip,
  // onsalvage, onnext.
  constructor(props) { super(props); this.state = { open: false, done: '' }; }
  renderVals() {
    const I = this.props.I || {}, s = this.state, P = this.props;
    const rk = I.rarity || 'common';
    const R = { common: ['Common', '#CFC6B0'], uncommon: ['Uncommon', '#8DB86A'], rare: ['Rare', '#7FB0D9'], heirloom: ['Heirloom', '#E9C25A'] };
    const r = R[rk] || R.common;
    const traits = (I.traits || []).map((t) => ({ kind: 'Trait', name: t[0], text: t[1], bg: 'rgba(241,231,210,0.16)', fg: '#F1E7D2' }));
    const dupe = !!I.dupe;
    return {
      closed: !s.open, opened: s.open,
      kicker: (I.from || 'You found').toUpperCase(),
      headline: s.open ? I.name : 'A loot pouch',
      open: () => this.setState({ open: true }),
      rColor: r[1], rName: r[0], rayOpacity: { common: 0.06, uncommon: 0.12, rare: 0.18, heirloom: 0.26 }[rk],
      heroSvg: I.heroSvg || '', itemSvg: I.svg || '', itemName: I.name || '', itemSlot: I.slotName || '',
      compareText: I.compareText || '', rows: I.rows || [],
      hasTraits: traits.length > 0, traits,
      isDupe: dupe, dupeText: I.dupeText || '',
      pityLine: I.pityLine || '',
      notDone: !s.done, done: !!s.done,
      primaryLabel: dupe ? 'Salvage for ' + I.salvage : 'Equip it',
      secondaryLabel: dupe ? 'Keep it' : 'Keep in your shed',
      primary: () => {
        const err = dupe ? P.onsalvage && P.onsalvage() : P.onequip && P.onequip();
        this.setState({ done: err ? err : dupe ? 'Salvaged. +' + I.salvage + ' for upgrades.' : 'Equipped. Your gardener uses it next round.' });
      },
      keep: () => this.setState({ done: 'Put in your shed. Swap it in any time from Hero, Gear.' }),
      doneText: s.done,
      next: () => P.onnext && P.onnext()
    };
  }
}
