// FROZEN with the 0.4.19 rules (see engine.ts here). Never change.

// Every number the game runs on, in one place (progression doc: "every number lives in one
// tuning file"). The engine reads nothing else, so changing a value here changes the game.

const T_EXTRA_REGIONS = 8;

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
  grades: {
    clean: { min: 90, mult: 2, nectarPer25: 3, label: "Clean" },
    good: { min: 60, mult: 1.5, nectarPer25: 1, label: "Good" },
    rough: { min: 0, mult: 1, nectarPer25: 0, label: "Rough" },
  },
  cameraCleanBonusNectar: 1, // a Clean round with the camera on

  // ---------- XP and levels ----------
  xpDoubleUntilMin: 120, // XP is doubled for the first 120 focused minutes each day
  levelCost: (level: number) => 40 + 20 * (level - 1), // XP to go from `level` to level + 1

  // ---------- abilities ----------
  // 5 rows of 3 per branch: what each ability in a row costs, and the level that opens the row
  abilityNectar: [10, 20, 40, 70, 110],
  rowLevel: [1, 6, 12, 20, 30], // spread out so levels keep meaning something up to 30
  giftEvery: 5, giftFrom: 35, // a gift every 5 levels from 35 (extras.ts GIFTS), then Nectar
  giftNectar: 25,

  // ---------- growing ----------
  growScale: 2, // every plant's grow time (content.ts hours) is multiplied by this: about one plant a study day

  // focused minutes grow your plant scaled by the round's grade (grades[].mult)
  goodGrowSteady: 1.75, // Steady Growth
  firstPlantStart: 0.5, // your very first plant starts this far grown
  bankStartMax: 0.9, // saved minutes can grow a newly picked plant up to 90%, never finish it
  bankMaxMin: 600, // growth saved with no plant picked stops at 10 hours (pick a plant to use it)
  replantMax: 12, // a plant that finishes mid-round is replanted; one round finishes at most this many
  goldenShare: 0.7, // a plant grown with this share of Clean minutes comes out golden
  rareLook: 1 / 20,
  stormGrowShare: 0.25, // beating an exam storm grows your plant by a quarter of its grow time
  stormBankMin: 60, // ...or saves this many minutes if you aren't growing one

  // ---------- gear ----------
  basePower: 10,
  regionPowerStep: 1.15,
  rarityPower: { common: 1, uncommon: 1.15, rare: 1.3, heirloom: 1.5 },
  specialistBonus: { common: 0.1, uncommon: 0.2, rare: 0.3, heirloom: 0.45 },
  allRounderBonus: { common: 0.04, uncommon: 0.08, rare: 0.12, heirloom: 0.18 },
  outfitBonus: { common: 0.05, uncommon: 0.1, rare: 0.15, heirloom: 0.25 },
  apronGrowth: { common: 0.05, uncommon: 0.08, rare: 0.12, heirloom: 0.18 },
  acornDrop: { common: 0.03, uncommon: 0.05, rare: 0.08, heirloom: 0.12 }, // added raider drop chance
  stoneEveryDays: { common: 7, uncommon: 3, rare: 1, heirloom: 1 },
  stoneNectar: { common: 1, uncommon: 1, rare: 1, heirloom: 2 },
  sundialEvery: { common: 3, uncommon: 2, rare: 1, heirloom: 1 }, // long rounds per Nectar
  sundialNectar: { common: 1, uncommon: 1, rare: 1, heirloom: 2 },
  longRoundMin: 50,
  raiderDropChance: 1 / 3, // a raider drops gear about 1 time in 3 (guardians always do)
  dropMissPity: 3, // after this many raiders in a row without a drop, the next one drops
  dropOdds: { common: 0.45, uncommon: 0.35, rare: 0.17, heirloom: 0.03 },
  pityAfter: 3, // drops in a row below Rare before a guaranteed Rare or better

  // ---------- bosses ----------
  tutorialAtMin: 120,
  tutorialHp: 825,
  raiderEveryMin: 480, // focused minutes after a siege ends
  raiderHp: (region: number) => 6 * 25 * 1.5 * 1.1 * 10 * Math.pow(1.15, region), // 2,475 in region 0
  // past the 8 hand-made regions, guardians grow 10% more per region for 8 regions, since abilities
  // and heirloom gear outgrow the 15% step (simulated: they fell in 1 to 2 rounds); after that the
  // 15% step matches your gear's, so fights stop getting longer
  guardianHp: (region: number) => 2 * 6 * 25 * 1.5 * 1.1 * 10 * Math.pow(1.15, region) * Math.pow(1.1, Math.min(T_EXTRA_REGIONS, Math.max(0, region - 7))), // 4,950
  mechanicHpShare: 0.85,
  // a raider never needs more than about this many of your usual study days (Good rounds with your
  // tool), so a light studier isn't stuck under a siege for a week; never below minShare of full
  raiderUsualDays: 2, raiderMinShare: 0.5, usualLookbackDays: 28,
  heroicHeirloom: 0.02, // Heroic guardians: extra Heirloom chance
  heldNectarBonus: 0.5,
  noRaidersBeforeExamDays: 3,
  siegeLeavesAfterDays: 7, // a raider camped while you were away this long has wandered off when you come back

  // ---------- regions ----------
  regionHours: (i: number) => ([8, 12, 16, 20][i] ?? 22),

  // ---------- exams ----------
  examShowDays: 21, // a storm shows and counts from 3 weeks out...
  examMaxDays: 28, // ...or up to 4 weeks for a big goal (it needs more than an hour a day to fit in 3)
  examFaceDays: 7,
  defaultGoalMin: { test: 240, exam: 600 },
  stormSizes: { shower: 300, storm: 900 }, // under 5 h shower, 5 to 15 h storm, over is big
  examNectarPerHour: 1,
  planKeptNectar: 2, // finishing the day's exam plan (a small thank-you, once a day)
  planKeptMinMin: 50, // only a plan of 2 rounds or more counts, so a tiny plan can't farm it

  // ---------- streak ----------
  streakDayMin: 25,
  fullWeekDays: 4,
  maxFreezes: 3,
  streakMilestones: [7, 30, 100, 365],
  weekStreakDays: 2, // a week counts for the weekly streak with 2 or more streak days in it
  weekMilestones: [4, 12, 26, 52],
  crownWeeks: 12, // the flower crown also comes with a 12 week streak

  // ---------- Ascending ----------
  ascendXp: 3, // XP is tripled until you pass the level you Ascended from
};

export type Grade = "clean" | "good" | "rough";
export type Rarity = "common" | "uncommon" | "rare" | "heirloom";
export const RARITIES: Rarity[] = ["common", "uncommon", "rare", "heirloom"];
