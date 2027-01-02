// The two painted landscapes behind the app, composed from scenery.ts on a 1280 x 800 canvas: the garden
// every tab and most rounds share, and the wide meadow of the Quiet sky scene. Both are still pictures,
// painted again only when the light changes.
import { mix, type Light } from "./daylight";
import { bush, cottage, fence, grass, hedge, inLight, pathArt, pathThrough, poplar, tree, wildflower, type WorldStyle } from "./scenery";

const FAR = "M0 452 C90 424 170 414 250 428 C330 442 380 404 470 402 C560 400 600 430 690 424 C790 417 840 386 940 389 C1040 392 1090 424 1180 416 C1230 412 1260 404 1280 402 L1280 800 L0 800 Z";
const FAR2 = "M0 494 C120 466 210 480 320 472 C450 462 520 440 640 448 C760 456 830 478 950 470 C1060 463 1150 446 1280 454 L1280 800 L0 800 Z";
const MID = "M0 548 C140 524 260 536 400 528 C560 519 650 540 800 534 C960 528 1100 508 1280 520 L1280 800 L0 800 Z";
const NEAR = "M0 612 C200 590 420 602 640 596 C860 590 1060 600 1280 586 L1280 800 L0 800 Z";
/** Where the lawn begins: the fence stands along it. */
const lawnTop = (x: number) => 605 - x * 0.012 + Math.sin(x / 190) * 5;

// patchwork fields on the two middle hills, clipped to each hill, with hedgerows along their edges
const FIELDS_FAR = [
  { d: "M-10 440 L230 440 L200 560 L-10 560 Z", t: 0 }, { d: "M230 440 L470 430 L455 560 L200 560 Z", t: 1 },
  { d: "M470 430 L690 440 L720 560 L455 560 Z", t: 2 }, { d: "M690 440 L930 450 L960 560 L720 560 Z", t: 1 },
  { d: "M930 450 L1290 430 L1290 560 L960 560 Z", t: 0 },
];
const HEDGE_FAR: [number, number][][] = [[[230, 482], [203, 560]], [[470, 462], [456, 560]], [[690, 456], [720, 560]], [[930, 476], [958, 560]]];
const FIELDS_MID = [
  { d: "M-10 520 L300 520 L262 640 L-10 640 Z", t: 1 }, { d: "M300 520 L620 515 L640 640 L262 640 Z", t: 2 },
  { d: "M620 515 L1010 510 L1060 640 L640 640 Z", t: 0 }, { d: "M1010 510 L1290 500 L1290 640 L1060 640 Z", t: 2 },
];
const HEDGE_MID: [number, number][][] = [[[300, 541], [275, 594]], [[620, 537], [632, 592]], [[1010, 530], [1041, 588]]];
// a field of crops: rows that run down the hill and spread as they come towards you
const ROWS = Array.from({ length: 15 }, (_, i) => `M${312 + i * 21.5} 524Q${304 + i * 23} 560 ${282 + i * 25.4} 612`).join("");

const LANE = pathThrough([[356, 842, 36], [418, 774, 30], [536, 722, 24], [690, 696, 19], [860, 677, 15.5], [1040, 667, 13], [1200, 656, 11.5], [1330, 645, 11]]);
const TO_DOOR = pathThrough([[826, 556, 3], [823, 578, 3.4], [828, 606, 4.4], [846, 640, 6.5], [872, 676, 8]]);
const GATE: [number, number] = [806, 850];
const onPath = (x: number, y: number) => LANE.has(x, y, 2) || TO_DOOR.has(x, y, 2);

const EDGE = (c: string) => mix(c, "#fff6e0", 0.22);
const shade = (c: string) => mix(c, "#0c0a08", 0.32);
/** Three tints of a colour for patchwork: as it is, a little golden, a little deeper. */
const tint = (c: string, t: number) => (t === 0 ? c : t === 1 ? mix(c, "#e8c060", 0.18) : mix(c, "#2c3a20", 0.14));
const WILD = ["#f6d163", "#fbf1dc", "#ef9fa6", "#b9a2df"];
// wild flowers in loose drifts across the lawn; the front corners have bigger ones
const DRIFTS: [number, number, number][] = [[44, 664, 0.62], [300, 654, 0.6], [404, 676, 0.66], [610, 768, 0.9], [760, 742, 0.8], [716, 648, 0.55], [880, 768, 0.92], [1262, 676, 0.62]];
const CORNERS: [number, number, number, number][] = [[26, 796, 1.7, 0], [54, 800, 1.95, 1], [88, 802, 1.5, 2], [122, 802, 1.3, 0], [1258, 796, 1.75, 2], [1226, 801, 1.9, 0], [1190, 802, 1.45, 1], [1152, 802, 1.25, 3]];

const drift = (x: number, y: number, k: number, seed: number, L: Light) =>
  [[-13, 2], [0, -3], [12, 3], [4, 8]].map(([dx, dy], i) => wildflower(x + dx * k * 1.3, y + dy * k, k * (0.85 + ((seed + i) % 3) * 0.12), WILD[(seed + (i % 2)) % 4], L, seed * 9 + i)).join("");

/** The stone step your potted plants stand on, in the grass beside the path. */
export function stoneStep(L: Light): string {
  const c = (hex: string) => mix(inLight(hex, L), L.near, L.stars * 0.3), line = c("#7d735d");
  return `<ellipse cx="1080" cy="645" rx="122" ry="8" fill="#0c1410" opacity="0.2"></ellipse>`
    + `<path d="M972 624L986 616H1174L1188 624Z" fill="${c("#cdc2a8")}" stroke="${line}" stroke-width="1.300" stroke-linejoin="round"></path>`
    + `<path d="M972 624H1188V640Q1080 646 972 640Z" fill="${c("#b9ad93")}" stroke="${line}" stroke-width="1.300" stroke-linejoin="round"></path>`
    + `<path d="M1042 625V642M1116 625V642" stroke="${c("#998d74")}" stroke-width="1.600"></path>`
    + `<path d="M968 643q3 -9 5 -12q1 6 3 11zM1182 643q3 -10 6 -13q0 7 2 13zM1024 645q2 -6 4 -8q1 5 2 8zM1134 645q2 -7 4 -9q1 5 2 9z" fill="${L.tuft}"></path>`;
}

/** The garden: hills and fields, the cottage behind its fence, the lawn and the path. `id` keeps clip ids apart. */
export function gardenLand(L: Light, style: WorldStyle, id: string): string {
  const haze = (c: string, t: number) => mix(c, L.sky2, t), day = L.stars < 0.2;
  const far = haze(L.far, 0.32), far2 = haze(L.far2, 0.18), mid = L.mid, near = L.near;
  const rim = (d: string, c: string, w: number, o: number) => (day ? `<path d="${d}" fill="none" stroke="${EDGE(c)}" stroke-width="${w}" opacity="${o}"></path>` : "");
  return `<defs><clipPath id="${id}-f"><path d="${FAR2}"></path></clipPath><clipPath id="${id}-m"><path d="${MID}"></path></clipPath>`
    // each hill is lighter along its top and deepens towards its foot, so they stand one behind the other
    + `<linearGradient id="${id}-far" x1="0" y1="386" x2="0" y2="490" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${day ? mix(far, "#fff3d6", 0.16) : far}"></stop><stop offset="1" stop-color="${mix(far, far2, 0.45)}"></stop></linearGradient>`
    + `<linearGradient id="${id}-foot" x1="0" y1="0" x2="0" y2="1"><stop offset="0.3" stop-color="${shade(mid)}" stop-opacity="0"></stop><stop offset="1" stop-color="${shade(mid)}" stop-opacity="0.34"></stop></linearGradient>`
    + `<linearGradient id="${id}-lawn" x1="0" y1="590" x2="0" y2="800" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${mix(near, L.treeHi, 0.3)}"></stop><stop offset="0.45" stop-color="${near}"></stop><stop offset="1" stop-color="${mix(near, L.tree, 0.55)}"></stop></linearGradient></defs>`
    + `<path d="${FAR}" fill="url(#${id}-far)"></path>`
    + rim(FAR, far, 2.4, 0.55)
    + `<path d="${FAR2}" fill="${shade(far)}" opacity="0.22" transform="translate(0 -4)"></path>`
    + `<g clip-path="url(#${id}-f)"><path d="${FAR2}" fill="${far2}"></path>${FIELDS_FAR.map((f) => `<path d="${f.d}" fill="${tint(far2, f.t)}"></path>`).join("")}${HEDGE_FAR.map((h, i) => hedge(h, 8.5, i + 1, L, 0.34)).join("")}<rect x="0" y="440" width="1280" height="124" fill="url(#${id}-foot)"></rect></g>`
    + rim(FAR2, far2, 2, 0.4)
    + tree({ x: 352, y: 474, k: 0.4, seed: 31, far: 0.36 }, L) + tree({ x: 374, y: 473, k: 0.3, seed: 32, far: 0.36 }, L) + tree({ x: 602, y: 452, k: 0.36, seed: 33, far: 0.38 }, L) + poplar({ x: 752, y: 458, k: 0.42, seed: 34, far: 0.36 }, L) + poplar({ x: 766, y: 459, k: 0.34, seed: 35, far: 0.36 }, L) + tree({ x: 1150, y: 462, k: 0.38, seed: 36, far: 0.38 }, L) + tree({ x: 140, y: 480, k: 0.38, seed: 37, far: 0.36 }, L)
    + `<path d="${MID}" fill="${shade(far2)}" opacity="0.28" transform="translate(0 -6)"></path>`
    + `<g clip-path="url(#${id}-m)"><path d="${MID}" fill="${mid}"></path>${FIELDS_MID.map((f) => `<path d="${f.d}" fill="${tint(mid, f.t)}"></path>`).join("")}`
    + `<path d="${ROWS}" fill="none" stroke="${mix(mid, "#141c1c", 0.2)}" stroke-width="5" stroke-linecap="round" stroke-dasharray="6 3.500" opacity="0.6"></path><path d="${ROWS}" fill="none" stroke="${mix(mid, L.treeHi, 0.6)}" stroke-width="3" stroke-linecap="round" stroke-dasharray="4 5.500" transform="translate(-1 -1.500)" opacity="0.8"></path>`
    + `${HEDGE_MID.map((h, i) => hedge(h, 13, i + 11, L)).join("")}<rect x="0" y="508" width="1280" height="116" fill="url(#${id}-foot)"></rect></g>`
    + rim(MID, mid, 2, 0.38)
    + tree({ x: 58, y: 551, k: 1.06, seed: 3, far: 0.05 }, L) + tree({ x: 112, y: 548, k: 0.76, seed: 5, far: 0.05 }, L, { c: "#e58a80", n: 9 }) + poplar({ x: 226, y: 543, k: 0.95, seed: 6, far: 0.05 }, L) + poplar({ x: 248, y: 545, k: 0.76, seed: 7, far: 0.05 }, L)
    + tree({ x: 436, y: 538, k: 0.84, seed: 8, far: 0.05 }, L) + poplar({ x: 906, y: 543, k: 1.06, seed: 21, far: 0.03 }, L) + poplar({ x: 929, y: 545, k: 0.84, seed: 23, far: 0.03 }, L) + poplar({ x: 950, y: 542, k: 0.96, seed: 25, far: 0.03 }, L)
    + tree({ x: 1094, y: 534, k: 0.8, seed: 14, far: 0.03 }, L, { c: "#e58a80", n: 9 }) + tree({ x: 1040, y: 532, k: 1.16, seed: 11, far: 0.03 }, L) + tree({ x: 1226, y: 530, k: 1.04, seed: 17, far: 0.03 }, L)
    + bush({ x: 772, y: 560, w: 15, seed: 4 }, L, { c: "#f3b3bd", n: 8 }) + cottage({ x: 826, y: 558, k: 1.02, seed: 2 }, L, style) + bush({ x: 884, y: 561, w: 13, seed: 6 }, L)
    + `<path d="${NEAR}" fill="${shade(mid)}" opacity="0.3" transform="translate(0 -6)"></path><path d="${NEAR}" fill="url(#${id}-lawn)"></path>` + rim(NEAR, near, 2.2, 0.35)
    // light lying across the lawn, broad and soft
    + `<path d="M-10 640 C160 622 300 640 430 634 C330 660 120 672 -10 668 Z M700 726 C880 700 1100 706 1290 692 L1290 716 C1120 732 900 740 700 726 Z M90 752 C240 734 330 742 372 738 C330 764 180 776 90 752 Z" fill="${mix(near, L.treeHi, 0.42)}" opacity="0.4"></path>`
    + pathArt([TO_DOOR, LANE], 5, L, style)
    + grass(-10, 1290, lawnTop, 792, 92, 41, near, onPath)
    + fence(-8, 1288, lawnTop, L, style, [GATE])
    + bush({ x: 780, y: 611, w: 12, seed: 44 }, L, { c: "#f7e2a0", n: 6 }) + bush({ x: 12, y: 616, w: 22, seed: 45 }, L) + bush({ x: 1274, y: 596, w: 19, seed: 46 }, L, { c: "#f3b3bd", n: 9 })
    + DRIFTS.map(([x, y, k], i) => drift(x, y, k, i + 1, L)).join("");
}

/** The flowers in the two front corners, drawn with the long grass in front of everything. */
export const cornerFlowers = (L: Light) => CORNERS.map(([x, y, k, c], i) => wildflower(x, y, k, WILD[c], L, i + 60)).join("");

const M_RIDGE = "M0 668 C160 650 300 640 460 650 C640 662 760 630 940 628 C1080 626 1180 646 1280 640 L1280 800 L0 800 Z";
const M_NEAR = "M0 718 C220 700 420 690 640 698 C860 706 1040 690 1280 694 L1280 800 L0 800 Z";
const meadowTop = (x: number) => 714 - 14 * Math.sin((x / 1280) * Math.PI) - x * 0.008;
const M_LANE = pathThrough([[1010, 840, 24], [1000, 776, 13], [964, 738, 7], [950, 712, 3.6]]);

/** The Quiet sky scene: one long ridge, a low meadow, the cottage on its own with a light on. */
export function meadowLand(L: Light, style: WorldStyle): string {
  const day = L.stars < 0.2, far = mix(L.far, L.sky2, 0.4);
  return `<path d="${M_RIDGE}" fill="${far}"></path>`
    + ([[84, 657, 0.42, 1], [106, 655, 0.52, 2], [128, 654, 0.36, 3], [598, 657, 0.38, 4], [620, 656, 0.5, 5], [1190, 646, 0.44, 7]] as const).map(([x, y, k, seed]) => tree({ x, y, k, seed: seed + 50, far: 0.4 }, L)).join("") + poplar({ x: 1212, y: 646, k: 0.46, seed: 58, far: 0.4 }, L)
    + `<path d="${M_NEAR}" fill="${shade(far)}" opacity="0.22" transform="translate(0 -5)"></path><path d="${M_NEAR}" fill="${L.near}"></path>`
    + (day ? `<path d="${M_NEAR}" fill="none" stroke="${EDGE(L.near)}" stroke-width="2.200" opacity="0.35"></path>` : "")
    + tree({ x: 1042, y: 712, k: 1.02, seed: 61 }, L) + bush({ x: 892, y: 714, w: 14, seed: 62 }, L, { c: "#f3b3bd", n: 8 }) + cottage({ x: 950, y: 712, k: 0.96, seed: 2 }, L, style)
    + pathArt([M_LANE], 12, L, style)
    + fence(1070, 1290, (x) => 716 - (x - 1070) * 0.03, L, style, [], 21)
    + grass(-10, 1290, meadowTop, 794, 52, 23, L.near, (x, y) => M_LANE.has(x, y, 2))
    + drift(150, 752, 0.7, 2, L) + drift(700, 744, 0.7, 5, L) + drift(1150, 760, 0.75, 4, L);
}
