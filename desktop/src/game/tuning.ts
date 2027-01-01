// Every number the game runs on, in one place (progression doc: "every number lives in one
// tuning file"). The engine reads nothing else, so changing a value here changes the game.

export const T = {
  // ---------- rounds and focus ----------
  minRoundMin: 10, // under this, a round earns nothing
  maxRoundMin: 180, // a counted-up round can run this long
  maxSetRoundMin: 90, // the longest set round length in Settings
  countUpBreak: { share: 0.2, min: 5, max: 30 },
  longBreakEvery: 4, longBreakMin: 20, // a longer break after every 4th round of the day (Settings can turn it off)
  countUpWarnMin: 10, // a counted-up round warns this long before it reaches maxRoundMin // break after a counted-up round: a fifth of it
  dayStartsHour: 4, // the day rolls over at 4 AM
  score: { start: 100, site: 10, app: 10, phone: 10, away: 5, awayMinMin: 2 },
  // Every counted round is Good. It is Clean when the camera or blocking was on and at most one
  // thing was flagged, so turning a tool on can never earn less than leaving it off.
  grades: { clean: { mult: 2, label: "Clean" }, good: { mult: 1.5, label: "Good" } },
  cleanMaxFlags: 1,
  plainFlags: 5, // from this many flags the result just says "Round done"
  guardedShare: 0.8, // blocking counts as on when it held for this share of the round
  nectarPer25: { good: 1, clean: 3, both: 4 }, // both: a Clean round with the camera and blocking on

  // ---------- XP and levels ----------
  xpDoubleUntilMin: 120, // XP is doubled for the first 120 focused minutes each day
  levelCost: (level: number) => 40 + 20 * (level - 1), // XP to go from `level` to level + 1

  // ---------- abilities ----------
  // six choices of one from two (content.ts PAIRS): the level each opens at and what it costs
  abilityLevel: [10, 14, 18, 23, 28, 34],
  abilityNectar: [20, 30, 40, 60, 80, 100],
  beeEvery: 4, // Busy Bee
  swingGoalMin: 50, usualGoalMin: 120, swingMult: 2, // Double Swing: the least a met goal has to be, and the goal when a round has none
  secondBed: 0.2, // Second Bed: the second plant's share of the growth
  rainMin: 25, rainPerWeek: 2, // Rain Barrel
  compost: 2, // Compost Heap: held growth comes back times this
  acornMin: 10, onTimeSecs: 120, // Acorn Toss: minutes of damage, and how late still counts as on time
  seedSwap: 5,
  goldenHour: 0.5, mixedBorder: 0.5,
  oldRivals: 0.2,
  giftEvery: 5, giftFrom: 35, // a gift every 5 levels from 35 (extras.ts GIFTS), then Nectar
  giftNectar: 25,
  firstGiftLevel: 5, // one small gift on the way to the first ability (extras.ts FIRST_GIFT)

  // ---------- growing ----------
  growScale: 1.5, // every plant's grow time (content.ts hours) is multiplied by this
  seedsOffered: 3, // a bloom offers this many seeds and plants the third
  firstPlantStart: 0.5, // your very first plant starts this far grown
  bankStartMax: 0.9, // saved minutes can grow a newly picked plant up to 90%, never finish it
  bankMaxMin: 600, // growth saved with no plant picked stops at 10 hours
  replantMax: 12, // one round finishes at most this many plants
  // golden plants: once this many Clean minutes have gone by, your next bloom is golden. A pace instead of
  // a share of Clean minutes, so golden is about as rare for everyone who gets Clean rounds (tools/sim)
  goldenFirstMin: 300, goldenEveryMin: 1200,
  goldenAhead: 2, // Clean minutes stop adding up at this many golden plants' worth, for when nothing blooms
  goldenGilded: 0.1, // Gilded: this much sooner for each rank
  goldenShareBefore: 0.6, // before 0.8.0, a plant with this share of Clean minutes came out golden
  rareLook: 1 / 20,
  stormFullMin: 120, // a goal shorter than this gives its share of what a beaten storm gives
  stormGrowShare: 0.25, // beating an exam storm grows your plant by a quarter of its grow time
  stormBankMin: 60, // ...or saves this many minutes if you aren't growing one

  // ---------- gear ----------
  basePower: 10,
  regionPowerStep: 1.15,
  rarityPower: { common: 1, uncommon: 1.15, rare: 1.3, heirloom: 1.5 },
  apronGrowth: { common: 0.05, uncommon: 0.08, rare: 0.12, heirloom: 0.18 },
  beeDamage: { common: 0.15, uncommon: 0.25, rare: 0.35, heirloom: 0.5 },
  cloakSlow: { common: 0.25, uncommon: 0.15, rare: 0.05, heirloom: 0 }, // the slowdown with a rain cloak on; the win still pays back pestSlow's share
  acornLook: { common: 0.01, uncommon: 0.02, rare: 0.04, heirloom: 0.06 }, // added chance of a rare look
  stoneEveryDays: { common: 7, uncommon: 3, rare: 1, heirloom: 1 },
  stoneNectar: { common: 1, uncommon: 1, rare: 1, heirloom: 2 },
  sundialEvery: { common: 3, uncommon: 2, rare: 1, heirloom: 1 }, // long rounds per Nectar
  sundialNectar: { common: 1, uncommon: 1, rare: 1, heirloom: 2 },
  longRoundMin: 50,
  dropOdds: { common: 0.45, uncommon: 0.35, rare: 0.17, heirloom: 0.03 }, // a small pest's gear
  pityAfter: 3, // drops in a row below Rare before a guaranteed Rare or better
  guardianOdds: { uncommon: 0.6, rare: 0.32, heirloom: 0.08 }, // a guardian's tool

  // ---------- pests ----------
  // The first one comes after 2 focused hours, but not before your 3rd day unless you've done 12: soon
  // enough to meet one, and beat it, within a trial week.
  // After it there is one clock: focused hours along each region's path. A pest waits at every stop
  // and the guardian at the last one; the clock stands still while a pest is in the garden.
  firstPest: { hours: 2, day: 3, orHours: 12 },
  firstPestHp: 700,
  pathStops: (region: number) => [[6], [6, 12], [8, 16], [7, 14, 20]][region] ?? [7, 14, 22], // hours
  pestHp: (region: number) => 1650 * Math.pow(1.15, Math.min(region, 60)),
  guardianHp: 1.6, // times pestHp
  shieldHp: 0.85, // a shielded pest starts with less, since breaking the shield takes a round
  // a pest fits your usual study days (Good rounds with your tool), but keeps at least minShare
  usualDays: { raider: 2, guardian: 3 }, minShare: 0.4, usualLookbackDays: 28, usualMin: 60,
  ascendHp: 0.2, // pests are this much tougher for each time you've Ascended
  pestSlow: 0.5, // your plant grows this much slower while a pest is here; the rest waits for the win
  winNectar: { raider: 5, guardian: 15 }, pouchNectar: 8,
  quietDaysBeforeExam: 3, // no pest arrives this close to an exam...
  quietGoalMin: 240, // ...with a goal of 4 hours or more
  pestLeavesAfterDays: 7, // away this long, and the pest has gone when you come back
  pestLeavesPath: 60, // a guardian that left waits this many focused minutes further along
  shieldGoods: 2, // Good rounds that break a shield

  // ---------- exams ----------
  examShowDays: 21, // a storm shows and counts in full from 3 weeks out...
  examMaxDays: 28, // ...or up to 4 weeks for a big goal (it needs more than an hour a day to fit in 3)
  examHeadStart: 0.5, // study before that, once the exam is added, fills up to half the goal
  examFaceDays: 7,
  defaultGoalMin: { test: 240, exam: 600 },
  stormSizes: { shower: 300, storm: 900 }, // under 5 h shower, 5 to 15 h storm, over is big
  examNectarPerHour: 1,
  planKeptNectar: 2, // finishing the day's exam plan (a small thank-you, once a day)
  planKeptMinMin: 50, // only a plan of 2 rounds or more counts, so a tiny plan can't farm it

  // ---------- the weekly streak ----------
  streakDayMin: 25,
  weekStreakDays: 2, // a week counts with 2 or more days of streakDayMin
  weekMilestones: [4, 12, 26, 52],
  holidayWeekDays: 4, // away for this much of a week, and the streak sleeps through it
  holidayDaysAYear: 84, // 12 weeks, in any 12 months
  crownWeeks: 12, // the flower crown
  crownDays: 30, // ...or this many days in a row, for anyone who was partway there before 0.6.0
  fullWeekDays: 4, maxFreezes: 3, // what the old daily run forgives: a rest day a week, and spare ones from full weeks

  // ---------- new tabs ----------
  statsFromDay: 4, shopFromNectar: 40,

  // ---------- Ascending ----------
  ascendRegions: 8, ascendMax: 6, // after every 8th region, up to 6 times
  ascendXp: 3, // XP is tripled until you pass the level you Ascended from
};

/** "rough" is only on rounds from before 0.6.0. */
export type Grade = "clean" | "good" | "rough";
export type Rarity = "common" | "uncommon" | "rare" | "heirloom";
export const RARITIES: Rarity[] = ["common", "uncommon", "rare", "heirloom"];
