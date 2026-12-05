// The light of the hour and the stage size, set by Shell, for screens that draw their own copy of
// the world behind them (the moments, which cover whatever screen they open over).
import type { Light } from "./daylight";

export const stage = $state<{ L: Light | null; w: number; h: number }>({ L: null, w: 1280, h: 800 });
