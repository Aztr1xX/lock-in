// Plays one student's years through the app itself: the real store (saving, reloading, exams, the plan),
// the real round (run.svelte.ts: subjects, topics, breaks, flags and taking them back) and the real game.
// Only what a person would do is made up. Everything that happens is written down as it happens.
import { clock, wall } from "./stage";
import { store } from "../../../src/game/store.svelte";
import { run } from "../../../src/round/run.svelte";
import { T } from "../../../src/game/tuning";
import { addDays, dayKey, daysBetween, itemPower, weekKey, examWindowDays, unlockedSpecies, MIN, HOUR, DAY } from "../../../src/game/engine";
import { PAIRS, REGIONS } from "../../../src/game/content";
import { SHOP } from "../../../src/game/extras";
import { estimateGoalMin } from "../../../src/game/planner";
import { goalThatFits, weekThatFits } from "../../../src/game/planView";
import { fullScreen, steps } from "../../../src/moments/moment";
import { news } from "../../../src/moments/news";
import { dayKeyOfDate } from "../../../src/game/view";
import { rng } from "../../../src/game/rng";
import { readSave } from "../../../src/game/save";
import { dow, plus, type Person, type Sitting } from "./people";

export interface Opt { seed?: string; follows?: number; save?: (day: number, text: string) => void }
export interface Note { day: string; n: number; kind: string; text: string }

const at = (day: string, hour: number) => { const [y, m, d] = day.split("-").map(Number); return new Date(y, m - 1, d, Math.floor(hour), Math.round((hour % 1) * 60)).getTime(); };
const midnight = (day: string) => at(day, 0);

/** A plain forgetting curve, to compare ways of revising. It is a model, not a measurement of anyone:
 *  each topic is forgotten over time, slower each time it is gone over again after a gap. */
class Memory {
  topics: { got: number; stay: number; last: number; n: number }[];
  constructor(n: number, public perTopic: number) { this.topics = Array.from({ length: n }, () => ({ got: 0, stay: 3, last: 0, n: 0 })); }
  now(t: { got: number; stay: number; last: number }, day: number) { return t.got * Math.exp(-Math.max(0, day - t.last) / t.stay); }
  study(i: number, min: number, day: number) {
    const t = this.topics[i], dose = min / this.perTopic, r = t.n ? Math.exp(-Math.max(0, day - t.last) / t.stay) : 0;
    if (t.n) t.stay *= 1 + 1.3 * (1 - r) * Math.min(1, dose * 2);
    t.got = Math.min(1, this.now(t, day) + dose); t.last = day; t.n++;
  }
  weakest(day: number) { let w = 0; for (let i = 1; i < this.topics.length; i++) if (this.now(this.topics[i], day) < this.now(this.topics[w], day)) w = i; return w; }
  ready(day: number) { return this.topics.reduce((a, t) => a + this.now(t, day), 0) / this.topics.length; }
  touched() { return this.topics.filter((t) => t.n).length; }
}

export async function play(p: Person, o: Opt = {}) {
  process.env.TZ = p.tz;
  const r = rng(`life:${p.key}${o.seed ?? ""}`), chance = (x: number) => r() < x;
  const follows = o.follows ?? p.follows;
  const notes: Note[] = [], bugs = new Map<string, { n: number; first: string; text: string }>();
  const count: Record<string, number> = {}, firstOf: Record<string, number> = {};
  const add = (k: string, n = 1) => (count[k] = (count[k] ?? 0) + n);
  let day = p.start, dn = 0;
  const note = (kind: string, text: string) => void notes.push({ day, n: dn, kind, text });
  const once = (k: string, text: string) => { if (firstOf[k] === undefined) { firstOf[k] = dn; note(k, text); } };
  const bug = (k: string, text: string) => { const b = bugs.get(k); if (b) b.n++; else { bugs.set(k, { n: 1, first: day, text }); note("bug", `${k}: ${text}`); } };

  clock.now = at(p.start, p.startHour % 24);
  await store.load();
  const last = plus(p.start, p.days);
  const subs = () => p.subjectsAt(day);
  store.setProfile({ onboarded: true, name: p.name });
  if (subs().length) store.setSettings({ subjects: ["General", ...new Set([...store.data.settings.subjects.slice(1), ...subs()])], subject: subs()[0] });
  store.choose("grow", { species: "daisy" });
  store.startTips();
  store.setSettings({ camera: p.camera, blocking: p.blocking });
  let setUp = false;

  // the exams of their life, whether or not they tell the app
  const all: (Sitting & { app: string | null; inApp: boolean; memory: Memory; early: number; mine: number; wide?: number; short0?: number; same?: boolean })[] = p.exams(p.start, last)
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0)).map((e) => { const n = Math.max(1, e.topics || { small: 3, medium: 5, large: 10, huge: 16 }[e.size]); return { ...e, app: null, inApp: chance(p.adds), memory: new Memory(n, estimateGoalMin(e.size, e.hard, e.topics) / n / 1.6), early: 0, mine: 0 }; });
  const done: any[] = [];
  const topicNames = (e: Sitting) => Array.from({ length: e.topics }, (_, i) => `${e.subject} topic ${i + 1}`);
  const lately: Record<string, number> = {};

  let phase = "", session = new Set<string>(), home = "", undoDay = "", undid = 0;
  let intended: Record<string, number> = {}, wrong = 0, misfiled = 0;
  const weeksBroken: { day: string; had: number; why: string }[] = [];
  const news1: number[] = []; // days on which something in the game was new
  const roundLog: number[] = [];
  let was = { weeks: 0, region: 0, kinds: 0, power: 0 }, pestSince = 0, quiet = 0, stuck = 0, stuckMax = 0;
  const pests: { kind: string; region: number; days: number; rounds: number; rule: string; examWeek: boolean }[] = [];
  const planDays: { planned: number; could: number; did: number; kept: boolean; phase: string }[] = [];
  let slow = 0, slowest = 0, views = 0;
  const why = (k: string) => p.away.find((a) => k >= a.from && k <= a.to)?.why ?? ({ break: "holiday", term: "ordinary week", exam: "exam weeks" } as Record<string, string>)[p.phase(k)];

  /** What a restart does: the save is written and opened again, and has to come back the same. */
  async function restart() {
    await store.flush();
    if (store.saveError) bug("save failed", store.saveError);
    const before = JSON.stringify(store.data);
    let back;
    try { back = readSave(JSON.parse(before)); } catch (e) { bug("save would not open", String((e as Error).message ?? e)); return; }
    if (JSON.stringify(back.game) !== JSON.stringify(JSON.parse(before).game)) bug("garden changed on reopening", "the ledger differs");
    if (back.rounds.length !== store.data.rounds.length) bug("rounds lost on reopening", `${store.data.rounds.length} to ${back.rounds.length}`);
    if (back.exams.length !== store.data.exams.length) bug("exams lost on reopening", `${store.data.exams.length} to ${back.exams.length}`);
    for (const k of Object.keys(store.data.settings) as (keyof typeof back.settings)[]) if (JSON.stringify(back.settings[k]) !== JSON.stringify(store.data.settings[k])) bug(`setting changed on reopening: ${k}`, `${JSON.stringify(store.data.settings[k]).slice(0, 300)} became ${JSON.stringify(back.settings[k]).slice(0, 300)}`);
    await store.load();
    session = new Set();
  }

  /** Goes away in a while: some people mark it before they go. */
  const asked = new Set<string>();
  function markHoliday() {
    for (let k = plus(day, 1), n = 1; n <= 14; k = plus(k, 1), n++) {
      const trip = p.away.find((a) => a.from === k && /spain|new job/i.test(a.why));
      if (!trip && !(p.phase(k) === "break" && p.phase(plus(k, -1)) !== "break")) continue;
      if (asked.has(k)) return;
      asked.add(k);
      if (!chance(0.6)) return;
      let to = trip?.to ?? k;
      if (!trip) for (let m = 1; m < 84 && p.phase(plus(k, m)) === "break"; m++) to = plus(k, m);
      const no = store.choose("holiday", { from: k, to });
      if (no) once("holiday refused", no); else { add("holidays marked"); note("holiday", `Marked ${k} to ${to} as a holiday.`); }
      return;
    }
  }
  /** The plan page's offer to use the week they really have. */
  let offered = 0;
  function fitWeek() {
    if (dn - offered < 28 || !store.plan) return;
    const w = weekThatFits(store.game, store.data.settings.planWeek.map((m) => m ?? store.data.settings.goalMin));
    if (!w) return;
    offered = dn; add("offered their usual week");
    if (chance(0.6)) { store.setPlanWeek(w.week); add("took their usual week"); }
  }

  /** What Home does when it is on the screen (StartBlock and MonthPanel). */
  function lookAtHome() {
    const g = store.game, pn = store.plan;
    if (pn && !pn.fixed && pn.today.length) store.fixTodayPlan();
    const next = store.plan?.next;
    if (next) {
      const k = `${g.today}:${next.examId}:${next.kind}`;
      if (!session.has(k)) {
        session.add(k);
        if (store.data.settings.subject !== next.subject) { add("subject set by the plan"); store.setSettings({ subject: next.subject }); }
      }
    }
  }

  function addExams() {
    let added = 0;
    for (const e of all) {
      if (!e.inApp || e.app || e.day <= day || daysBetween(day, e.day) > e.lead) continue;
      if (!store.data.settings.subjects.includes(e.subject)) store.setSettings({ subjects: [...store.data.settings.subjects, e.subject] });
      const before = store.data.exams.length, topics = e.topics && chance(p.lists) ? topicNames(e) : [];
      const full = estimateGoalMin(e.size, e.hard, topics.length), fit = goalThatFits(store.game, store.data, { subject: e.subject, day: e.day, fullMin: full });
      if (!fit.fits) add("offered a goal that fits");
      store.addExam({ title: e.title, subject: e.subject, kind: e.kind, date: midnight(e.day), goalMin: fit.goalMin, ...(fit.fits ? {} : { fullMin: full }), size: e.size, hard: e.hard, topics: topics.map((name) => ({ name, conf: 0 as const })) });
      if (store.data.exams.length !== before + 1) { bug("exam not added", e.title); continue; }
      e.app = store.data.exams.at(-1)!.id;
      added++; add("exams added");
      lookAtHome(); // Home is behind the sheet, so it takes in each one as it is added
      const pl = store.plan?.plan.exams.find((x) => x.id === e.app);
      e.short0 = pl?.shortMin ?? 0;
      e.wide = examWindowDays(store.data.exams.at(-1)!.goalMin);
      if ((pl?.shortMin ?? 0) > 0) add("told it won't fit when adding");
      const clash = store.data.exams.find((x) => x.id !== e.app && dayKeyOfDate(x.date) === e.day);
      if (clash) { e.same = true; add("two exams on one day"); once("same day", `${e.title} is on the same day as ${clash.title}.`); }
    }
    if (added >= 2) {
      const pn = store.plan;
      const fixed = store.game.planDays.get(store.game.today)?.blocks ?? [];
      const fresh = new Set(all.filter((e) => e.app && e.day > day).map((e) => e.app));
      if (pn && fixed.length && fresh.size > 1 && new Set(fixed.map((b) => b.examId)).size === 1) { add("plan fixed after the first of several exams"); }
    }
  }

  const upcoming = () => all.filter((e) => e.day > day && daysBetween(day, e.day) <= Math.max(e.lead, 14));
  /** What they would study next if nobody told them. */
  function ownPick(): string {
    const s = subs(); if (!s.length) return "General";
    const soon = upcoming().filter((e) => daysBetween(day, e.day) <= (p.crams > 0.6 ? 7 : 21));
    if (soon.length && chance(0.35 + 0.6 * p.crams)) return soon[0].subject;
    if (soon.length && chance(0.6)) return soon[Math.floor(r() * soon.length)].subject;
    // the one left longest, more or less
    return [...s].sort((a, b) => (lately[a] ?? 0) - (lately[b] ?? 0))[chance(0.6) ? 0 : Math.floor(r() * s.length)];
  }

  function learn(subject: string, min: number, topic?: string) {
    const live = all.filter((e) => e.subject === subject && e.day > day);
    if (!live.length) return;
    const e = live[0];
    if (daysBetween(day, e.day) > 240) return;
    const i = topic ? Math.max(0, topicNames(e).indexOf(topic)) : chance(0.5) ? e.memory.weakest(dn) : e.memory.topics.findIndex((t) => !t.n || dn - t.last > 3);
    e.memory.study(Math.max(0, i), min, dn);
    e.mine += min;
  }

  async function doRound(wanted: string, len: number, roundNo: number, budget: number): Promise<number> {
    const st = store.data.settings, onBreak = run.phase === "break";
    // starting: from Home the setting counts, from a break the next subject does
    const offered = onBreak ? run.nextSubject : st.subject;
    let subject = offered;
    const planSays = store.plan?.next?.subject;
    if (offered !== wanted) {
      if (planSays === offered && chance(follows)) wanted = offered; // happy to do what the plan says
      else if (chance(p.switches)) { subject = wanted; add("changed the subject by hand"); if (planSays === offered) add("changed it back from the plan's"); }
      else { wrong++; add("rounds under the wrong subject"); }
    }
    if (onBreak) run.nextSubject = subject; else if (st.subject !== subject) store.setSettings({ subject });
    const t0 = clock.now;
    await run.start(onBreak ? subject : undefined);
    if (run.phase !== "focus") { bug("round did not start", run.phase); return 0; }
    if (run.subject !== subject) bug("round started with another subject", `${subject} became ${run.subject}`);
    const target = run.countUp ? Math.min(T.maxRoundMin, len) : run.planned;
    let focused = target, how: "done" | "early" = "done";
    if (chance(p.quits)) { focused = Math.max(2, target * r()); how = "early"; add("rounds ended early"); }
    const cut = chance(p.crash);
    if (cut) focused = Math.max(2, target * r());
    const paused = chance(0.12) ? 2 + r() * 12 : 0;
    // what gets flagged
    const n = (rate: number) => { let k = 0; for (let x = r(), l = Math.exp(-rate * focused / 60), acc = l, i = 1; x > acc && i < 12; i++) { k++; l *= (rate * focused / 60) / i; acc += l; } return k; };
    const flags: any[] = [], falseOnes = new Set<any>();
    const flag = (kind: string, what: string, fake = false) => { const f = { kind, at: t0 + r() * focused * MIN, secs: kind === "phone" ? 20 + r() * 200 : 0, what, counted: true }; flags.push(f); if (fake) falseOnes.add(f); };
    if (p.blocking) { for (let i = n(p.sites); i > 0; i--) flag("site", "youtube.com"); for (let i = n(p.apps); i > 0; i--) flag("app", "Steam"); }
    if (p.camera) { for (let i = n(p.phone); i > 0; i--) flag("phone", "Phone in your hand"); for (let i = n(p.falsePhone); i > 0; i--) flag("phone", "Phone in your hand", true); }
    flags.sort((a, b) => a.at - b.at);
    clock.now = Math.round(t0 + (focused + paused) * MIN);
    run.focusedSecs = focused * 60;
    run.flags = flags.map((f) => ({ ...f }));
    if (p.camera) run.camStatus = "on";
    if (p.blocking) { run.blockOn = true; (run as any).blockedSecs = focused * 60; }
    if (cut) {
      // the PC goes off: what the last note kept is offered when it's back
      store.refreshNow();
      run.note();
      const noted = store.data.running;
      run.phase = "idle";
      await store.flush();
      clock.now += 40 * MIN;
      await restart();
      add("rounds cut off");
      if (focused > 1.1 && !store.leftover) bug("a cut off round was not offered back", `${Math.round(focused)} min`);
      const kept = store.keepLeftover();
      if (kept && noted && Math.abs(kept.focused - noted.focused) > 0.6) bug("a cut off round came back shorter", `${noted.focused} to ${kept.focused}`);
      if (kept && dayKey(kept.end) !== dayKey(noted!.end)) bug("a cut off round moved to another day", "");
      learn(wanted, focused); lately[wanted] = clock.now;
      return focused;
    }
    const nectar0 = store.game.nectar;
    await run.finish(how);
    const out = run.outcome;
    if (!run.record) { if (focused >= 1) bug("round not saved", run.saveProblem); run.leave(); return focused; }
    if (!out) { bug("round has no result", run.record.id); run.leave(); return focused; }
    roundLog.push(focused);
    add("rounds");
    intended[wanted] = (intended[wanted] ?? 0) + focused;
    if (wanted !== subject) {
      const mend = chance(0.35); // some notice and put it right in the calendar
      if (mend && store.data.settings.subjects.includes(wanted)) { if (store.setRoundSubject(run.record.id, wanted)) add("rounds put under the right subject"); else bug("a round's subject could not be corrected", `${subject} to ${wanted}`); }
      else misfiled += focused;
    }
    learn(wanted, focused, wanted === subject ? run.topic : undefined);
    lately[wanted] = clock.now;
    if (!out.counted) { add("rounds too short to count"); }
    add(out.grade === "clean" ? "clean rounds" : "good rounds");
    if (falseOnes.size) add("false phone flags", falseOnes.size);
    // taking back what the camera got wrong
    if (falseOnes.size && how === "done") {
      const hurt = out.grade !== "clean";
      flags.forEach((f, i) => { if (!falseOnes.has(f)) return; if (run.undosLeft <= 0) { add("false flags with no undo left"); return; } if (hurt || chance(0.4)) { if (run.undoFlag(i)) add("flags taken back"); else bug("a flag could not be taken back", ""); } });
      if (store.game.nectar + 1e-6 < nectar0) bug("taking back a flag lost Nectar", "");
    }
    const o2 = run.outcome!;
    if (how === "early") { add("ended early screens"); look(o2, focused); run.leave(); return focused; }
    const big = fullScreen(o2), play = steps(o2);
    add("screens after rounds", play.length); if (big) add(`full screen: ${big}`); if (o2.damage) add("strikes");
    add("cards on breaks", news(o2, store.game).length);
    if (run.phase === "after") run.startBreak();
    look(o2, focused);
    if (run.record.topic && !run.topicRated && chance(0.6)) { const e = all.find((x) => x.subject === run.record!.subject && x.day > day); const m = e?.memory.ready(dn) ?? 0; run.rateTopic(m < 0.35 ? 1 : m < 0.7 ? 2 : 3);
      const e2 = store.data.exams.find((x) => x.id === e?.app); if (e2?.topics?.length) { const t = e2.topics.find((y) => y.name === run.record!.topic); if (t && t.conf === 0) bug("how a topic felt went to another exam", `${run.record.topic} for ${e2.title}`); } }
    // the break, and starting again
    const rest = run.breakSecs / 60, late = chance(0.6) ? 0 : r() * 12;
    if (run.longBreak) add("long breaks");
    clock.now += Math.round((rest + late) * MIN);
    if (budget - focused < 8) run.leave();
    return focused;
  }

  /** Reading a result the way someone would: what was new, what went wrong. */
  function look(o: any, focused: number) {
    const g = store.game;
    const fresh = (k: string, t: string) => { news1.push(dn); note("new", t); };
    for (const b of o.blooms ?? []) { add("blooms"); if (b.golden) add("golden blooms"); }
    if (g.kindsFinished.size > was.kinds) { for (let i = was.kinds; i < g.kindsFinished.size; i++) news1.push(dn); if (g.kindsFinished.size >= 96 && was.kinds < 96) note("milestone", "Every one of the 96 kinds has been grown."); was.kinds = g.kindsFinished.size; }
    if (o.arrived) { pestSince = clock.now; }
    if (o.win) { const b = o.win.boss; pests.push({ kind: b.kind, region: b.region, days: daysBetween(dayKey(b.started), dayKey(clock.now)) + 1, rounds: b.rounds, rule: b.mechanics[0] ?? "none", examWeek: p.phase(day) === "exam" }); }
    if (o.wandered) add("pests that left");
    if (o.regionOpened !== null) { if (o.regionOpened < REGIONS.length) fresh("region", `Region ${o.regionOpened + 1}, ${REGIONS[o.regionOpened].name}`); else { add("wild lands"); once("wild", "The hand-made map is finished. From here on it's Wild lands, with plants and pests met before."); } }
    for (const t of o.opened ?? []) fresh("tab", `The ${t} tab opened`);
    if (o.planKept) add("plans kept");
    for (const x of o.exams) if (x.beaten) { add("storms beaten"); note("exam", `Goal reached for ${x.exam.title}, ${daysBetween(dayKey(clock.now), dayKeyOfDate(x.exam.date))} days early.`); }
    // choices
    if (o.blooms?.length && g.seeds.length && p.picks !== "shrubert") {
      const newOne = g.seeds.find((s) => !g.kindsFinished.has(s));
      const s = p.picks === "new" ? newOne : chance(0.5) ? g.seeds[Math.floor(r() * g.seeds.length)] : undefined;
      if (s && s !== g.growing?.species) { const e = store.choose("grow", { species: s }); if (e) bug("a seed on offer could not be picked", e); }
    }
    let h = store.game;
    if (h.choice?.ready && p.buys !== "never") { const pair = h.choice.pair, e = store.choose("pick", { pair, side: chance(0.5) ? "a" : "b" }); if (e) bug("an ability on offer could not be picked", e); else fresh("ability", `Ability choice ${pair + 1} of 6`); h = store.game; if (!h.picks.includes(null)) once("abilities done", "All six abilities are chosen."); }
    if (p.buys !== "never" && h.opened.has("shop")) {
      const keep = PAIRS.reduce((a, _, i) => a + (!h.picks[i] && !h.kept.includes(i) && T.abilityLevel[i] <= h.level + 5 ? T.abilityNectar[i] : 0), 0);
      const item = SHOP.filter((x) => !x.repeat && !h.owned.has(x.key)).sort((a, b) => a.price - b.price)[0];
      if (item && p.buys === "looks" && h.nectar - keep >= item.price) { const e = store.choose("buy", { item: item.key }); if (e) bug("the shop said no", e); else fresh("shop", `Bought ${item.name}`); if (SHOP.every((x) => x.repeat || store.game.owned.has(x.key))) once("shop empty", "Everything in the shop is bought. Only seeds are left to spend Nectar on."); }
      else if (!item && h.growing && !h.growing.seedGolden && h.nectar - keep >= 200) store.choose("buy", { item: "seed-golden" });
    }
    if (p.ascends && store.game.ascendReady && !store.game.pest) { const pair = [0, 1, 2, 3, 4, 5].find((i) => store.game.picks[i] && !store.game.kept.includes(i)); if (pair !== undefined && !store.choose("ascend", { pair })) { fresh("ascend", `Ascended for the ${store.game.ascensions}. time`); add("ascends"); } }
    if (store.game.nectar < -1e-6) bug("Nectar below zero", String(store.game.nectar));
    if (Number.isNaN(store.game.xp + store.game.nectar + (store.game.growing?.grown ?? 0))) bug("not a number", "");
  }

  // ---------- the days ----------
  for (dn = 0; dn < p.days; dn++, day = plus(day, 1)) {
    const mv = p.moves?.find((m) => m.on === day);
    if (mv) {
      const examDay = (x: any) => addDays(store.game.today, x.daysLeft); // the day the countdown points to
      clock.now = Math.max(clock.now, at(day, 1)); store.refreshNow();
      const before = store.game.exams.map((x) => [x.exam.title, examDay(x)] as const);
      process.env.TZ = mv.tz;
      clock.now = Math.max(clock.now, at(day, 12)); store.refreshNow();
      const after = new Map([...store.game.exams, ...store.game.jars].map((x) => [x.exam.title, examDay(x)] as const));
      note("move", `Moved to ${mv.tz}.`);
      for (const [t, k] of before) if (after.get(t) !== k) bug("an exam moved to another day after changing time zone", `${t}: ${k} became ${after.get(t)}`);
    }
    // an exam sat today: how did it go
    for (const e of all.filter((x) => x.day === day)) {
      const st = e.app ? [...store.game.exams, ...store.game.jars].find((x) => x.exam.id === e.app) : null;
      done.push({ title: e.title, day: e.day, kind: e.kind, inApp: !!e.app, goal: st?.exam.goalMin ?? estimateGoalMin(e.size, e.hard, e.topics), counted: st?.progress ?? 0, beaten: !!st?.beaten, studied: Math.round(e.mine), ready: Math.round(100 * e.memory.ready(dn)), topicsTouched: e.memory.touched(), topics: e.memory.topics.length, topicsListed: st?.exam.topics?.length ?? 0, lead: e.lead, window: e.wide ?? 0, shortAtAdd: e.short0 ?? 0, sameDay: !!e.same });
      if (e.app) note("exam", `${e.title}: ${Math.round((st?.progress ?? 0) / 6) / 10} of ${Math.round((st?.exam.goalMin ?? 0) / 60)} h counted${st?.beaten ? ", goal reached" : ""}. Really studied ${Math.round(e.mine / 6) / 10} h for it.`);
      if (e.app && st && chance(0.5)) store.updateExam(e.app, { how: "Okay", mark: 50 + Math.floor(r() * 45) });
    }
    const ph = p.phase(day), hrs = { term: p.term, break: p.brk, exam: p.exam }[ph][dow(day)];
    if (ph !== phase) {
      phase = ph;
      if (setUp && chance(p.tidy)) { const w = { term: p.term, break: p.brk, exam: p.exam }[ph]; store.setPlanWeek(w.map((m) => (m === store.data.settings.goalMin ? null : m))); add("weekly hours set by hand"); }
      const missing = subs().filter((s) => !store.data.settings.subjects.includes(s));
      if (missing.length) { store.setSettings({ subjects: [...store.data.settings.subjects, ...missing] }); note("subjects", `${missing.length} new subjects. The list now has ${store.data.settings.subjects.length}.`); }
    }
    const away = p.away.some((a) => day >= a.from && day <= a.to);
    // Monday: did last week end the streak
    if (dow(day) === 0 && dn > 7) {
      clock.now = Math.max(clock.now, at(day, 9)); store.refreshNow();
      const w = store.game.streak.weeks;
      if (was.weeks >= 2 && w === 0) { weeksBroken.push({ day, had: was.weeks, why: why(plus(day, -4)) }); note("streak", `A ${was.weeks} week streak ended (${why(plus(day, -4))}).`); }
      was.weeks = w;
      if (o.save && [1, 14, 35, 90, 180, 365, 540, 756].some((d) => dn >= d && dn < d + 7)) o.save(dn, JSON.stringify(store.data));
    }
    if (away || !hrs || (dn > 1 && !chance(p.shows * (ph === "break" ? 0.7 : 1)))) { if (hrs) add("days meant to study but didn't"); continue; }
    clock.now = Math.max(clock.now + 5 * MIN, at(day, p.startHour + (r() - 0.5)));
    if (chance(0.5)) await restart(); else { session = new Set(); store.refreshNow(); }
    if (!store.loaded || store.broken) { bug("the app would not open", String(store.broken)); break; }
    if (dn >= 1 && !setUp) { // after the first try-out they set their lengths
      setUp = true;
      store.setSettings({ roundMin: p.round, breakMin: p.brkMin, goalMin: p.goal, countUp: !!p.countUp });
    }
    const T0 = wall(); void store.game; void store.plan; const ms = wall() - T0; views++; slow += ms; slowest = Math.max(slowest, ms);
    fitWeek();
    addExams();
    markHoliday();
    lookAtHome();
    const g0 = store.game;
    if (g0.pestWaits) { quiet++; stuck++; stuckMax = Math.max(stuckMax, stuck); } else if (!g0.pestDue) stuck = 0;
    if (g0.pest) add("days with a pest");
    const listed = g0.today, plan0 = store.plan?.today.reduce((a, b) => a + b.rounds, 0) ?? 0;
    const could = Math.round(hrs * (0.75 + r() * 0.5));
    let left = could, k = 0;
    // study that the window leaves out
    const total0 = g0.totalMin;
    while (left >= 8 && k < 16) {
      const want = store.plan?.next && chance(follows) ? store.plan.next.subject : ownPick();
      const len = p.countUp ? Math.max(12, Math.min(180, p.round * (0.5 + r() * 1.3))) : store.data.settings.roundMin;
      const before = store.game.exams.map((x) => [x.exam, x.progress] as const);
      const f = await doRound(want, len, k++, left);
      for (const [e, had] of before) if (e.subject === want && store.data.rounds.at(-1)?.subject === want) { const x = store.game.exams.find((y) => y.exam.id === e.id); if (x && x.progress === had && x.daysLeft > examWindowDays(e.goalMin) && f >= 10) { const s = all.find((y) => y.app === e.id); if (s) s.early += f; add("minutes before an exam's window opened", f); once("early study", `Studied ${want} for ${e.title}, ${x.daysLeft} days away. Its head start is full, so more counts from ${examWindowDays(e.goalMin)} days before.`); break; } }
      left -= Math.max(5, f);
      if (run.phase === "idle") { clock.now += 8 * MIN; store.refreshNow(); lookAtHome(); }
    }
    if (run.phase !== "idle") run.leave();
    store.refreshNow();
    if (dayKey(clock.now) !== listed) { add("evenings that ran past 4 AM"); once("4am", "A study night ran past 4 AM, so it was split over two days."); }
    const g1 = store.game, rec = g1.days.get(listed);
    if (plan0) planDays.push({ planned: plan0 * store.data.settings.roundMin, could, did: rec?.min ?? 0, kept: !!g1.planDays.get(listed)?.kept, phase: ph });
    if ((rec?.min ?? 0) >= store.data.settings.goalMin) add("days the goal was met");
    add("study days");
    const sum = [...g1.days.values()].reduce((a, d) => a + d.min, 0);
    if (Math.abs(sum - g1.totalMin) > 0.01) bug("days don't add up to the total", `${sum} and ${g1.totalMin}`);
    if (g1.totalMin < total0) bug("study time went down", "");
  }
  dn = p.days;
  await restart();
  const g = store.game, text = JSON.stringify(store.data);
  // the longest stretch of study days with nothing new in the game
  const days = [...g.days.keys()].sort();
  let drought = 0, from = 0, droughtAt = 0;
  for (const n of [...new Set(news1), p.days]) { if (n - from > drought) { drought = n - from; droughtAt = from; } from = n; }
  const tools = g.items.filter((i) => i.slot === "tool");
  return {
    key: p.key, name: p.name, opt: { follows, seed: o.seed ?? "" }, notes, bugs: [...bugs].map(([k, b]) => ({ what: k, ...b })), count, firstOf,
    end: { hours: Math.round(g.totalMin / 60), days: days.length, rounds: store.data.rounds.length, level: g.level, maxLevel: g.maxLevel, region: g.region, ascensions: g.ascensions, plants: g.garden.length, kinds: g.kindsFinished.size, golden: g.garden.filter((x) => x.golden).length, looks: g.garden.filter((x) => x.trait).length,
      nectar: Math.round(g.nectar), nectarEarned: Math.round(g.nectar + g.nectarSpent + g.nectarShop), owned: g.owned.size, shop: SHOP.filter((x) => !x.repeat).length, gifts: g.gifts.length, bestWeeks: g.streak.bestWeeks, weeks: g.streak.weeks, tool: Math.round(Math.max(...tools.map(itemPower)) * 10) / 10, subjects: store.data.settings.subjects.length, subjectsStudied: Object.keys(g.subjects).length, saveKB: Math.round(text.length / 1024), seen: Object.keys(store.data.seen).length, jars: g.jars.length, openKinds: unlockedSpecies(g).length, picks: g.picks.filter(Boolean).length + g.kept.length, opened: [...g.opened] },
    exams: done, planDays, pests, weeksBroken, wrongRounds: wrong, misfiledMin: Math.round(misfiled), quietDays: quiet, quietLongest: stuckMax, drought, droughtAt, lastNew: Math.max(0, ...news1), viewMs: Math.round(slow / Math.max(1, views) * 10) / 10, viewWorst: Math.round(slowest), yearHidden: days.filter((d) => daysBetween(d, g.today) > 371).reduce((a, d) => a + (g.days.get(d)?.min ?? 0), 0),
    early: Math.round(count["minutes before an exam's window opened"] ?? 0),
    save: text,
  };
}
