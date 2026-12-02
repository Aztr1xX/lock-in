class Component extends DCLogic {
  // Hero: your gear (equip, upgrade, salvage, make) and the ability tree. props: game, helpers (H),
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
    const pts = g.budsTotal - g.budsSpent;
    const nectar = Math.floor(g.nectar + 1e-9);
    const SL = [['tool', 'Tool', 'Tools'], ['outfit', 'Outfit', 'Outfits'], ['charm', 'Charm', 'Charms'], ['hat', 'Hat', 'Hats']];
    const eqOf = (slot) => g.items.find((i) => i.id === g.equipped[slot]);
    const foe = g.siege || g.guardian || { family: H.region(g.region).raiders[0], the: 'the next raider' };
    const foeThe = foe.the || 'the next raider';
    const mat = (k) => Math.floor((g.materials[k] || 0) + 1e-9);
    const out = {
      lv: g.level, nectar, pts, hasPts: pts > 0, ptsText: pts === 1 ? '1 bud to spend' : pts + ' buds to spend',
      xp: Math.floor(g.xp), xpCost: g.xpCost, xpPct: Math.round(100 * g.xp / Math.max(1, g.xpCost)) + '%', xpText: Math.floor(g.xp) + ' / ' + g.xpCost + ' XP',
      tabGear: s.tab === 'gear', tabAbil: s.tab === 'abilities', gearSel: s.tab === 'gear' ? 'true' : 'false', abilSel: s.tab === 'abilities' ? 'true' : 'false',
      toGear: () => this.setState({ tab: 'gear', msg: '' }), toAbil: () => this.setState({ tab: 'abilities', msg: '' }),
      heroSvg: P.heroSvg || '',
      slots: SL.map(([k, n]) => ({ label: n, item: H.itemName(eqOf(k)), on: s.slot === k ? 'true' : 'false', pick: () => this.setState({ slot: k, sel: null, msg: '', confirm: '' }) })),
      slotTitle: SL.find((x) => x[0] === s.slot)[2], msg: s.msg
    };

    // ---------- gear ----------
    const eq = eqOf(s.slot);
    const owned = g.items.filter((i) => i.slot === s.slot)
      .sort((a, b) => (b.id === eq.id) - (a.id === eq.id) || H.itemPower(b) - H.itemPower(a) || RANK[b.rarity] - RANK[a.rarity] || b.got - a.got);
    const ownedBases = new Set(owned.map((i) => i.base));
    const locked = H.SLOT_BASES[s.slot].filter((b) => !ownedBases.has(b));
    const fake = (b) => ({ id: 'lock-' + b, base: b, slot: s.slot, rarity: 'common', region: g.region, upgrade: 0, traits: [], from: '', got: 0 });
    const sel = owned.find((i) => i.id === s.sel) || (s.sel && s.sel.startsWith('lock-') ? fake(s.sel.slice(5)) : eq);
    const isLocked = sel.id.startsWith('lock-');
    const line = (it) => (H.BASES[it.base].slot === 'tool' ? 'Power ' + H.fmtPower(H.itemPower(it)) + ' · ' : '') + H.itemPerk(it) + (it.upgrade ? ' · +' + it.upgrade : '');
    out.items = owned.map((it) => {
      const rc = R[it.rarity][1], on = sel.id === it.id;
      const fresh = !/starter/i.test(it.from) && !(P.seen || {})['item:' + it.id];
      return {
        name: H.itemName(it) + (it.upgrade ? ' +' + it.upgrade : ''), rn: R[it.rarity][0], rc, line: line(it),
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
      out.cmpTitle = H.cap(H.BASES[sel.base].name) + ' is locked';
      out.cmpLine1 = H.itemPerk(sel);
      out.cmpLine2 = 'How to get it: ' + H.BASES[sel.base].how + '.';
    } else {
      out.cmpTitle = 'Swap your ' + H.itemName(eq).toLowerCase() + ' for this ' + H.itemName(sel).toLowerCase() + '?';
      out.cmpLine1 = isTool ? 'Power ' + H.fmtPower(H.itemPower(eq)) + ' to ' + H.fmtPower(H.itemPower(sel)) + ', ' + H.itemPerk(eq) + ' to ' + H.itemPerk(sel) : H.itemPerk(eq) + ' to ' + H.itemPerk(sel);
      out.cmpLine2 = isTool ? 'A Clean round against ' + foeThe + ': ' + dmg(eq) + ' to ' + dmg(sel) + ' damage.' : sel.from;
    }
    out.equip = () => choose('equip', { item: sel.id }, 'Equipped. Your gardener uses it next round.');

    // upgrade (tools only)
    const up = !isLocked && isTool ? H.upgradeCost(sel, g.learned.has(H.N.toolCare)) : null;
    out.canUpgrade = !!up;
    if (up) {
      const afford = mat(up.material) >= up.amount && nectar >= up.nectar;
      out.upgradeLabel = 'Upgrade to +' + (sel.upgrade + 1) + ': ' + up.amount + ' ' + up.material + (up.nectar ? ', ' + up.nectar + ' Nectar' : '');
      out.upgradeOff = !afford;
      out.upgrade = () => afford ? choose('upgrade', { item: sel.id }, 'Upgraded to +' + (sel.upgrade + 1) + '. +3% Power.') : this.setState({ msg: 'You need ' + up.amount + ' ' + up.material + (up.nectar ? ' and ' + up.nectar + ' Nectar' : '') + '. You have ' + mat(up.material) + ' ' + up.material + (up.nectar ? ' and ' + nectar + ' Nectar' : '') + '.' });
    }
    // salvage (anything not worn), with a second tap to be sure
    out.canSalvage = !isLocked && sel.id !== eq.id;
    if (out.canSalvage) {
      const m = H.region(sel.region).material, n = H.T.salvage[sel.rarity];
      const sure = s.confirm === 'salvage:' + sel.id;
      out.salvageLabel = sure ? 'Tap again to salvage' : 'Salvage for ' + n + ' ' + m;
      out.salvage = () => sure ? (choose('salvage', { item: sel.id }, 'Salvaged. +' + n + ' ' + m + '.'), this.setState({ sel: null })) : this.setState({ confirm: 'salvage:' + sel.id });
    }
    // make: a recipe for a locked item, or a tool in this region's material
    let recipe = null;
    if (isLocked) {
      const key = Object.keys(H.RECIPES).find((k) => H.RECIPES[k].base === sel.base);
      if (key && g.region >= H.RECIPES[key].region) recipe = { id: key, cost: H.RECIPES[key].cost, label: 'Make it' };
    } else if (isTool && sel.region < g.region) {
      const m = H.region(g.region).material;
      recipe = { id: 'basic:' + sel.base, cost: { [m]: 10, twine: 2 }, label: 'Make a ' + m + ' ' + H.BASES[sel.base].name };
    }
    out.canCraft = !!recipe;
    if (recipe) {
      const costText = Object.entries(recipe.cost).map(([k, n]) => n + ' ' + k).join(', ');
      const afford = Object.entries(recipe.cost).every(([k, n]) => mat(k) >= n);
      out.craftLabel = recipe.label + ': ' + costText;
      out.craftOff = !afford;
      out.craft = () => afford ? choose('craft', { recipe: recipe.id }, 'Made. It\'s in your shed.') : this.setState({ msg: 'You need ' + costText + '.' });
    }
    const shed = Object.entries(g.materials).filter(([, n]) => n >= 1).map(([k, n]) => Math.floor(n + 1e-9) + ' ' + k);
    out.shedText = shed.length ? shed.join(', ') : 'nothing yet';
    out.shedHint = 'Beaten raiders and harvests bring materials. Upgrade a tool for +3% Power a step, up to +' + H.T.maxUpgrade + '.';

    // ---------- abilities ----------
    const B = H.BRANCHES, BC = H.T.budCost, NC = H.T.nodeNectar;
    const have = (key, i) => g.learned.has(H.nodeId(key, i));
    const count = (key) => { let n = 0; while (n < 15 && have(key, n)) n++; return n; };
    const node = s.node || (() => { for (const b of B) { const n = count(b.key); if (n < 15 && !b.nodes[n].later) return [b.key, n]; } return ['grower', 0]; })();
    B.forEach((b) => {
      const own = count(b.key);
      out['cnt_' + b.key] = own;
      out['prog_' + b.key] = Math.max(0, own - 1);
      b.nodes.forEach((n, i) => {
        const has = i < own, next = i === own && !n.later;
        const cost = NC[i + 1] && !g.paidNectar.has(H.nodeId(b.key, i)) ? NC[i + 1] : 0;
        const afford = pts >= BC[i] && nectar >= cost;
        const selected = node[0] === b.key && node[1] === i;
        out['n_' + b.key + '_' + i] = {
          cls: next && afford ? 'hs-avail' : '',
          sel: selected ? 'true' : 'false',
          aria: b.name + ' ' + (i + 1) + ': ' + n.name + (has ? ', learned' : n.later ? ', coming later' : ', costs ' + BC[i] + (BC[i] === 1 ? ' bud' : ' buds') + (next ? '' : ', locked')),
          bd: has || next ? b.color : 'rgba(241,231,210,0.22)',
          bg: has ? FL + ' center / 26px no-repeat, ' + b.color : next ? 'rgba(20,17,12,0.55)' : 'rgba(20,17,12,0.4)',
          fg: has ? '#1E1A14' : next ? '#F1E7D2' : 'rgba(241,231,210,0.45)',
          txt: has ? '' : n.later ? '…' : String(BC[i]), notHas: !has,
          pick: () => this.setState({ node: [b.key, i], msg: '' })
        };
      });
    });
    const [bk, bi] = node;
    const br = B.find((b) => b.key === bk), nd = br.nodes[bi];
    const own = count(bk), buds = BC[bi];
    const cost = NC[bi + 1] && !g.paidNectar.has(H.nodeId(bk, bi)) ? NC[bi + 1] : 0;
    out.selCostText = buds === 1 ? '1 bud' : buds + ' buds';
    const has = bi < own, next = bi === own;
    out.selColor = br.color;
    out.selWhere = br.name.toUpperCase() + ' · NODE ' + (bi + 1) + ' OF 15';
    out.selName = nd.name; out.selText = nd.rule;
    out.selHasNectar = cost > 0; out.selNectar = cost;
    let st, sc = '#D2C8B0';
    if (has) { st = 'Learned.'; sc = '#C4E08A'; }
    else if (nd.later) st = 'Coming in a later update.';
    else if (!next) st = 'Learn the ' + (bi - own) + ' before it in this branch first.';
    else if (pts < buds) st = 'Needs ' + buds + ' buds. You have ' + pts + '. Your next level brings ' + (g.level + 1) + '.';
    else if (nectar < cost) st = 'Needs ' + cost + ' Nectar. You have ' + nectar + '. Clean rounds earn it.';
    else { st = 'Ready to learn.'; sc = '#F2D98A'; }
    out.selState = st; out.selStateColor = sc;
    out.selCanLearn = next && !nd.later && pts >= buds && nectar >= cost;
    out.learn = () => { if (!choose('learn', { node: H.nodeId(bk, bi) }, nd.name + ' learned.')) this.setState({ node: null }); };
    const sureRespec = s.confirm === 'respec';
    out.respecLabel = sureRespec ? 'Tap again to take them all back' : 'Take all buds back (free)';
    out.respec = () => sureRespec ? choose('resetTree', {}, 'All buds are back. Nectar you paid stays paid, so relearning those is free.') : this.setState({ confirm: 'respec' });
    return out;
  }
}
