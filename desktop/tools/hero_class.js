class Component extends DCLogic {
  // Hero: your gear (gear only comes from bosses) and the ability tree, bought with Nectar. props: game, helpers (H),
  // heroSvg, seen, choose(kind, fields) -> error or null, markSeen(key), tab.
  constructor(props) {
    super(props);
    this.state = { tab: this.props.tab === 'abilities' ? 'abilities' : 'gear', slot: 'tool', sel: null, node: null, msg: '', confirm: '' };
  }
  componentDidUpdate(pp) { if (pp.tab !== this.props.tab) this.setState({ tab: this.props.tab === 'abilities' ? 'abilities' : 'gear' }); }
  renderVals() {
    const P = this.props, s = this.state, g = P.game, H = P.helpers;
    const R = { common: ['Common', '#CFC6B0'], uncommon: ['Uncommon', '#9DBB6A'], rare: ['Rare', '#7FB0D9'], heirloom: ['Heirloom', '#E3B341'] };
    const RANK = { common: 0, uncommon: 1, rare: 2, heirloom: 3 };
    const FL = /*@FL*/;
    const choose = (kind, f, ok) => { const err = P.choose(kind, f); this.setState({ msg: err ? 'That didn\'t work: ' + err + '.' : ok, confirm: '' }); return err; };
    const nectar = Math.floor(g.nectar + 1e-9);
    const SL = [['tool', 'Tool', 'Tools'], ['outfit', 'Outfit', 'Outfits'], ['charm', 'Charm', 'Charms'], ['hat', 'Hat', 'Hats']];
    const eqOf = (slot) => g.items.find((i) => i.id === g.equipped[slot]);
    const foe = g.siege || g.guardian || { family: H.region(g.region).raiders[0], the: 'the next raider' };
    const foeThe = foe.the || 'the next raider';
    const out = {
      lv: g.level, nectar,
      xp: Math.floor(g.xp), xpCost: g.xpCost, xpPct: Math.round(100 * g.xp / Math.max(1, g.xpCost)) + '%', xpText: Math.floor(g.xp) + ' / ' + g.xpCost + ' XP',
      tabGear: s.tab === 'gear', tabAbil: s.tab === 'abilities', gearSel: s.tab === 'gear' ? 'true' : 'false', abilSel: s.tab === 'abilities' ? 'true' : 'false',
      toGear: () => this.setState({ tab: 'gear', msg: '' }), toAbil: () => this.setState({ tab: 'abilities', msg: '' }),
      heroSvg: P.heroSvg || '',
      slots: SL.map(([k, n]) => ({ label: n, item: H.itemName(eqOf(k)) + (k === 'hat' && !P.hatOn ? ' (off)' : ''), on: s.slot === k ? 'true' : 'false', pick: () => this.setState({ slot: k, sel: null, msg: '', confirm: '' }) })),
      slotTitle: SL.find((x) => x[0] === s.slot)[2], msg: s.msg
    };

    // ---------- gear ----------
    const eq = eqOf(s.slot);
    const owned = g.items.filter((i) => i.slot === s.slot)
      .sort((a, b) => (b.id === eq.id) - (a.id === eq.id) || H.itemPower(b) - H.itemPower(a) || RANK[b.rarity] - RANK[a.rarity] || b.got - a.got);
    const ownedBases = new Set(owned.map((i) => i.base));
    const locked = H.SLOT_BASES[s.slot].filter((b) => !ownedBases.has(b));
    const fake = (b) => ({ id: 'lock-' + b, base: b, slot: s.slot, rarity: 'common', region: g.region, traits: [], from: '', got: 0 });
    const sel = owned.find((i) => i.id === s.sel) || (s.sel && s.sel.startsWith('lock-') ? fake(s.sel.slice(5)) : eq);
    const isLocked = sel.id.startsWith('lock-');
    const line = (it) => (H.BASES[it.base].slot === 'tool' ? 'Power ' + H.fmtPower(H.itemPower(it)) + ' · ' : '') + H.itemPerk(it);
    out.items = owned.map((it) => {
      const rc = R[it.rarity][1], on = sel.id === it.id;
      const fresh = !/starter/i.test(it.from) && !(P.seen || {})['item:' + it.id];
      return {
        name: H.itemName(it), rn: R[it.rarity][0], rc, line: line(it),
        isNew: fresh, eq: it.id === eq.id, sel: on ? 'true' : 'false',
        border: on ? '#E9C25A' : rc, bg: on ? 'rgba(241,231,210,0.12)' : 'rgba(20,17,12,0.18)', op: 1,
        svg: H.gearSvg(it), dot: rc,
        pick: () => { if (fresh) P.markSeen('item:' + it.id); this.setState({ sel: it.id, msg: '', confirm: '' }); }
      };
    }).concat(locked.map((b) => {
      const it = fake(b), on = sel.id === it.id;
      return {
        name: H.cap(H.BASES[b].name), rn: 'Locked', rc: 'rgba(241,231,210,0.25)', line: H.itemPerk(it) + ' · ' + H.BASES[b].how,
        isNew: false, eq: false, sel: on ? 'true' : 'false',
        border: on ? '#E9C25A' : 'rgba(241,231,210,0.12)', bg: on ? 'rgba(241,231,210,0.12)' : 'rgba(20,17,12,0.18)', op: 0.6,
        svg: '', dot: 'rgba(241,231,210,0.25)',
        pick: () => this.setState({ sel: it.id, msg: '', confirm: '' })
      };
    }));
    out.showCompare = true;
    const isTool = s.slot === 'tool';
    const dmg = (it) => H.previewDamage(foe, it, 'clean');
    out.canEquip = !isLocked && sel.id !== eq.id;
    if (sel.id === eq.id) {
      out.cmpTitle = H.itemName(sel) + ' is on';
      out.cmpLine1 = line(sel);
      out.cmpLine2 = isTool ? 'A Clean round against ' + foeThe + ': ' + dmg(sel) + ' damage.' : sel.from;
    } else if (isLocked) {
      out.cmpTitle = 'No ' + H.BASES[sel.base].name + ' yet';
      out.cmpLine1 = H.itemPerk(sel);
      out.cmpLine2 = 'How to get it: ' + H.BASES[sel.base].how + '.';
    } else {
      out.cmpTitle = 'Swap your ' + H.itemName(eq).toLowerCase() + ' for this ' + H.itemName(sel).toLowerCase() + '?';
      out.cmpLine1 = isTool ? 'Power ' + H.fmtPower(H.itemPower(eq)) + ' to ' + H.fmtPower(H.itemPower(sel)) + ', ' + H.itemPerk(eq) + ' to ' + H.itemPerk(sel) : H.itemPerk(eq) + ' to ' + H.itemPerk(sel);
      out.cmpLine2 = isTool ? 'A Clean round against ' + foeThe + ': ' + dmg(eq) + ' to ' + dmg(sel) + ' damage.' : sel.from;
    }
    out.equip = () => { const err = choose('equip', { item: sel.id }, 'Equipped. Your gardener uses it next round.'); if (!err && s.slot === 'hat' && !P.hatOn) P.setHatOn(true); };
    // a hat can be taken off and put back on without losing it
    out.hatBtn = s.slot === 'hat' && sel.id === eq.id ? (P.hatOn ? 'Take it off' : 'Wear it') : '';
    out.toggleHat = () => { const on = !P.hatOn; P.setHatOn(on); this.setState({ msg: on ? 'Hat on.' : 'Hat off. It stays in your gear.', confirm: '' }); };
    if (s.slot === 'hat' && sel.id === eq.id && !P.hatOn) out.cmpTitle = H.itemName(sel) + ' is in your gear, not on your head';

    out.shedText = g.items.length + ' ' + (g.items.length === 1 ? 'piece' : 'pieces');
    out.shedHint = 'Gear only comes from bosses: raiders drop something about 1 time in 3, guardians always do. Later regions drop stronger gear.';

    // ---------- abilities ----------
    // 5 rows of 3 per branch: a row opens at a level, and each ability in it costs that row's Nectar
    const B = H.BRANCHES, AN = H.T.abilityNectar, RL = H.T.rowLevel;
    const rowOf = (i) => Math.floor(i / 3);
    const have = (key, i) => g.learned.has(H.nodeId(key, i));
    const count = (key) => { let n = 0; while (n < 15 && have(key, n)) n++; return n; };
    const canLearn = (key, i) => i === count(key) && g.level >= RL[rowOf(i)] && nectar >= AN[rowOf(i)];
    const ready = B.filter((b) => count(b.key) < 15 && canLearn(b.key, count(b.key))).length;
    out.pts = ready; out.hasPts = ready > 0;
    const node = s.node || (() => { for (const b of B) { const n = count(b.key); if (n < 15 && !b.nodes[n].later) return [b.key, n]; } return ['grower', 0]; })();
    B.forEach((b) => {
      const own = count(b.key);
      out['cnt_' + b.key] = own;
      out['prog_' + b.key] = Math.max(0, own - 1);
      b.nodes.forEach((n, i) => {
        const has = i < own, next = i === own && !n.later;
        const cost = AN[rowOf(i)], open = g.level >= RL[rowOf(i)];
        const selected = node[0] === b.key && node[1] === i;
        out['n_' + b.key + '_' + i] = {
          cls: next && canLearn(b.key, i) ? 'hs-avail' : '',
          sel: selected ? 'true' : 'false',
          aria: b.name + ' ' + (i + 1) + ': ' + n.name + (has ? ', learned' : n.later ? ', coming later' : ', costs ' + cost + ' Nectar' + (open ? '' : ', opens at level ' + RL[rowOf(i)]) + (next ? '' : ', locked')),
          bd: has || next ? b.color : 'rgba(241,231,210,0.22)',
          bg: has ? FL + ' center / 26px no-repeat, ' + b.color : next ? 'rgba(20,17,12,0.55)' : 'rgba(20,17,12,0.4)',
          fg: has ? '#1E1A14' : next && open ? '#F1E7D2' : 'rgba(241,231,210,0.45)',
          txt: has ? '' : n.later ? '…' : String(cost), notHas: !has,
          pick: () => this.setState({ node: [b.key, i], msg: '' })
        };
      });
    });
    const [bk, bi] = node;
    const br = B.find((b) => b.key === bk), nd = br.nodes[bi];
    const own = count(bk), cost = AN[rowOf(bi)], lvl = RL[rowOf(bi)];
    const has = bi < own, next = bi === own;
    out.selColor = br.color;
    out.selWhere = br.name.toUpperCase() + ' · ROW ' + (rowOf(bi) + 1) + ' OF 5';
    out.selName = nd.name; out.selText = nd.rule;
    out.selNectar = cost;
    out.selRowText = g.level >= lvl ? 'Row ' + (rowOf(bi) + 1) + ' is open' : 'Opens at level ' + lvl;
    let st, sc = '#D2C8B0';
    if (has) { st = 'Learned.'; sc = '#C4E08A'; }
    else if (nd.later) st = 'Coming in a later update.';
    else if (g.level < lvl) st = 'This row opens at level ' + lvl + '. You are level ' + g.level + '.';
    else if (!next) st = 'Learn the ' + (bi - own === 1 ? 'one' : bi - own) + ' before it in this branch first.';
    else if (nectar < cost) st = 'Needs ' + cost + ' Nectar. You have ' + nectar + '. Clean rounds earn it.';
    else { st = 'Ready to learn.'; sc = '#F2D98A'; }
    out.selState = st; out.selStateColor = sc;
    out.selCanLearn = next && !nd.later && g.level >= lvl && nectar >= cost;
    out.learn = () => { if (!choose('learn', { node: H.nodeId(bk, bi) }, nd.name + ' learned.')) this.setState({ node: null }); };
    const sureRespec = s.confirm === 'respec';
    const spent = Math.round(g.nectarSpent);
    out.respecLabel = sureRespec ? 'Tap again to take them all back' : 'Take all abilities back' + (spent ? ' (+' + spent + ' Nectar)' : '');
    out.respec = () => sureRespec ? choose('resetTree', {}, 'All abilities are back, and ' + spent + ' Nectar with them.') : this.setState({ confirm: 'respec' });
    return out;
  }
}
