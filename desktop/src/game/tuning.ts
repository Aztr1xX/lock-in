// Every number the game runs on, in one place (progression doc: "every number lives in one
// tuning file"). The engine reads nothing else, so changing a value here changes the game.

export const T = {
  // ---------- rounds and focus ----------
  minRoundMin: 10, // under this, a round earns nothing
  maxRoundMin: 180, // a counted-up round can run this long
  maxSetRoundMin: 90, // the longest set round length in Settings
  countUpBreak: { share: 0.2, min: 5, max: 30 }, // break after a counted-up round: a fifth of it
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
  budsForLevel: (level: number) => level, // reaching level L gives L buds
  budCost: [1, 1, 2, 2, 3, 4, 5, 7, 9, 12, 15, 20, 26, 34, 45],
  nodeNectar: { 5: 20, 10: 50, 15: 120 } as Record<number, number>,

  // ---------- seeds and garden ----------
  seedEveryMin: 25,
  startPlots: 6,
  plotsPerFiveLevels: 1,
  plotsPerRegion: 2,
  compostSeeds: 3,
  deckSize: 20,
  rareCards: { normal: 1, golden: 4 },
  rebloomShare: 0.5, // a harvested plant reblooms after half its bloom time
  goldenSeedNectar: 15,
  dailyGiftMin: 120,

  // ---------- gear ----------
  basePower: 10,
  regionPowerStep: 1.15,
  rarityPower: { common: 1, uncommon: 1.15, rare: 1.3, heirloom: 1.5 },
  upgradeStep: 0.03,
  maxUpgrade: 10,
  upgradeMaterial: (step: number) => 6 * step, // region material for upgrade step 1..10
  upgradeNectar: { 6: 10, 7: 15, 8: 25, 9: 40, 10: 60 } as Record<number, number>,
  salvage: { common: 3, uncommon: 6, rare: 12, heirloom: 25 },
  specialistBonus: { common: 0.1, uncommon: 0.2, rare: 0.3, heirloom: 0.45 },
  allRounderBonus: { common: 0.04, uncommon: 0.08, rare: 0.12, heirloom: 0.18 },
  outfitBonus: { common: 0.05, uncommon: 0.1, rare: 0.15, heirloom: 0.25 },
  apronBonus: { common: 0.05, uncommon: 0.1, rare: 0.15, heirloom: 0.25 },
  acornEvery: { common: 3, uncommon: 2, rare: 1, heirloom: 1 }, // Clean rounds per seed
  acornSeeds: { common: 1, uncommon: 1, rare: 1, heirloom: 2 },
  stoneEveryDays: { common: 7, uncommon: 3, rare: 1, heirloom: 1 },
  stoneNectar: { common: 1, uncommon: 1, rare: 1, heirloom: 2 },
  sundialEvery: { common: 3, uncommon: 2, rare: 1, heirloom: 1 }, // long rounds per Nectar
  sundialNectar: { common: 1, uncommon: 1, rare: 1, heirloom: 2 },
  longRoundMin: 50,
  dropOdds: { common: 0.45, uncommon: 0.35, rare: 0.17, heirloom: 0.03 },
  pityAfter: 3, // drops in a row below Rare before a guaranteed Rare or better

  // ---------- bosses ----------
  tutorialAtMin: 120,
  tutorialHp: 825,
  raiderEveryMin: 480, // focused minutes after a siege ends
  raiderHp: (region: number) => 6 * 25 * 1.5 * 1.1 * 10 * Math.pow(1.15, region), // 2,475 in region 0
  guardianHp: (region: number) => 2 * 6 * 25 * 1.5 * 1.1 * 10 * Math.pow(1.15, region), // 4,950
  mechanicHpShare: 0.85,
  heldNectarBonus: 0.5,
  raiderMaterials: 4,
  noRaidersBeforeExamDays: 3,

  // ---------- regions ----------
  regionHours: (i: number) => ([8, 12, 16, 20][i] ?? 22),

  // ---------- exams ----------
  examShowDays: 21,
  examFaceDays: 7,
  defaultGoalMin: { test: 240, exam: 600 },
  stormSizes: { shower: 300, storm: 900 }, // under 5 h shower, 5 to 15 h storm, over is big
  examNectarPerHour: 1,

  // ---------- streak ----------
  streakDayMin: 25,
  fullWeekDays: 4,
  maxFreezes: 3,
  streakMilestones: [7, 30, 100, 365],
};

export type Grade = "clean" | "good" | "rough";
export type Rarity = "common" | "uncommon" | "rare" | "heirloom";
export const RARITIES: Rarity[] = ["common", "uncommon", "rare", "heirloom"];
