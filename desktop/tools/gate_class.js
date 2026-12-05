class Component extends DCLogic {
  // A guardian at the gate. props: G (worked out by GatePage: the guardian, its rewards, the
  // round estimate and your gardener), A (challenge, close).
  constructor(props) { super(props); this.state = { pick: '' }; }
  renderVals() {
    const G = this.props.G || {}, A = this.props.A || {};
    const p = G.fighting ? 'fight' : this.state.pick;
    const fmt = (n) => Math.round(n).toLocaleString('en-US');
    return {
      rootCls: 'gg-arrive ' + (p === 'fight' ? 'gg-ready' : ''),
      heroWrap: p === 'fight' ? 'gg-ready' : '',
      heroFace: p === 'fight' ? 'hx-determined' : p === 'wait' ? 'hx-calm' : 'hx-alert',
      heroSvg: G.heroSvg || '', guardianSvg: G.guardianSvg || '',
      hp: Math.round(G.hp || 0), max: Math.round(G.max || 1), hpPct: Math.round(100 * (G.hp || 0) / Math.max(1, G.max || 1)),
      hpLabel: (G.name || 'Guardian') + ' health',
      kicker: (G.region || '').toUpperCase() + ' FULLY EXPLORED',
      title: G.title || '', hpLine: (G.family || '') + ' · ' + fmt(G.hp || 0) + (G.fighting ? ' of ' + fmt(G.max || 0) : '') + ' health',
      toText: 'To the ' + (G.next || ''), opens: 'Opens the ' + (G.next || ''),
      gains: G.gains || '', recipe: G.recipe || '', hasRecipe: !!G.recipe,
      mainLine: G.mainLine || '',
      shLine: p === 'fight' ? 'Go get it! I believe in you.' : p === 'wait' ? 'Good call. It is not going anywhere.' : 'Whoa, that is a big one. The ' + (G.next || 'next region') + ' is just past it!',
      challengeLabel: 'Challenge ' + (G.the || 'it'),
      choosing: !p, decided: !!p,
      challenge: () => { const err = A.challenge && A.challenge(); if (!err) this.setState({ pick: 'fight' }); },
      notYet: () => this.setState({ pick: 'wait' }),
      doneLine: G.fighting && G.siegeOn ? 'The fight is paused while a raider camps in your garden. Beat the raider first.'
        : p === 'fight' ? 'Fight on. Your next round hits it, and the damage shows here and on Home.' : 'It waits at the gate. Challenge it from the map whenever you like.',
      close: () => A.close && A.close()
    };
  }
}
