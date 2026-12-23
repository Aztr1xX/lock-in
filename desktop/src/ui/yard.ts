// The colours of the fence, cottage, path and hedge: the ones the garden starts with and the ones the
// Nectar shop sells (game/extras.ts). What you own is in the ledger; which one is up is only a look,
// kept with your gardener's (store.yard).
import { lightAt } from "./daylight";
import { DEFAULT_STYLE, type WorldStyle } from "./scenery";
import { SHOP, YARD_PARTS, type YardPart } from "../game/extras";

/** The key of what's up for each part. "" is the one the garden starts with. */
export type Yard = Record<YardPart, string>;
export const FIRST_YARD: Yard = { fence: "", cottage: "", path: "", hedge: "" };
export const FIRST_NAMES: Record<YardPart, string> = { fence: "Cream", cottage: "Terracotta", path: "Earth", hedge: "Green" };

/** A hedge's leaves, and the same leaves where the sun is on them. */
export interface HedgeLook { green: string; sun?: string }
type Looks = { fence: Pick<WorldStyle, "fence">; cottage: Pick<WorldStyle, "wall" | "roof" | "door">; path: Pick<WorldStyle, "path" | "stones" | "petals">; hedge: HedgeLook };

export const YARD: { [P in YardPart]: Record<string, Looks[P]> } = {
  fence: {
    buttercup: { fence: "#efcf7a" }, duckegg: { fence: "#a3cdd2" }, oak: { fence: "#b98a58" }, rose: { fence: "#e6a7a3" }, cornflower: { fence: "#6484c2" },
  },
  cottage: {
    honey: { wall: "#f2cf8c", roof: "#85563a", door: "#3b7277" },
    lilac: { wall: "#dccbe8", roof: "#6c4c74", door: "#478a84" },
    rose: { wall: "#f0beb4", roof: "#6d6878", door: "#83394f" },
    bluebell: { wall: "#b7cce6", roof: "#485d88", door: "#ecc45c" },
    winter: { wall: "#faf6ee", roof: "#46525e", door: "#c8433a" },
  },
  path: {
    gravel: { path: "#ddd8cb" }, brick: { path: "#c0745a", stones: "brick" }, flagstone: { path: "#a3a39f", stones: "flag" }, blossom: { path: null, petals: "#f0a3b8" },
  },
  hedge: {
    yew: { green: "#35664a", sun: "#6f9c70" }, lime: { green: "#8fae42", sun: "#c6d774" }, copper: { green: "#8a464a", sun: "#c47a68" },
  },
};

const FIRST_HEDGE: HedgeLook = { green: lightAt(0, 10).tree };

const styles = new Map<string, WorldStyle>();
/** A yard as the world is drawn in it. The same colours always give the same object: the land and the lawn
 *  are worked out again whenever it changes, and the game hands over a new Yard after every change. */
export function yardStyle(y: Yard): WorldStyle {
  const key = `${y.fence}|${y.cottage}|${y.path}`;
  let s = styles.get(key);
  if (!s) styles.set(key, (s = { ...DEFAULT_STYLE, ...YARD.fence[y.fence], ...YARD.cottage[y.cottage], ...YARD.path[y.path] }));
  return s;
}
export const yardHedge = (y: Yard): HedgeLook => YARD.hedge[y.hedge] ?? FIRST_HEDGE;

/** What's really up: anything you don't own (a hand-edited save) shows as the one you started with. */
export const ownedYard = (y: Yard, owned: Set<string>): Yard =>
  Object.fromEntries(YARD_PARTS.map((p) => [p, SHOP.some((x) => x.kind === p && x.art === y[p] && owned.has(x.key)) ? y[p] : ""])) as Yard;
