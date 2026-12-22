// Hooks the Dev panel calls into whatever screen is showing (the round, the break, the
// after-round flow). Screens set these while they are open and clear them when they close.
export const devBus = $state<{
  finishRound: (() => void) | null;
  skipBreak: (() => void) | null;
  playOutcome: ((roundId: string) => void) | null;
  showMoment: ((name: string) => void) | null;
  openLab: (() => void) | null;
  startTour: (() => void) | null;
  /** Dev: show the world at this hour (0 to 24) instead of the clock's */
  hour: number | null;
}>({ finishRound: null, skipBreak: null, playOutcome: null, showMoment: null, openLab: null, startTour: null, hour: null });
