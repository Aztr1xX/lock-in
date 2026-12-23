// Twenty-four made-up students for a two year run through the real app (see play.ts).
// Their lives (terms, holidays, tests, illness, moves) are written here by hand; everything the app does
// to them comes from the app's own code.

export type Size = "small" | "medium" | "large" | "huge";
export type Hard = "easy" | "okay" | "hard";
export type Phase = "term" | "break" | "exam";

export interface Sitting { subject: string; title: string; day: string; size: Size; hard: Hard; kind: "test" | "exam"; lead: number; topics: number }
export interface Person {
  key: string; name: string; age: number; where: string; tz: string; about: string;
  start: string; // the day they install it
  days: number;
  subjectsAt: (day: string) => string[]; // what they study then
  /** Minutes a day they really have, Monday first. */
  term: number[]; brk: number[]; exam: number[];
  phase: (day: string) => Phase;
  startHour: number; // when they sit down
  round: number; brkMin: number; countUp?: boolean; goal: number;
  camera: boolean; blocking: boolean;
  /** Things that go wrong, per focused hour. */
  sites: number; phone: number; apps: number; falsePhone: number;
  quits: number; // chance a round is ended early
  shows: number; // chance they study on a day they meant to
  crash: number; // chance a round is cut off by a crash, a power cut or a flat battery
  // how they use the app
  adds: number; // share of their exams they put in the app
  lists: number; // share of exams they list topics for
  follows: number; // how often they do what the plan says
  switches: number; // how often they remember to set the subject when the plan doesn't
  tidy: number; // chance they set their weekly hours when a new phase begins
  crams: number; // 0: spreads study by itself, 1: only the nearest exam matters
  picks: "own" | "shrubert" | "new"; // seeds
  buys: "looks" | "saves" | "never";
  ascends?: boolean;
  exams: (from: string, to: string) => Sitting[];
  away: { from: string; to: string; why: string }[];
  moves?: { on: string; tz: string }[];
}

// ---------- dates ----------
export const key = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
export const plus = (k: string, n: number) => { const [y, m, d] = k.split("-").map(Number); return key(new Date(Date.UTC(y, m - 1, d + n))); };
export const dow = (k: string) => { const [y, m, d] = k.split("-").map(Number); return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; };
const md = (k: string) => k.slice(5);
const within = (k: string, [a, b]: [string, string]) => (a <= b ? md(k) >= a && md(k) <= b : md(k) >= a || md(k) <= b);
/** Term unless it's in one of these yearly stretches. */
const year = (holidays: [string, string][], exams: [string, string][] = []) => (k: string): Phase => exams.some((r) => within(k, r)) ? "exam" : holidays.some((r) => within(k, r)) ? "break" : "term";
const same = (...s: string[]) => () => s;
const eachYear = (from: string, to: string, f: (y: number) => Sitting[]) => {
  const out: Sitting[] = [];
  for (let y = +from.slice(0, 4); y <= +to.slice(0, 4); y++) out.push(...f(y));
  return out.filter((e) => e.day > plus(from, 3) && e.day <= to).sort((a, b) => (a.day < b.day ? -1 : 1));
};
/** Finals: papers a few days apart from a date. `perDay` puts two on one day. */
const finals = (y: number, at: string, subs: [string, Size, Hard, number?][], o: { gap?: number; lead?: number; topics?: number; label?: string; perDay?: number } = {}): Sitting[] =>
  subs.flatMap(([s, size, hard, papers = 1], i) => Array.from({ length: papers }, (_, p) => ({
    subject: s, title: `${s}${papers > 1 ? ` paper ${p + 1}` : o.label ?? " final"}`, size, hard, kind: "exam" as const, lead: o.lead ?? 28, topics: o.topics ?? 0,
    day: plus(`${y}-${at}`, Math.floor((i + p * subs.length) / (o.perDay ?? 1)) * (o.gap ?? 2)),
  })));
/** A test every so many days in term, going round the subjects. */
const tests = (from: string, to: string, every: number, subs: (k: string) => string[], phase: (k: string) => Phase, o: { size?: Size; hard?: Hard; lead?: number; weekday?: number; topics?: number } = {}): Sitting[] => {
  const out: Sitting[] = [];
  for (let k = plus(from, 12), i = 0; k <= to; k = plus(k, every)) {
    let d = k;
    while (dow(d) !== (o.weekday ?? 3)) d = plus(d, 1);
    if (phase(d) !== "term" || d > to) continue;
    const s = subs(d); const subject = s[i++ % s.length];
    out.push({ subject, title: `${subject} test`, day: d, size: o.size ?? "small", hard: o.hard ?? "okay", kind: "test", lead: o.lead ?? 7, topics: o.topics ?? 0 });
  }
  return out;
};
const base = { days: 760, brkMin: 5, sites: 0.3, phone: 0.3, apps: 0.05, falsePhone: 0.05, quits: 0.03, shows: 0.85, crash: 0.003, adds: 1, lists: 0.3, follows: 0.6, switches: 0.8, tidy: 0.3, crams: 0.5, picks: "own" as const, buys: "looks" as const, away: [] };
const SA = year([["03-29", "04-07"], ["06-28", "07-20"], ["10-02", "10-12"], ["12-10", "01-12"]], [["06-01", "06-27"], ["10-28", "12-01"]]);
const UK = year([["10-24", "10-31"], ["12-19", "01-04"], ["02-14", "02-21"], ["04-02", "04-18"], ["07-22", "09-02"]], [["05-08", "06-22"]]);
const US = year([["11-25", "11-29"], ["12-20", "01-04"], ["03-14", "03-21"], ["06-10", "08-20"]], [["12-08", "12-19"], ["05-20", "06-09"]]);
const uniOf = (...sems: string[][]) => (k: string) => sems[Math.min(sems.length - 1, (+k.slice(0, 4) - 2026) * 2 + (+k.slice(5, 7) >= 7 ? 1 : 0))] ?? sems[0];

export const PEOPLE: Person[] = [
  { ...base, key: "thandi", name: "Thandi", age: 16, where: "Pretoria, South Africa", tz: "Africa/Johannesburg", about: "Grade 10 to 12, seven subjects. Organised, does what the plan says, camera and blocking on.",
    start: "2027-01-18", subjectsAt: same("Maths", "Physical Sciences", "Life Sciences", "English", "Afrikaans", "Geography", "Life Orientation"), phase: SA,
    term: [90, 90, 90, 90, 30, 60, 90], brk: [0, 30, 0, 30, 0, 0, 0], exam: [180, 180, 180, 180, 150, 240, 240], startHour: 16, round: 25, goal: 90, camera: true, blocking: true,
    follows: 0.9, switches: 0.95, tidy: 0.8, crams: 0.2, lists: 0.7, shows: 0.92, picks: "new",
    exams: (a, b) => [...tests(a, b, 11, same("Maths", "Physical Sciences", "Life Sciences", "Geography", "English", "Afrikaans"), SA, { lead: 10, topics: 3 }), ...eachYear(a, b, (y) => [...finals(y, "06-05", [["English", "medium", "okay"], ["Maths", "large", "hard", 2], ["Physical Sciences", "large", "hard", 2], ["Life Sciences", "large", "okay"], ["Geography", "medium", "okay"], ["Afrikaans", "medium", "okay"]], { lead: 25, topics: 8 }), ...finals(y, "11-02", [["English", "large", "okay"], ["Maths", "huge", "hard", 2], ["Physical Sciences", "huge", "hard", 2], ["Life Sciences", "large", "okay", 2], ["Geography", "large", "okay"], ["Afrikaans", "medium", "okay"]], { lead: 40, gap: 3, topics: 12 })])],
    away: [{ from: "2027-08-09", to: "2027-08-15", why: "flu" }] },
  { ...base, key: "liam", name: "Liam", age: 14, where: "Leeds, England", tz: "Europe/London", about: "Has ADHD. Ten to fifteen minute rounds, lots of wandering off, forgets to change the subject, loves the garden.",
    start: "2026-09-07", subjectsAt: same("Maths", "English", "Science", "History", "French", "Computing"), phase: UK,
    term: [45, 30, 45, 30, 0, 0, 45], brk: [0, 0, 20, 0, 0, 0, 0], exam: [60, 60, 60, 60, 30, 45, 60], startHour: 17, round: 15, brkMin: 5, goal: 45, camera: true, blocking: true,
    sites: 2.2, phone: 1.8, apps: 0.6, falsePhone: 0.2, quits: 0.2, shows: 0.65, adds: 0.5, lists: 0.1, follows: 0.5, switches: 0.3, tidy: 0, crams: 0.8, picks: "own",
    exams: (a, b) => [...tests(a, b, 16, same("Maths", "Science", "French", "History"), UK, { lead: 3 }), ...eachYear(a, b, (y) => finals(y, "06-07", [["Maths", "medium", "hard"], ["English", "medium", "okay"], ["Science", "medium", "okay"], ["History", "small", "okay"]], { lead: 9 }))] },
  { ...base, key: "priya", name: "Priya", age: 17, where: "Pune, India", tz: "Asia/Kolkata", about: "Preparing for engineering entrance exams. Six to nine hours a day in 90 minute rounds, a mock test every week.",
    start: "2026-08-03", subjectsAt: same("Physics", "Chemistry", "Maths"), phase: year([["10-28", "11-05"]], [["01-10", "02-05"], ["04-01", "05-25"]]),
    term: [300, 300, 300, 300, 300, 480, 420], brk: [240, 240, 240, 240, 240, 240, 240], exam: [540, 540, 540, 540, 540, 540, 420], startHour: 7, round: 90, brkMin: 15, goal: 360, camera: false, blocking: true,
    sites: 0.08, phone: 0.1, quits: 0.01, shows: 0.97, follows: 0.35, switches: 1, tidy: 0.6, crams: 0.1, lists: 0.5, picks: "shrubert", buys: "saves",
    exams: (a, b) => [...tests(a, b, 7, same("Physics", "Chemistry", "Maths"), year([["10-28", "11-05"]]), { size: "medium", hard: "hard", lead: 7, weekday: 6, topics: 5 }), ...eachYear(a, b, (y) => [...finals(y, "01-24", [["Physics", "huge", "hard"], ["Chemistry", "huge", "hard"], ["Maths", "huge", "hard"]], { gap: 0, lead: 90, topics: 25, label: " main" }), ...finals(y, "05-20", [["Physics", "huge", "hard"], ["Chemistry", "huge", "hard"], ["Maths", "huge", "hard"]], { gap: 0, lead: 60, topics: 25, label: " advanced" })])] },
  { ...base, key: "mateo", name: "Mateo", age: 19, where: "São Paulo, Brazil", tz: "America/Sao_Paulo", about: "First year engineering. Barely studies until a week before, then all night. Likes the pests. No camera.",
    start: "2027-02-22", subjectsAt: uniOf([], [], ["Calculus 1", "Physics 1", "Programming", "Drawing"], ["Calculus 2", "Physics 2", "Algorithms", "Statics"], ["Calculus 3", "Circuits", "Databases", "Statistics"], ["Signals", "Thermodynamics", "Networks", "Economics"]), phase: year([["07-05", "08-01"], ["12-15", "02-20"]], [["04-19", "04-30"], ["06-20", "07-04"], ["09-27", "10-08"], ["11-29", "12-14"]]),
    term: [0, 30, 0, 30, 0, 0, 60], brk: [0, 0, 0, 0, 0, 0, 0], exam: [240, 240, 240, 240, 180, 300, 360], startHour: 21, round: 50, brkMin: 10, goal: 120, camera: false, blocking: true,
    sites: 1, apps: 0.4, quits: 0.08, shows: 0.6, adds: 0.8, lists: 0, follows: 0.5, switches: 0.6, tidy: 0, crams: 1, picks: "shrubert",
    exams: (a, b) => eachYear(a, b, (y) => ["04-22", "06-24", "09-30", "12-03"].flatMap((at, i) => { const k = `${y}-${at}`; const s = PEOPLE_BY.mateo.subjectsAt(k); return finals(y, at, s.map((x) => [x, "large", i % 2 ? "hard" : "okay"] as [string, Size, Hard]), { gap: 2, lead: 8, label: i % 2 ? " final" : " midterm" }); })) },
  { ...base, key: "hannah", name: "Hannah", age: 22, where: "Berlin, Germany", tz: "Europe/Berlin", about: "Medical student. Five hours a day, long topic lists, takes notes on an iPad that the camera sometimes takes for a phone.",
    start: "2026-10-12", subjectsAt: uniOf([], ["Anatomy", "Physiology", "Biochemistry", "Terminology"], ["Anatomy", "Physiology", "Biochemistry", "Psychology"], ["Pathology", "Pharmacology", "Microbiology", "Immunology"], ["Pathology", "Pharmacology", "Radiology", "Surgery"], ["Internal medicine", "Neurology", "Paediatrics", "Surgery"]), phase: year([["12-22", "01-05"], ["03-20", "04-10"], ["08-10", "09-25"]], [["01-20", "02-20"], ["07-01", "08-05"]]),
    term: [240, 240, 240, 240, 180, 240, 120], brk: [0, 60, 0, 60, 0, 0, 0], exam: [420, 420, 420, 420, 360, 420, 300], startHour: 9, round: 50, brkMin: 10, goal: 240, camera: true, blocking: true,
    sites: 0.15, phone: 0.1, falsePhone: 0.9, quits: 0.02, shows: 0.93, follows: 0.75, switches: 0.95, tidy: 0.5, crams: 0.2, lists: 1, picks: "own",
    exams: (a, b) => eachYear(a, b, (y) => ["02-03", "07-14"].flatMap((at) => finals(y, at, PEOPLE_BY.hannah.subjectsAt(`${y}-${at}`).map((x, i) => [x, i < 2 ? "huge" : "large", "hard"] as [string, Size, Hard]), { gap: 5, lead: 56, topics: 30 }))) },
  { ...base, key: "omar", name: "Omar", age: 20, where: "Cairo, Egypt", tz: "Africa/Cairo", about: "Computer science. Night owl whose study runs past 4 AM, and shifts to nights only in Ramadan. Learns a lot from YouTube.",
    start: "2026-09-20", subjectsAt: uniOf([], ["Discrete Maths", "Java", "Physics", "English"], ["Data Structures", "Linear Algebra", "Digital Logic", "Statistics"], ["Operating Systems", "Algorithms", "Databases", "Networks"], ["Compilers", "AI", "Software Engineering", "Security"], ["Graduation Project", "Cloud", "Graphics", "Ethics"]), phase: year([["01-28", "02-12"], ["06-25", "09-15"]], [["01-02", "01-27"], ["05-25", "06-24"]]),
    term: [120, 120, 60, 120, 0, 120, 120], brk: [0, 60, 0, 0, 0, 60, 0], exam: [300, 300, 300, 300, 180, 300, 300], startHour: 25, round: 45, brkMin: 10, goal: 120, camera: false, blocking: true,
    sites: 0.9, apps: 0.2, shows: 0.75, follows: 0.5, switches: 0.7, crams: 0.7, lists: 0.2, picks: "own",
    exams: (a, b) => eachYear(a, b, (y) => ["01-08", "05-30"].flatMap((at) => finals(y, at, PEOPLE_BY.omar.subjectsAt(`${y}-${at}`).map((x) => [x, "large", "okay"] as [string, Size, Hard]), { gap: 4, lead: 14 }))) },
  { ...base, key: "grace", name: "Grace", age: 34, where: "Toronto, Canada", tz: "America/Toronto", about: "Nurse on shifts doing a part-time master's, two young kids. Studies when they sleep, often interrupted.",
    start: "2026-09-08", subjectsAt: uniOf([], ["Research Methods"], ["Health Policy"], ["Statistics"], ["Leadership"], ["Capstone"]), phase: year([["12-12", "01-08"], ["04-25", "09-03"]]),
    term: [50, 0, 50, 0, 0, 90, 0], brk: [0, 0, 0, 0, 0, 0, 0], exam: [50, 50, 50, 50, 0, 90, 90], startHour: 20, round: 25, goal: 60, camera: false, blocking: false,
    quits: 0.22, shows: 0.6, adds: 0.7, lists: 0, follows: 0.8, switches: 0.9, tidy: 0.2, crams: 0.6, picks: "shrubert", buys: "saves",
    exams: (a, b) => eachYear(a, b, (y) => [["02-24", "medium"], ["04-15", "large"], ["10-22", "medium"], ["12-08", "large"]].map(([at, size]) => ({ subject: PEOPLE_BY.grace.subjectsAt(`${y}-${at}`)[0], title: `${PEOPLE_BY.grace.subjectsAt(`${y}-${at}`)[0]} paper due`, day: `${y}-${at}`, size: size as Size, hard: "okay" as const, kind: "exam" as const, lead: 21, topics: 0 }))),
    away: [{ from: "2027-03-01", to: "2027-03-12", why: "kids ill" }] },
  { ...base, key: "kenji", name: "Kenji", age: 26, where: "Kyoto, Japan", tz: "Asia/Tokyo", about: "PhD student writing a thesis. Counts up for one to three hours, no exams at all, wants a quiet screen.",
    start: "2026-09-01", subjectsAt: same("Thesis", "Papers", "Teaching"), phase: year([["12-28", "01-04"], ["08-10", "08-17"]]),
    term: [210, 210, 210, 210, 180, 60, 0], brk: [0, 0, 0, 0, 0, 0, 0], exam: [240, 240, 240, 240, 240, 240, 0], startHour: 9, round: 90, countUp: true, brkMin: 15, goal: 180, camera: false, blocking: true,
    sites: 0.25, shows: 0.88, adds: 0, follows: 0, switches: 0.6, crams: 0, picks: "shrubert", buys: "never", exams: () => [] },
  { ...base, key: "sofia", name: "Sofía", age: 13, where: "Valencia, Spain", tz: "Europe/Madrid", about: "Homework after school, one or two rounds. In it for the garden, decorates everything. Doesn't put tests in for the first months.",
    start: "2026-10-05", subjectsAt: same("Maths", "Lengua", "English", "Science", "Social Studies"), phase: year([["12-22", "01-07"], ["03-22", "03-30"], ["06-22", "09-10"]]),
    term: [40, 40, 40, 40, 0, 0, 30], brk: [0, 0, 0, 0, 0, 0, 0], exam: [60, 60, 60, 60, 0, 0, 60], startHour: 17, round: 20, goal: 45, camera: true, blocking: false,
    phone: 0.7, shows: 0.75, adds: 0.4, lists: 0, follows: 0.6, switches: 0.5, picks: "new", buys: "looks",
    exams: (a, b) => tests(a, b, 12, same("Maths", "Science", "Lengua", "Social Studies", "English"), year([["12-22", "01-07"], ["03-22", "03-30"], ["06-22", "09-10"]]), { lead: 5 }) },
  { ...base, key: "noah", name: "Noah", age: 17, where: "Sydney, Australia", tz: "Australia/Sydney", about: "Final school years. Anxious perfectionist: wants every round Clean and every plan kept, and takes flags to heart.",
    start: "2026-10-12", subjectsAt: same("English", "Maths", "Chemistry", "Biology", "Economics", "Ancient History"), phase: year([["12-18", "01-28"], ["04-10", "04-26"], ["07-04", "07-19"], ["09-26", "10-10"]], [["08-01", "08-25"], ["10-12", "11-06"]]),
    term: [150, 150, 150, 150, 90, 180, 180], brk: [120, 120, 120, 120, 60, 0, 60], exam: [300, 300, 300, 300, 240, 300, 300], startHour: 16, round: 25, goal: 150, camera: true, blocking: true,
    sites: 0.1, phone: 0.12, falsePhone: 0.35, quits: 0.01, shows: 0.97, follows: 0.98, switches: 1, tidy: 1, crams: 0.1, lists: 0.9, picks: "own",
    exams: (a, b) => [...tests(a, b, 9, same("Maths", "Chemistry", "Biology", "Economics", "Ancient History", "English"), year([["12-18", "01-28"], ["04-10", "04-26"], ["07-04", "07-19"], ["09-26", "11-06"]]), { size: "medium", lead: 14, topics: 4 }), ...eachYear(a, b, (y) => [...finals(y, "08-03", [["English", "large", "hard", 2], ["Maths", "large", "hard"], ["Chemistry", "large", "hard"], ["Biology", "large", "okay"], ["Economics", "large", "okay"], ["Ancient History", "large", "okay"]], { lead: 42, topics: 9 }), ...finals(y, "10-15", [["English", "huge", "hard", 2], ["Maths", "huge", "hard"], ["Chemistry", "huge", "hard"], ["Biology", "huge", "okay"], ["Economics", "large", "okay"], ["Ancient History", "large", "okay"]], { lead: 42, gap: 3, topics: 14 })])] },
  { ...base, key: "chloe", name: "Chloe", age: 21, where: "Los Angeles, USA", tz: "America/Los_Angeles", about: "Dance and psychology. Weekends only, on and off all year, big gaps.",
    start: "2026-09-12", subjectsAt: uniOf([], ["Psych 101", "Kinesiology"], ["Statistics", "Dance History"], ["Abnormal Psych", "Nutrition"], ["Research Methods", "Choreography"], ["Neuroscience", "Seminar"]), phase: US,
    term: [0, 0, 0, 0, 0, 120, 120], brk: [0, 0, 0, 0, 0, 0, 0], exam: [60, 60, 60, 60, 0, 180, 180], startHour: 13, round: 30, goal: 120, camera: true, blocking: true,
    sites: 0.7, phone: 1, shows: 0.55, adds: 0.6, lists: 0, follows: 0.5, switches: 0.6, crams: 0.8, picks: "own",
    exams: (a, b) => eachYear(a, b, (y) => ["03-05", "05-28", "10-20", "12-12"].flatMap((at) => finals(y, at, PEOPLE_BY.chloe.subjectsAt(`${y}-${at}`).map((x) => [x, "medium", "okay"] as [string, Size, Hard]), { gap: 1, lead: 10 }))) },
  { ...base, key: "derek", name: "Derek", age: 58, where: "Cardiff, Wales", tz: "Europe/London", about: "Learning Spanish and piano theory for fun, one round every evening. No exams. Cares most about the streak. Reading glasses.",
    start: "2026-09-01", subjectsAt: same("Spanish", "Piano theory"), phase: year([]),
    term: [30, 30, 30, 30, 30, 30, 30], brk: [30, 30, 30, 30, 30, 30, 30], exam: [30, 30, 30, 30, 30, 30, 30], startHour: 19, round: 30, goal: 30, camera: false, blocking: false,
    quits: 0.01, shows: 0.94, adds: 0, follows: 0, switches: 0.9, crams: 0, picks: "own", buys: "looks", exams: () => [],
    away: [{ from: "2027-06-12", to: "2027-06-26", why: "two weeks in Spain" }, { from: "2028-02-01", to: "2028-02-13", why: "hospital" }] },
  { ...base, key: "aisha", name: "Aisha", age: 24, where: "Lagos, Nigeria", tz: "Africa/Lagos", about: "Law graduate studying for the bar. Power cuts end rounds, and the laptop is old.",
    start: "2026-11-02", subjectsAt: same("Civil Litigation", "Criminal Litigation", "Property Law", "Corporate Law", "Ethics"), phase: year([["12-20", "01-04"], ["09-01", "09-30"]], [["03-20", "04-28"], ["07-15", "08-25"]]),
    term: [150, 150, 150, 150, 120, 180, 60], brk: [0, 0, 0, 0, 0, 0, 0], exam: [360, 360, 360, 360, 300, 360, 180], startHour: 18, round: 45, brkMin: 10, goal: 150, camera: false, blocking: true,
    sites: 0.4, crash: 0.09, shows: 0.8, follows: 0.7, switches: 0.9, lists: 0.6, crams: 0.4, picks: "shrubert",
    exams: (a, b) => eachYear(a, b, (y) => ["04-20", "08-17"].flatMap((at) => finals(y, at, [["Civil Litigation", "huge", "hard"], ["Criminal Litigation", "huge", "hard"], ["Property Law", "huge", "hard"], ["Corporate Law", "large", "hard"], ["Ethics", "medium", "easy"]], { gap: 1, lead: 70, topics: 15, label: " bar final" }))) },
  { ...base, key: "ben", name: "Ben", age: 16, where: "Chicago, USA", tz: "America/Chicago", about: "Plays football. A quiz in some class twice a week all term, little time in season.",
    start: "2026-08-24", subjectsAt: same("Algebra 2", "Biology", "US History", "English", "Spanish"), phase: US,
    term: [50, 50, 50, 50, 0, 0, 75], brk: [0, 0, 0, 0, 0, 0, 0], exam: [100, 100, 100, 100, 50, 100, 150], startHour: 20, round: 25, goal: 60, camera: false, blocking: true,
    sites: 0.9, apps: 0.5, shows: 0.75, adds: 0.95, lists: 0, follows: 0.7, switches: 0.6, crams: 0.8, picks: "own",
    exams: (a, b) => [...tests(a, b, 7, same("Algebra 2", "Biology", "US History"), US, { lead: 4, weekday: 1 }), ...tests(a, b, 7, same("Spanish", "English"), US, { lead: 4, weekday: 4 }), ...eachYear(a, b, (y) => [...finals(y, "12-14", [["Algebra 2", "medium", "hard"], ["Biology", "medium", "okay"], ["US History", "medium", "okay"], ["Spanish", "small", "okay"]], { gap: 1, lead: 14 }), ...finals(y, "06-01", [["Algebra 2", "large", "hard"], ["Biology", "large", "okay"], ["US History", "medium", "okay"], ["Spanish", "medium", "okay"]], { gap: 1, lead: 14 })])] },
  { ...base, key: "yuna", name: "Yuna", age: 17, where: "Seoul, South Korea", tz: "Asia/Seoul", about: "Ten subjects, six hours a day, four big school exam weeks a year with two or three papers on the same day.",
    start: "2027-03-02", subjectsAt: same("Korean", "Maths", "English", "Korean History", "Physics", "Chemistry", "Biology", "Ethics", "Chinese", "Informatics"), phase: year([["01-05", "03-01"], ["07-20", "08-15"]], [["04-10", "04-30"], ["06-20", "07-10"], ["09-20", "10-08"], ["11-28", "12-18"]]),
    term: [240, 240, 240, 240, 240, 360, 300], brk: [300, 300, 300, 300, 300, 300, 0], exam: [330, 330, 330, 330, 330, 480, 480], startHour: 19, round: 50, brkMin: 10, goal: 240, camera: false, blocking: true,
    sites: 0.2, shows: 0.95, follows: 0.7, switches: 0.9, tidy: 0.5, crams: 0.4, lists: 0.4, picks: "shrubert",
    exams: (a, b) => eachYear(a, b, (y) => ["04-26", "07-05", "10-04", "12-13"].flatMap((at) => finals(y, at, [["Korean", "large", "okay"], ["Maths", "large", "hard"], ["English", "medium", "okay"], ["Korean History", "medium", "okay"], ["Physics", "large", "hard"], ["Chemistry", "medium", "okay"], ["Biology", "medium", "okay"], ["Ethics", "small", "easy"], ["Chinese", "small", "okay"], ["Informatics", "small", "easy"]], { perDay: 3, gap: 1, lead: 30, topics: 6 }))) },
  { ...base, key: "lucas", name: "Lucas", age: 20, where: "Lyon, France, then New York for a year", tz: "Europe/Paris", about: "Business student who goes on exchange to New York with exams already in the app.",
    start: "2026-09-14", subjectsAt: uniOf([], ["Marketing", "Accounting", "Microeconomics"], ["Finance", "Business Law", "Macroeconomics"], ["Strategy", "Statistics", "Negotiation"], ["Operations", "Branding", "Econometrics"], ["Internship report", "Ethics", "Tax"]), phase: year([["12-20", "01-04"], ["06-20", "08-25"]], [["12-06", "12-19"], ["05-20", "06-10"]]),
    term: [90, 90, 90, 90, 0, 60, 120], brk: [0, 0, 0, 0, 0, 0, 0], exam: [240, 240, 240, 240, 180, 240, 240], startHour: 18, round: 25, goal: 90, camera: true, blocking: true,
    follows: 0.7, crams: 0.5, lists: 0.3, picks: "new",
    exams: (a, b) => eachYear(a, b, (y) => ["03-10", "05-27", "10-15", "12-10"].flatMap((at) => finals(y, at, PEOPLE_BY.lucas.subjectsAt(`${y}-${at}`).map((x) => [x, "large", "okay"] as [string, Size, Hard]), { gap: 2, lead: 21 }))),
    moves: [{ on: "2027-10-02", tz: "America/New_York" }, { on: "2028-06-20", tz: "Europe/Paris" }] },
  { ...base, key: "zoe", name: "Zoe", age: 15, where: "Christchurch, New Zealand", tz: "Pacific/Auckland", about: "Dyslexic. Reads slowly, skips long text, likes pictures. Two or three short rounds, tests twice a month.",
    start: "2027-02-02", subjectsAt: same("Maths", "English", "Science", "Art", "Te Reo"), phase: year([["04-10", "04-26"], ["07-03", "07-19"], ["09-25", "10-11"], ["12-15", "01-31"]], [["11-01", "11-30"]]),
    term: [50, 50, 25, 50, 0, 0, 50], brk: [0, 0, 0, 0, 0, 0, 0], exam: [90, 90, 90, 90, 0, 60, 90], startHour: 16, round: 20, goal: 60, camera: true, blocking: true,
    phone: 0.6, sites: 0.6, quits: 0.08, shows: 0.8, adds: 0.6, lists: 0, follows: 0.8, switches: 0.4, picks: "own",
    exams: (a, b) => [...tests(a, b, 14, same("Maths", "Science", "English", "Te Reo"), year([["04-10", "04-26"], ["07-03", "07-19"], ["09-25", "10-11"], ["11-01", "01-31"]]), { lead: 6, hard: "hard" }), ...eachYear(a, b, (y) => finals(y, "11-08", [["English", "large", "hard"], ["Maths", "large", "hard"], ["Science", "large", "okay"]], { gap: 5, lead: 20 }))] },
  { ...base, key: "raj", name: "Raj", age: 28, where: "Bengaluru, India", tz: "Asia/Kolkata", about: "Works full time, studying for finance charter exams. One exam at a time, starts eight months early.",
    start: "2026-10-01", subjectsAt: same("CFA"), phase: year([]),
    term: [50, 50, 50, 50, 0, 200, 200], brk: [0, 0, 0, 0, 0, 0, 0], exam: [100, 100, 100, 100, 100, 300, 300], startHour: 21, round: 50, brkMin: 10, goal: 60, camera: false, blocking: true,
    sites: 0.3, shows: 0.82, follows: 0.9, switches: 1, tidy: 0.6, crams: 0.1, lists: 1, picks: "shrubert", buys: "saves",
    exams: (a, b) => eachYear(a, b, (y) => [{ subject: "CFA", title: `CFA level ${y - 2026}`, day: `${y}-05-24`, size: "huge" as const, hard: "hard" as const, kind: "exam" as const, lead: 235, topics: 10 }]) },
  { ...base, key: "ella", name: "Ella", age: 19, where: "Edinburgh, Scotland", tz: "Europe/London", about: "History student with essays rather than exams. A bad stretch in the second winter: nothing for seven weeks, then comes back.",
    start: "2026-09-14", subjectsAt: uniOf([], ["Medieval", "Scottish History", "Politics"], ["Medieval", "Renaissance", "Politics"], ["Empire", "Cold War"], ["Empire", "Historiography"], ["Dissertation", "Archives"]), phase: year([["12-18", "01-10"], ["04-05", "04-20"], ["05-28", "09-08"]], [["05-01", "05-22"]]),
    term: [75, 75, 0, 75, 0, 50, 100], brk: [0, 0, 0, 0, 0, 0, 0], exam: [150, 150, 150, 150, 50, 150, 150], startHour: 14, round: 25, goal: 90, camera: false, blocking: true,
    sites: 0.8, shows: 0.7, adds: 0.6, lists: 0, follows: 0.5, switches: 0.6, crams: 0.7, picks: "own",
    exams: (a, b) => eachYear(a, b, (y) => ["02-26", "04-28", "10-22", "12-04"].flatMap((at) => finals(y, at, PEOPLE_BY.ella.subjectsAt(`${y}-${at}`).map((x) => [x, "medium", "okay"] as [string, Size, Hard]), { gap: 4, lead: 12, label: " essay" }))),
    away: [{ from: "2028-01-12", to: "2028-03-01", why: "a bad stretch" }] },
  { ...base, key: "marcus", name: "Marcus", age: 23, where: "Atlanta, USA", tz: "America/New_York", about: "Coding bootcamp, then job hunting. Learns from YouTube, so blocking gets in the way and goes off in week one.",
    start: "2026-09-08", subjectsAt: (k) => (k < "2027-03-01" ? ["JavaScript", "React", "Databases"] : k < "2027-09-01" ? ["Interview prep", "Portfolio"] : ["AWS", "System Design"]), phase: year([["12-23", "01-02"]]),
    term: [240, 240, 240, 240, 180, 60, 0], brk: [0, 0, 0, 0, 0, 0, 0], exam: [240, 240, 240, 240, 240, 60, 0], startHour: 10, round: 50, brkMin: 10, goal: 240, camera: false, blocking: false,
    shows: 0.85, adds: 0.5, lists: 0, follows: 0.4, switches: 0.6, picks: "shrubert",
    exams: () => [{ subject: "AWS", title: "AWS certificate", day: "2027-11-20", size: "large", hard: "okay", kind: "exam", lead: 45, topics: 0 }], away: [{ from: "2027-07-01", to: "2027-07-20", why: "new job, no study" }] },
  { ...base, key: "ines", name: "Inês", age: 11, where: "Porto, Portugal", tz: "Europe/Lisbon", about: "Homeschooled, shares the family PC with a brother who uses the same garden. Ten minute rounds in the morning.",
    start: "2026-09-14", subjectsAt: same("Maths", "Português", "Nature", "English", "Music"), phase: year([["12-18", "01-03"], ["04-01", "04-12"], ["06-20", "09-08"]]),
    term: [50, 50, 50, 50, 40, 0, 0], brk: [0, 0, 0, 0, 0, 0, 0], exam: [50, 50, 50, 50, 50, 0, 0], startHour: 9, round: 10, goal: 45, camera: false, blocking: false,
    quits: 0.15, shows: 0.8, adds: 0, follows: 0, switches: 0.6, picks: "own", buys: "looks", exams: () => [] },
  { ...base, key: "tom", name: "Tom", age: 31, where: "Dublin, Ireland", tz: "Europe/Dublin", about: "Accountant doing professional exams. Wants a timer and a plan, finds games silly, never opens the garden.",
    start: "2026-09-07", subjectsAt: uniOf([], ["Audit"], ["Tax"], ["Financial Management"], ["Performance Management"], ["Strategic Reporting"]), phase: year([["12-15", "01-02"], ["07-01", "07-31"]], [["02-10", "03-07"], ["05-15", "06-07"], ["08-15", "09-07"], ["11-15", "12-07"]]),
    term: [60, 60, 60, 60, 0, 120, 0], brk: [0, 0, 0, 0, 0, 0, 0], exam: [120, 120, 120, 120, 60, 240, 180], startHour: 19, round: 30, goal: 60, camera: false, blocking: false,
    shows: 0.85, follows: 0.85, switches: 0.95, tidy: 0.5, crams: 0.4, lists: 0.4, picks: "shrubert", buys: "never",
    exams: (a, b) => eachYear(a, b, (y) => ["03-05", "06-04", "09-04", "12-04"].map((at) => ({ subject: PEOPLE_BY.tom.subjectsAt(`${y}-${at}`)[0], title: `${PEOPLE_BY.tom.subjectsAt(`${y}-${at}`)[0]} exam`, day: `${y}-${at}`, size: "huge" as const, hard: "okay" as const, kind: "exam" as const, lead: 50, topics: 10 }))) },
  { ...base, key: "fatima", name: "Fatima", age: 18, where: "Karachi, Pakistan", tz: "Asia/Karachi", about: "A levels. Plays the game to win it: camera and blocking on, best gear, Ascends, buys everything.",
    start: "2026-09-01", subjectsAt: same("Maths", "Physics", "Computer Science", "Urdu"), phase: year([["12-20", "01-05"], ["06-20", "07-31"]], [["04-20", "06-15"]]),
    term: [180, 180, 180, 180, 120, 240, 240], brk: [100, 100, 100, 100, 100, 100, 100], exam: [360, 360, 360, 360, 240, 360, 360], startHour: 17, round: 50, brkMin: 10, goal: 180, camera: true, blocking: true,
    sites: 0.15, phone: 0.15, quits: 0.01, shows: 0.96, follows: 0.85, switches: 1, tidy: 0.7, crams: 0.2, lists: 0.6, picks: "new", ascends: true,
    exams: (a, b) => [...tests(a, b, 21, same("Maths", "Physics", "Computer Science"), year([["12-20", "01-05"], ["04-20", "07-31"]]), { size: "medium", lead: 12, topics: 5 }), ...eachYear(a, b, (y) => finals(y, "05-06", [["Maths", "huge", "okay", 3], ["Physics", "huge", "hard", 3], ["Computer Science", "large", "okay", 2]], { gap: 3, lead: 40, topics: 12 }))] },
  { ...base, key: "caleb", name: "Caleb", age: 17, where: "Cape Town, South Africa", tz: "Africa/Johannesburg", about: "Two hours a day, looks down at an iPad so the camera rarely sees a face, Spotify on. Average focus, average planning.",
    start: "2027-01-13", subjectsAt: same("Maths", "Physical Sciences", "Life Sciences", "English", "History"), phase: SA,
    term: [100, 100, 100, 100, 0, 50, 100], brk: [25, 0, 25, 0, 25, 0, 0], exam: [200, 200, 200, 200, 150, 200, 200], startHour: 17, round: 25, goal: 120, camera: true, blocking: true,
    sites: 0.5, phone: 0.5, falsePhone: 0.4, shows: 0.82, follows: 0.65, switches: 0.65, lists: 0.4, picks: "own",
    exams: (a, b) => [...tests(a, b, 14, same("Maths", "Physical Sciences", "Life Sciences", "English", "History"), SA, { lead: 6, topics: 2 }), ...eachYear(a, b, (y) => [...finals(y, "06-07", [["English", "medium", "okay"], ["Maths", "large", "hard", 2], ["Physical Sciences", "large", "hard", 2], ["Life Sciences", "large", "okay"], ["History", "large", "okay"]], { lead: 18, topics: 8 }), ...finals(y, "11-03", [["English", "large", "okay"], ["Maths", "huge", "hard", 2], ["Physical Sciences", "huge", "hard", 2], ["Life Sciences", "large", "okay"], ["History", "large", "okay"]], { gap: 3, lead: 28, topics: 12 })])] },
];
export const PEOPLE_BY: Record<string, Person> = Object.fromEntries(PEOPLE.map((p) => [p.key, p]));
