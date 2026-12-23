// The gardener, piece by piece, in a 140 x 200 box with feet at y 197. hero.ts puts the pieces together.
//
// Two poses: facing you (every calm screen) and turned to the right (against a pest). The head, hats,
// outfits and tools are the same drawings in both. Drawing rules: one even ink line, light from the
// top left, shade on the lower right, nothing shaded across the face.
//
// Colours that change per gardener are tokens hero.ts fills in: #E00001 skin, #E00002 skin shade,
// #E00003 blush, #E00004 hair, #E00005 hair shade, #E00006 shirt, #E00007 shirt shade. FIDX is an id
// that is unique on the page.
//
// What moves (characters.css, Strike.css, heroIdle.css): h-body, h-head, h-look, h-eyez, h-arm (the
// tool arm, turning at the shoulder), h-larm (the other arm), h-hand (the tool, turning in the hand,
// only when facing you), t-bl1 and t-bl2 (the halves of the shears).
import { INK, CREAM, fillP, line, shape, lit, bumps } from "./ink";

const SKIN = "#E00001", SKIN2 = "#E00002", BLUSH = "#E00003", HAIR = "#E00004", HAIR2 = "#E00005";

type Pose = "front" | "side";
export type Outfit = "apron" | "bee" | "cloak";
export type Rarity = "common" | "uncommon" | "rare" | "heirloom";

// ---------- head: drawn at full size, then set on the shoulders a little smaller ----------
const HEAD_AT = "translate(72 125) scale(0.86) translate(-72 -124)";
const HEAD = "M72 44 C98 44 112 61 112 83 C112 107 94 124 72 124 C50 124 32 107 32 83 C32 61 46 44 72 44 Z";
const head = lit("hd", HEAD, SKIN, SKIN2, { dx: -3, dy: -4, w: 2.7 });
const earL = (x: number) => shape(`M${x + 5} 83 C${x - 2} 80 ${x - 7} 86 ${x - 6} 93 C${x - 5} 100 ${x} 103 ${x + 6} 100 Z`, SKIN, 2.5) + line(`M${x + 2} 88 q-4 3 -1 8`, 2, SKIN2);
const earR = shape("M107 83 C114 80 119 86 118 93 C117 100 112 103 106 100 Z", SKIN2, 2.5) + line("M110 88 q4 3 1 8", 2, SKIN, 'opacity="0.6"');

/** The face, with every expression in it (characters.css shows one). x moves it across the head. */
function face(pose: Pose): string {
  const far = pose === "side"; // the far eye and cheek are a touch narrower when turned
  const e = (cx: number, rx: number) => `<ellipse cx="${cx}" cy="93" rx="${rx}" ry="6.1" fill="#1E1A14"></ellipse><circle cx="${cx + 1.6}" cy="90.4" r="1.9" fill="${CREAM}"></circle><circle cx="${cx - 1.5}" cy="95.8" r="0.9" fill="${CREAM}"></circle>`;
  const F = "#1E1A14";
  return `<g transform="translate(${far ? 0 : -20.5} 0)"><g class="h-face">
<g class="h-eyes"><g class="h-look"><g class="h-eyez">${e(82.6, 4.7)}${e(102.4, far ? 4.2 : 4.7)}</g></g></g>
<path class="h-squint" d="M77.5 93.5 q5 -5 10 0 M97.5 93.5 q5 -5 ${far ? 9 : 10} 0" stroke="${F}" stroke-width="2.7" fill="none" stroke-linecap="round" opacity="0"></path>
<path class="h-bup hx" d="M77 82.5 q5.5 -4 11 -1.5 M97 81 q5.5 -2.5 11 1.5" stroke="${F}" stroke-width="2.4" fill="none" stroke-linecap="round"></path>
<path class="h-bdet hx" d="M77 81.5 L88.5 85.5 M108 81.5 L96.5 85.5" stroke="${F}" stroke-width="2.7" fill="none" stroke-linecap="round"></path>
<path class="h-bwor hx" d="M77 85.5 L87.5 81.5 M108 85.5 L97.5 81.5" stroke="${F}" stroke-width="2.5" fill="none" stroke-linecap="round"></path>
<ellipse cx="75.5" cy="104" rx="6.5" ry="3.8" fill="${BLUSH}" opacity="0.6"></ellipse><ellipse cx="${far ? 103.4 : 109.5}" cy="${far ? 103.3 : 104}" rx="${far ? 3.2 : 6.5}" ry="${far ? 3.2 : 3.8}" fill="${BLUSH}" opacity="0.6"></ellipse>
<path class="h-smile" d="M88 104 Q92.5 109 97 104" stroke="${F}" stroke-width="2.5" fill="none" stroke-linecap="round"></path>
<path class="h-shout" d="M87 103 Q92.5 114 98 103 Z" fill="${F}" stroke="${F}" stroke-width="1.6" stroke-linejoin="round" opacity="0"></path>
<g class="h-grin hx"><path d="M86 102.5 Q92.5 113 99 102.5 Z" fill="${F}" stroke="${F}" stroke-width="1.6" stroke-linejoin="round"></path><path d="M89.3 108 Q92.5 105.4 95.7 108 Q92.5 110.4 89.3 108 Z" fill="#D9707A"></path></g>
<ellipse class="h-mo hx" cx="92.5" cy="106" rx="2.9" ry="3.7" fill="${F}"></ellipse>
<path class="h-flat hx" d="M89 105.5 Q92.5 106.3 96 105.2" stroke="${F}" stroke-width="2.4" fill="none" stroke-linecap="round"></path>
<path class="h-grit hx" d="M87.5 105.5 L97.5 104.5" stroke="${F}" stroke-width="2.7" fill="none" stroke-linecap="round"></path>
<path class="h-wob hx" d="M87.5 106.5 q2.5 -2.2 5 0 q2.5 2.2 5 0" stroke="${F}" stroke-width="2.3" fill="none" stroke-linecap="round"></path>
<path class="h-sweat hx" d="M113 74 q4.5 6.5 0 9.5 q-4.5 -3 0 -9.5 z" fill="#CFE6F2" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"></path>
</g></g>`;
}

// ---------- hair: [behind the head, in front of it] ----------
const shine = (d: string) => line(d, 2.6, CREAM, 'opacity="0.26"');
const strands = (d: string) => line(d, 1.9, HAIR2, 'opacity="0.9"');
const lock = (id: string, d: string, inside = "") => lit(id, d, HAIR, HAIR2, { dx: -3.5, dy: -3, w: 2.6, inside });
const bobble = (x: number, y: number, r: number) => `<g transform="translate(${x} ${y}) rotate(${r})">${shape("M-4.5 -7 C2 -9 6 -5 5.5 0 C6 5 2 9 -4.5 7 C-6.5 3 -6.5 -3 -4.5 -7 Z", "#C2564F", 2)}${line("M-2 -4 q3 4 0 8", 1.4, "#E7958A")}</g>`;

const CURLS_F = bumps([[41, 107], [28, 101], [22, 88], [22, 74], [28, 60], [38, 49], [51, 41], [66, 37], [81, 37], [96, 42], [108, 51], [117, 63], [122, 77], [121, 91], [115, 103], [103, 107], [101, 95], [104, 83], [96, 73], [85, 68], [72, 71], [59, 68], [48, 73], [40, 83], [43, 95], [41, 107]]);
const CURLS_S = bumps([[50, 108], [36, 106], [26, 96], [22, 83], [25, 68], [33, 55], [45, 45], [59, 39], [74, 37], [89, 40], [102, 47], [112, 58], [117, 71], [106, 77], [96, 70], [84, 74], [72, 69], [62, 77], [56, 87], [57, 98], [50, 108]]);
const curlLines = "M33 86 q6 -5 8 2 M34 66 q7 -4 7 4 M48 52 q7 -4 7 4 M66 47 q7 -3 7 4 M84 48 q7 -2 6 5 M100 58 q6 0 4 6";

const HAIR_FRONT: Record<string, [string, string]> = {
  short: ["", lock("hr", "M32 95 C25 58 46 37 73 37 C100 37 119 58 112 95 C107 92 106 84 104 76 C98 74 93 70 89 63 C84 71 76 72 70 65 C64 72 56 72 50 67 C47 74 41 78 40 86 C38 92 36 95 32 95 Z") + strands("M61 44 C54 50 51 58 50 66 M80 44 C87 49 89 56 89 62 M36 78 q1 -7 4 -12") + shine("M42 66 C46 56 53 49 62 45")],
  crop: ["", lock("hr", "M35 88 C29 58 47 40 72 40 C97 40 115 58 109 88 C107 79 104 71 97 65 C88 61 80 63 72 61 C64 63 55 61 47 65 C40 71 37 79 35 88 Z") + strands("M58 48 l-3 12 M72 46 l0 13 M86 48 l3 12") + shine("M43 65 C48 55 56 49 66 47")],
  bob: ["", lock("hr", "M28 114 C17 62 43 36 73 36 C102 36 127 62 116 114 C112 121 104 121 99 116 C103 102 105 88 101 74 C94 74 87 70 82 62 C76 70 66 72 60 65 C55 71 49 74 43 74 C39 88 41 102 45 116 C40 121 32 121 28 114 Z") + strands("M35 112 C31 96 31 84 35 72 M109 112 C113 96 113 84 109 72 M82 60 C81 53 77 47 71 44 M60 63 C61 56 64 50 71 44") + shine("M37 76 C40 64 47 54 57 48")],
  curls: ["", lock("hr", CURLS_F) + strands(curlLines + " M108 76 q6 0 3 7 M108 92 q5 -2 5 4") + shine("M37 60 q4 -7 11 -11")],
  pony: [
    lock("hb", "M97 52 C121 44 138 70 131 100 C129 111 119 112 117 103 C121 88 116 72 101 65 Z", "") + strands("M110 58 C122 66 126 82 124 99") + bobble(104, 57, 24),
    lock("hr", "M33 92 C27 57 48 38 73 38 C97 38 117 57 111 92 C107 80 100 70 88 64 C80 62 70 62 62 64 C52 67 44 74 40 84 C38 90 36 93 33 92 Z") + strands("M42 76 C48 62 62 52 82 49 M58 62 C66 55 80 51 94 53") + shine("M41 68 C46 56 55 49 66 45")],
  long: [
    lock("hb", "M38 66 C16 84 13 124 19 152 C31 161 113 161 125 152 C131 124 128 84 106 66 Z") + strands("M26 104 C23 122 24 138 28 151 M35 112 C33 128 35 142 39 154 M118 104 C121 122 120 138 116 151 M109 112 C111 128 109 142 105 154"),
    lock("hr", "M28 116 C17 62 43 36 73 36 C102 36 127 62 116 116 C110 119 105 118 101 114 C104 101 105 88 101 74 C94 74 87 70 82 62 C76 70 66 72 60 65 C55 71 49 74 43 74 C39 88 40 101 43 114 C39 118 34 119 28 116 Z") + strands("M35 108 C31 94 31 82 35 71 M109 108 C113 94 113 82 109 71 M82 60 C81 53 77 47 71 44 M60 63 C61 56 64 50 71 44") + shine("M37 76 C40 64 47 54 57 48")],
};
const HAIR_SIDE: Record<string, [string, string]> = {
  short: ["", lock("hr", "M33 99 C24 60 46 36 77 38 C102 40 118 56 113 77 C107 69 98 71 90 63 C86 73 76 73 71 65 C66 74 60 76 58 85 C56 94 52 102 45 105 C38 106 34 103 33 99 Z") + strands("M88 47 C91 52 92 57 90 62 M68 46 C66 53 68 59 71 64 M41 92 C40 82 43 74 48 68") + shine("M40 68 C45 56 53 48 64 44")],
  crop: ["", lock("hr", "M33 95 C26 60 46 39 75 41 C99 42 115 57 112 75 C106 68 98 63 88 62 C74 60 60 63 52 70 C46 77 43 87 42 97 C39 100 35 99 33 95 Z") + strands("M88 48 l2 12 M74 47 l-1 12 M59 51 l-4 12 M42 76 l7 -5") + shine("M41 68 C46 57 54 50 65 47")],
  bob: ["", lock("hr", "M28 115 C18 62 46 35 77 37 C105 39 119 57 115 83 L111 98 C107 88 107 79 103 71 C96 74 90 70 86 63 C80 73 70 73 66 66 C60 73 57 82 57 94 C57 104 55 112 51 118 C43 121 33 121 28 115 Z") + strands("M37 114 C32 96 33 80 40 68 M47 114 C45 100 46 86 52 74 M86 61 C86 54 83 48 77 45 M66 64 C66 57 70 50 77 45") + shine("M38 74 C42 61 50 51 62 45")],
  curls: ["", lock("hr", CURLS_S) + strands(curlLines + " M44 92 q6 -4 7 3") + shine("M37 60 q4 -7 11 -11")],
  pony: [
    lock("hb", "M39 68 C14 70 4 98 11 123 C15 132 26 131 27 122 C25 106 31 91 43 82 Z") + strands("M26 84 C17 97 15 110 18 122") + bobble(35, 76, 150),
    lock("hr", "M33 97 C26 59 47 36 78 38 C101 41 117 56 113 75 C104 66 92 62 80 62 C66 62 55 66 49 74 C44 81 43 91 42 99 C39 102 35 101 33 97 Z") + strands("M42 76 C49 61 64 51 84 49 M52 68 C62 58 76 53 92 55") + shine("M40 68 C45 56 54 48 66 44")],
  long: [
    lock("hb", "M40 60 C18 72 12 112 17 150 C28 158 50 160 64 152 C59 134 57 114 59 96 Z") + strands("M26 96 C22 114 23 134 27 150 M36 106 C34 122 36 138 41 153 M48 116 C47 130 49 142 53 152"),
    lock("hr", "M28 116 C18 62 46 35 77 37 C105 39 119 57 115 83 L111 98 C107 88 107 79 103 71 C96 74 90 70 86 63 C80 73 70 73 66 66 C60 73 57 82 57 94 C57 104 57 112 55 119 C45 121 34 121 28 116 Z") + strands("M37 114 C32 96 33 80 40 68 M47 114 C45 100 46 86 52 74 M86 61 C86 54 83 48 77 45 M66 64 C66 57 70 50 77 45") + shine("M38 74 C42 61 50 51 62 45")],
};

// ---------- hats ----------
const CROWN_D = "M36 54 C32 8 112 6 108 54 Z";
const BRIM = "M14 57 C16 48 42 45 72 45 C102 45 128 48 130 57 C129 65 102 68 72 68 C42 68 15 65 14 57 Z";
const straw = `<g class="h-hat"><g transform="rotate(0 72 55)">
${lit("hc", CROWN_D, "#EBCD87", "#C9A55E", { dx: -5, dy: -1, w: 2.7, inside:
  line("M54 21 q18 -5 36 0 M46 27 q26 -6 52 0", 1.4, "#C7A057") + shape("M30 32 Q72 41 114 32 L114 60 L30 60 Z", "#C2564F", 2) + line("M41 38.5 Q56 41.5 72 41.5", 1.8, "#E7958A") })}
${lit("hb2", BRIM, "#EBCD87", "#C9A55E", { dx: -1, dy: -4, w: 2.7, inside: line("M20 55 Q72 63 124 55 M30 50.5 Q72 57 114 50.5", 1.4, "#C7A057") })}
${line("M26 53 q7 -3 16 -4", 1.8, "#F8E8BE")}</g></g>`;
const beanie = `<g class="h-hat">
${shape("M64 20 C61 12 69 6 75 9 C82 5 90 12 86 20 C89 28 81 33 75 30 C68 33 60 27 64 20 Z", "#EFE5CF", 2.4)}${line("M69 15 q3 2 2 6 M79 14 q-1 4 2 6 M73 25 q3 -2 6 0", 1.5, "#C9B48A")}
${lit("hc", "M30 72 C24 36 50 26 74 26 C98 26 120 38 114 72 Z", "#BE6150", "#94463C", { dx: -5, dy: -2, w: 2.7, inside: line("M44 66 C43 52 47 40 55 32 M58 64 C57 50 60 38 66 29 M74 63 C74 50 74 38 74 28 M89 64 C90 50 88 38 82 29 M103 66 C104 52 100 40 93 32", 1.7, "#94463C") })}
${lit("hb2", "M27 63 C50 55 94 55 117 63 C120 67 119 74 116 78 C92 70 52 70 28 78 C25 74 24 67 27 63 Z", "#AB5445", "#8A4035", { dx: -4, dy: -2, w: 2.7, inside: line("M38 60 l1 14 M50 58 l0 13 M62 56 l0 13 M74 56 l0 13 M86 57 l0 13 M98 58 l0 13 M109 61 l-1 14", 1.7, "#7E3A31") })}</g>`;
/** A small open flower: five petals and an eye. */
const bloom = (x: number, y: number, s: number, turn: number, col: string, deep: string) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})">${[0, 72, 144, 216, 288].map((a) => `<path transform="rotate(${a})" d="M0 -1 C-4.5 -3 -5 -9.5 -1.2 -10.5 L0 -9.3 L1.2 -10.5 C5 -9.5 4.5 -3 0 -1 Z" fill="${col}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"></path><path transform="rotate(${a})" d="M0 -3.5 L0 -6.5" stroke="${deep}" stroke-width="1.3" stroke-linecap="round"></path>`).join("")}<path d="M-3 0 C-3 -3.5 3 -3.8 3.1 0 C3 3.5 -3 3.3 -3 0 Z" fill="#E3B341" stroke="${INK}" stroke-width="1.3"></path></g>`;
const leaf = (x: number, y: number, turn: number, s = 1) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})">${shape("M0 0 C3 -5.5 10 -6 14 -1 C9 4.5 3 4.5 0 0 Z", "#8FB25C", 1.6)}${line("M2 -0.3 L10 -1", 1.1, "#4F7A35")}</g>`;
const crown = `<g class="h-hat">${line("M32 66 C46 45 98 45 112 66", 5.5, INK)}${line("M32 66 C46 45 98 45 112 66", 2.6, "#5E8A3E")}
${leaf(36, 60, -160, 0.95)}${leaf(38, 66, 120, 0.8)}${leaf(54, 50, -120, 0.9)}${leaf(65, 52, 70, 0.75)}${leaf(80, 47, -60, 0.9)}${leaf(93, 56, 60, 0.75)}${leaf(108, 60, -20, 0.95)}${leaf(106, 66, 60, 0.8)}
${bloom(43, 58, 0.86, 10, "#EBA5B8", "#C26B84")}${bloom(101, 58, 0.86, -12, "#A5BCE4", "#6D86BC")}${bloom(57, 51, 0.92, 30, "#F4DB8B", "#C99A3A")}${bloom(87, 51, 0.92, 48, "#EBA5B8", "#C26B84")}${bloom(72, 48, 1.08, 0, "#FBF3E2", "#CDBB94")}</g>`;
export const HATS = { straw, crown, beanie };

// ---------- body ----------
const boot = (x: number, flip: boolean, far = false) => `<g transform="translate(${x} 0)${flip ? " scale(-1 1)" : ""}">${shape("M-7.5 182 L6.5 182 C7 187 9 188 10 192 C10.5 195 9 197 6 197 L-6 197 C-9 197 -10 195 -9.5 191 C-9 187 -8 186 -7.5 182 Z", far ? "#3B2E25" : "#4A392D", 2.2)}${line("M-8.5 193.5 L9 193.5", 1.5, "#2A1F18")}${shape("M-8.5 179 Q-0.5 176.5 7.5 179 L7.5 184 Q-0.5 186 -8.5 184 Z", "#7A6248", 1.9)}${line("M-3 188.5 q3 -1.5 6 0", 1.6, "#8A7156")}</g>`;
const legs = {
  front: `<g class="h-legs"><g class="h-legA">${shape("M55 158 L71.5 158 L70.5 181 L57 181 Z", "#6A5644")}${boot(63, true)}</g><g class="h-legB">${shape("M72.5 158 L89 158 L87 181 L73.5 181 Z", "#5B4A3A")}${boot(81, false)}</g></g>`,
  side: `<g class="h-legs"><g class="h-legA">${shape("M55 158 L71.5 158 L70.5 181 L57 181 Z", "#5B4A3A")}${boot(63, false, true)}</g><g class="h-legB">${shape("M72.5 158 L89 158 L87 181 L73.5 181 Z", "#6A5644")}${boot(80, false)}</g></g>`,
};
const TORSO = "M55 126 Q72 120 89 126 C95 134 98 152 98 168 Q72 178 46 168 C46 152 49 134 55 126 Z";
/** dx moves what is worn on the chest across when turned. */
const torso: Record<Outfit, (dx: number) => string> = {
  apron: (dx) => lit("to", TORSO, "#E00006", "#E00007", { inside:
    `<g transform="translate(${dx} 0)">${line("M60 144 L63 122 M84 144 L81 122", 5.6)}${line("M60 144 L63 122 M84 144 L81 122", 2.6, "#A9834E")}
${lit("ap", "M57 141 Q72 144 87 141 L88 150 C93 157 94 168 93 180 L51 180 C50 168 51 157 56 150 Z", "#DDC08A", "#B99A64", { dx: -5, dy: -2, w: 2.1 })}
${line("M59 145 Q72 148 84 145", 1.2, "#B08E57", 'stroke-dasharray="2.4 2.6"')}${shape("M62 153 L82 153 L81 162 Q72 167 63 162 Z", "#CFAF76", 1.8)}${line("M64.5 156 L79.5 156", 1.2, "#A9834E", 'stroke-dasharray="2.4 2.6"')}</g>` }),
  bee: (dx) => lit("to", TORSO, "#F1E3BC", "#D0BC86", { inside:
    `<g transform="translate(${dx} 0)">${line("M72 128 L72 180", 4.4)}${line("M72 128 L72 180", 1.8, "#D8C48E", 'stroke-dasharray="1.6 1.8"')}${shape("M70 136 h4 v6 h-4 z", "#C9A04A", 1.3)}
${shape("M79 139 L89 139 L89 148 Q84 151 79 148 Z", "#E4D2A0", 1.7)}${line("M79 142 L89 142", 1.4)}</g>${shape("M40 160 Q72 170 104 160 L104 166 Q72 176 40 166 Z", "#B99A5A", 1.8)}` })
    + shape("M54 128 Q72 138 90 128 Q88 121 72 121 Q56 121 54 128 Z", "#E4D2A0", 2.1) + line("M58 128 Q72 135 86 128", 1.3, "#B49C62"),
  cloak: (dx) => lit("to", "M52 126 Q72 119 92 126 C100 138 107 156 108 170 Q90 180 72 177 Q54 180 36 170 C37 156 44 138 52 126 Z", "#E8B650", "#BE8A32", { dx: -5, inside:
    `<g transform="translate(${dx} 0)">${line("M72 130 C73 146 72 162 72 180", 1.9)}${line("M56 150 C54 160 53 168 53 178 M91 150 C93 160 93 168 93 178", 1.7, "#BE8A32")}
${[143, 155, 167].map((y) => `<g transform="translate(0 ${y})">${line("M66 0 L78 0", 1.6)}${shape("M69 -2.6 L75 -2.6 L76 2.6 L68 2.6 Z", "#7A5230", 1.4)}</g>`).join("")}</g>` })
    + shape("M50 128 C50 119 60 117 72 117 C84 117 94 119 94 128 Q84 138 72 134 Q60 138 50 128 Z", "#CB9738", 2.2) + line("M56 127 Q64 132 71 130", 1.5, "#EBC36C"),
};
const SLEEVE: Record<Outfit, [string, string]> = { apron: ["#E00006", "#E00007"], bee: ["#F1E3BC", "#D0BC86"], cloak: ["#E8B650", "#BE8A32"] };
/** A mitten hand round something, thumb over it. */
const hand = (x: number, y: number, turn: number, o: Outfit) => `<g transform="translate(${x} ${y}) rotate(${turn})">${shape("M-6 -3 C-4 -7 4 -7.5 6.3 -3.5 C8 0 7 5 3.5 6.5 C0 7.8 -5 7 -6.5 3.5 C-7.3 1 -7 -1.5 -6 -3 Z", o === "bee" ? "#D9A441" : SKIN, 2.2)}${line("M-2.5 3 q3.5 1.5 6 -1.5", 1.5, o === "bee" ? "#9A6F22" : SKIN2)}</g>`;
/** Shirt cuffs: a turned-back band where the sleeve ends. */
const cuff = (x: number, y: number, turn: number, o: Outfit) => `<g transform="translate(${x} ${y}) rotate(${turn})">${shape("M-6.8 -2.5 Q0 -4 6.8 -2.5 L6.6 2.3 Q0 3.8 -6.6 2.3 Z", SLEEVE[o][o === "bee" ? 1 : 0], 2)}</g>`;

/** The arm that hangs, turning at its shoulder (57,131). */
const restArm = (o: Outfit) => {
  const [c, s] = SLEEVE[o];
  return `<g class="h-larm">${hand(39, 163, 20, o)}${fillP("M60 125 C47 126 38 140 33.5 155 L46 160 C49 152 53 147 60 144 Z", c)}${line("M44 152 C46 146 50 141 55 138", 2.6, s)}${line("M60 125 C47 126 38 140 33.5 155 L46 160 C49 152 53 147 60 144", 2.3)}${cuff(39.6, 158, 21, o)}</g>`;
};
/** The tool arm facing you, bent at the elbow so the hand is at (hx, hy) from the shoulder. */
const bentArm = (o: Outfit, hx: number, hy: number) => {
  const [c, s] = SLEEVE[o], wx = hx - 2.5, wy = hy - 5;
  const d = `M-6 -8.5 C5 -9 ${wx - 1} ${wy - 17} ${wx + 6} ${wy - 2} L${wx - 5} ${wy + 3.5} C${wx - 8} ${wy - 4} ${wx - 11} ${wy - 6} -3 ${Math.min(11, wy - 6)}`;
  return `${fillP(d + " Z", c)}${line(`M${wx - 3.5} ${wy - 4} C${wx - 6} ${wy - 9} ${wx - 9} ${wy - 11} 1 1`, 2.6, s)}${line(d, 2.3)}${cuff(wx + 0.8, wy + 0.8, -28, o)}`;
};
/** The tool arm turned to the side: straight down from the shoulder, so the strike can swing it. */
const straightArm = (o: Outfit) => {
  const [c, s] = SLEEVE[o];
  return `${fillP("M-7.5 0 C-7.5 -9.5 7.5 -9.5 7.5 0 L6.3 18 L-6.3 18 Z", c)}${line("M-3 2 L-3 13", 2.4, s, 'opacity="0.8"')}${line("M-7.3 2 L-6.3 18 L6.3 18 L7.3 2", 2.3)}${cuff(0, 17, 0, o)}`;
};

// ---------- charms, hanging from the belt at (0,0) ----------
const string = line("M0 -5 L0 3", 1.7, "#6A5644");
export const CHARMS = {
  acorn: string + shape("M-5.5 8 C-6 15 -3 19 0 21 C3 19 6 15 5.5 8 Z", "#CE9656", 1.8) + line("M-2.3 11 q-0.8 3.5 0.8 6", 1.5, "#F0CC98") + shape("M-7 8.5 C-7 2.5 -3 1.5 0 1.5 C3 1.5 7 2.5 7 8.5 Q0 11 -7 8.5 Z", "#7A5230", 1.8) + line("M-3.5 4.5 l2 3 M1 3.5 l2 3.5", 1.1, "#A87848"),
  stone: string + shape("M-6.5 9 C-6 4 -1 2.5 3 4 C7.5 6 7.5 13 5 17 C2 20.5 -4 19.5 -6 16 C-7 13.5 -7 11 -6.5 9 Z", "#8EA3A8", 1.8) + line("M-3.5 9.5 q1.5 -3 5 -3", 1.6, "#D3DFDF") + line("M-6 13.5 Q0 11 6 14.5", 1.6, "#C3D0D0") + shape("M-2 3 C-2 0.5 2 0.5 2 3 L2 6 L-2 6 Z", "#6A5644", 1.3),
  sundial: string + shape("M0 2 C5 2 8.2 6 8.2 10.5 C8.2 15.5 4.5 19 0 19 C-4.5 19 -8.2 15.5 -8.2 10.5 C-8.2 6 -5 2 0 2 Z", "#D6AE54", 1.8) + line("M-4.5 7 q2 -2.5 5 -2.6", 1.4, "#F6E0A2") + line("M0 5.5 l0 1.5 M5 10.5 l-1.5 0 M0 15.7 l0 -1.5 M-5 10.5 l1.5 0", 1.2, "#7A5A20") + shape("M0 11 L-4 6.5 L1.5 9 Z", "#7A5A20", 1),
};

// ---------- tools: the hand is at (0,24), the working end points down ----------
/** What better tools have on them: the cord, the collar, the edge, and a glint on the best. */
const TRIM = {
  common: { cord: "", hi: "", collar: "", edge: "" },
  uncommon: { cord: "#5E7D3C", hi: "#A9C878", collar: "#8DB86A", edge: "" },
  rare: { cord: "#456F92", hi: "#9CC2E2", collar: "#D3DDE1", edge: "#EAF1F4" },
  heirloom: { cord: "#7A2E3A", hi: "#D98A7E", collar: "#F0C552", edge: "#F7D667" },
} as const;
const glint = (x: number, y: number) => `<path class="t-glint" d="M${x} ${y - 6} L${x + 1.4} ${y - 1.4} L${x + 6} ${y} L${x + 1.4} ${y + 1.4} L${x} ${y + 6} L${x - 1.4} ${y + 1.4} L${x - 6} ${y} L${x - 1.4} ${y - 1.4} Z" fill="#FFF6D6"></path>`;
/** Cord wound round a handle, from y0 down. */
const cord = (r: Rarity, y0: number, n: number, w: number) => !TRIM[r].cord ? "" : Array.from({ length: n }, (_, i) => line(`M${-w} ${y0 + i * 3.6 + 1.2} L${w} ${y0 + i * 3.6 - 1.2}`, 3, TRIM[r].cord) + line(`M${-w + 1} ${y0 + i * 3.6 + 0.2} L${w - 1.6} ${y0 + i * 3.6 - 1.4}`, 0.9, TRIM[r].hi)).join("");

/** What each region's tools are made of: shade, body, light side, shine. In the order of REGIONS. */
const METALS = [
  { d: "#8E5A2C", m: "#B87A40", l: "#E0A66C", h: "#FBE3C4" }, // copper
  { d: "#6B4826", m: "#8F6335", l: "#B88750", h: "#E2BC88" }, // oak
  { d: "#5A666C", m: "#7C898F", l: "#A6B2B4", h: "#D8E0DF" }, // river stone
  { d: "#552C3B", m: "#7B4254", l: "#A66678", h: "#DDA5B1" }, // bramble wood
  { d: "#38424F", m: "#525F70", l: "#76869A", h: "#B3C0CF" }, // slate
  { d: "#77702F", m: "#A0974A", l: "#CBC26E", h: "#EFE9AE" }, // reed
  { d: "#5A8BA6", m: "#8CBDD2", l: "#BFE1EC", h: "#F0FAFD" }, // frost glass
  { d: "#4F8D78", m: "#82BFA9", l: "#B4E2D0", h: "#EFFCF5" }, // glass
];
const metal = (region = 0) => METALS[region] ?? METALS[METALS.length - 1];
/** A few marks on the working end, so stone reads as stone and wood as wood. */
function texture(region = 0, x: number, y: number, k: number): string {
  const M = metal(region), g = (s: string) => `<g transform="translate(${x} ${y}) scale(${k})">${s}</g>`;
  const dot = (cx: number, cy: number, r: number, c: string) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}"></circle>`;
  if (region === 1) return g(line("M-5 -4 q3 3 1 9 M4 -7 q-2 5 1 11", 1.2, M.d));
  if (region === 2) return g(dot(-5, 0, 1.1, M.d) + dot(-2, 6, 0.9, M.d) + dot(5, -4, 1.2, M.h) + dot(4, 4, 0.9, M.h) + dot(-3, -6, 0.9, M.h));
  if (region === 3) return g(fillP("M-7 -4 L-2.5 -6.5 L-4 -1.5 Z M3 5 L7.5 2.5 L6 7.5 Z M3 -6 L7 -7 L5.5 -3 Z", M.d));
  if (region === 4) return g(line("M-7 -2 L-2 -4 M-4 5 L4 1.5 M3 -5 L7 -6.5", 1.2, M.d));
  if (region === 5) return g(line("M-8 -4 Q0 -2 8 -4 M-7 3.5 Q0 5.5 7 3.5", 1.3, M.d));
  if (region === 6) return g(line("M4 -7 L4 1 M0.6 -5 L7.4 -1 M7.4 -5 L0.6 -1", 1.1, "#FFFFFF"));
  if (region >= 7) return g(line("M-6 4 L1 -7 M-1 6 L6 -5", 1.6, "#FFFFFF"));
  return "";
}

export const TOOLS: Record<"trowel" | "shears" | "hoe" | "can", (r: Rarity, region?: number) => string> = {
  trowel: (r, region) => {
    const M = metal(region);
    const t = TRIM[r], blade = "M0 46 C6 46 11 49 11.5 55 C12 66 6.5 77 0 84 C-6.5 77 -12 66 -11.5 55 C-11 49 -6 46 0 46 Z";
    return shape("M-4 11 C-4.5 7 4.5 7 4 11 L3.6 38 L-3.6 38 Z", "#A8744A", 2) + line("M-1.6 12 L-1.4 35", 1.7, "#D2A070") + cord(r, 12, 7, 3.2)
      + line("M0 39 L0 49", 6.4) + line("M0 39 L0 49", 3, M.m)
      + shape("M-4.6 34.5 L4.6 34.5 L4.2 40 L-4.2 40 Z", t.collar || M.d, 1.8)
      + `<path d="${blade}" fill="${M.m}"></path><path d="M0 46 C-6 46 -11 49 -11.5 55 C-12 66 -6.5 77 0 84 Z" fill="${M.l}"></path>${line("M0 50 L0 74", 1.5, M.d)}${line("M-7.5 54 C-8 61 -6.5 67 -4 72", 2.2, M.h)}`
      + (t.edge ? line("M0 78 C5 71.5 8.7 63 8.3 55.5 C8 51 4.5 49 0 49 C-4.5 49 -8 51 -8.3 55.5 C-8.7 63 -5 71.5 0 78", 1.7, t.edge) : "") + (r === "heirloom" ? "" : texture(region, 0, 62, 1)) + line(blade, 2.2)
      + (r === "heirloom" ? fillP("M0 70 C4 64 3.6 58.5 0 54 C-3.6 58.5 -4 64 0 70 Z", "#8A4F22") + line("M0 68 L0 58", 0.9, "#F7D667") + glint(8, 52) : "");
  },
  shears: (r, region) => {
    const M = metal(region);
    const t = TRIM[r], grip = t.cord || "#B65A4A", gripHi = t.hi || "#E09A8A";
    const half = (m: number, blade: string) => {
      const X = (x: number) => x * m;
      const b = `M${X(3)} 33 C${X(-5)} 40 ${X(-8.5)} 60 ${X(-6)} 86 C${X(0)} 74 ${X(4)} 56 ${X(4)} 40 Z`, h = `M${X(-1)} 38 C${X(6)} 32 ${X(8.5)} 22 ${X(5.5)} 9`;
      return line(h, 6.8) + line(h, 3.4, grip) + line(`M${X(6.4)} 24 C${X(6.8)} 19 ${X(6.4)} 14 ${X(5.4)} 11`, 1.1, gripHi) + shape(b, blade, 2) + line(`M${X(-4.8)} 48 C${X(-6)} 58 ${X(-6)} 68 ${X(-5)} 76`, 1.7, t.edge || M.h);
    };
    return `<g class="t-bl2">${half(-1, M.m)}</g><g class="t-bl1">${half(1, M.l)}</g>${(region ?? 0) < 6 ? texture(region, 4.4, 60, 0.6) : ""}${shape("M-3.6 37 C-3.6 32.3 3.6 32.3 3.6 37 C3.6 41.5 -3.6 41.5 -3.6 37 Z", t.collar || M.d, 1.7)}${r === "heirloom" ? glint(-6, 54) : ""}`;
  },
  hoe: (r, region) => {
    const M = metal(region);
    // a draw hoe seen from the front: the neck bends over into a blade that is wider than it is tall
    const t = TRIM[r], blade = "M-15.5 77 C-10 74 10 74 15.5 77 L17.5 90.5 C8 93.5 -8 93.5 -17.5 90.5 Z";
    return shape("M-3.2 -28 C-3.2 -31.5 3.2 -31.5 3.2 -28 L3.2 62 L-3.2 62 Z", "#AE7E50", 2) + line("M-1.2 -26 L-1.2 14 M-1.2 36 L-1.2 54", 1.5, "#D8AE7C") + line("M1.2 0 q-1 4 0.6 7", 1, "#7F5832") + cord(r, 12, 7, 2.6)
      + line("M0 62 C0 67 -1 71 0 79", 6.6) + line("M0 62 C0 67 -1 71 0 79", 3, M.m)
      + `<path d="${blade}" fill="${M.m}"></path><path d="M-15.5 77 C-10 74 5 74 11 75.4 L11.5 88 C4 89.6 -8 90 -17.2 88.5 Z" fill="${M.l}"></path>${line("M-11.5 79 Q-3 77 5 77.4", 1.8, M.h)}${line("M-15.5 88.6 C-7 90.8 7 90.8 15.5 88.6", 1.7, t.edge || M.h)}` + texture(region, 0, 83.5, 0.8) + line(blade, 2.2)
      + shape("M-3.4 80 C-3.4 76.5 3.4 76.5 3.4 80 C3.4 83.5 -3.4 83.5 -3.4 80 Z", M.d, 1.5)
      + shape("M-4.4 55 L4.4 55 L4.8 64 Q0 66 -4.8 64 Z", t.collar || M.d, 1.8) + (r === "heirloom" ? glint(14, 76) : "");
  },
  can: (r, region) => {
    const M = metal(region);
    const t = TRIM[r], body = "M-13 31 Q4 27 21 31 L23 58 Q4 65 -15 58 Z";
    return line("M-7 31 C-8 19 14 17 15 30", 6.4) + line("M-7 31 C-8 19 14 17 15 30", 3, M.m)
      + shape("M20 49 L40 27 L45 31 L23 58 Z", M.m, 2) + line("M25 49 L40 32", 1.6, M.h) + shape("M36.5 25.5 C38 21 49 30 46.5 34 C44 36 35 29 36.5 25.5 Z", M.l, 1.8) + line("M41 27.5 l0.2 0.2 M43.5 30 l0.2 0.2", 1.6)
      + `<path d="${body}" fill="${M.m}"></path><path d="M-13 31 Q1 28 14 29.5 L15 61 Q0 63 -15 58 Z" fill="${M.l}"></path>${line("M-8.5 36 L-9.5 54", 2.6, M.h)}`
      + (t.cord ? line("M-13.3 44.5 Q4 50 22 44.5", 4.4, t.cord) + line("M-10 44.5 Q0 47.4 10 47", 1.1, t.hi) : line("M-13.5 44.5 Q4 50 22 44.5", 1.5, M.d)) + (t.edge ? line("M-12 34 Q4 30.5 20.5 34", 2.2, t.edge) : "") + texture(region, 4, 53.5, 0.85) + line(body, 2.2)
      + (r === "heirloom" ? shape("M4 50 C8 53 8 57 4 60 C0 57 0 53 4 50 Z", "#F0C552", 1.2) + glint(17, 38) : "");
  },
};
export type Tool = keyof typeof TOOLS;

/** How each tool is held when facing you: the hand from the shoulder, and the tool's turn in it. */
const HOLD: Record<Tool, { hand: [number, number]; turn: number; size: number; up?: number }> = {
  trowel: { hand: [17, 27], turn: 208, size: 0.94, up: 22 },
  shears: { hand: [17, 27], turn: 206, size: 0.9, up: 20 },
  hoe: { hand: [25, 21], turn: 186, size: 1, up: 14 },
  can: { hand: [20, 20], turn: 0, size: 0.94, up: 23 },
};

export const SHADOW = '<ellipse class="h-shadow" cx="72" cy="197" rx="37" ry="5" fill="#14110C" opacity="0.28"></ellipse>';

export interface Wear { tool: Tool; toolRarity: Rarity; toolRegion?: number; outfit: Outfit; charm: keyof typeof CHARMS; hat: keyof typeof HATS | "none"; hair: string }

export function gardener(pose: Pose, w: Wear, o: { armClass: string; shadow: boolean }): string {
  const [back, over] = HAIR_FRONT[w.hair] ?? HAIR_FRONT.short;
  const tool = TOOLS[w.tool](w.toolRarity, w.toolRegion), front = pose === "front";
  const headG = `<g class="h-head"><g transform="${HEAD_AT}"><g class="hd-ears">${earL(34) + earR}</g>${head}<g class="hd-face">${face("front")}</g><g class="hd-hair">${over}</g><g class="hd-hat">${w.hat === "none" ? "" : HATS[w.hat]}</g></g></g>`;
  const backHair = back && `<g class="h-head"><g transform="${HEAD_AT}"><g class="hd-back">${back}</g></g></g>`;
  const h = HOLD[w.tool];
  const arm = front
    ? `<g transform="translate(88 133)"><g class="${o.armClass}"><g transform="translate(${h.hand[0]} ${h.hand[1]})"><g class="h-hand"><g transform="rotate(${h.turn}) scale(${h.size}) translate(0 ${-(h.up ?? 24)})">${tool}</g></g></g>${bentArm(w.outfit, h.hand[0], h.hand[1])}${hand(h.hand[0], h.hand[1], -20, w.outfit)}</g></g>`
    : `<g transform="translate(86 135)"><g class="${o.armClass}">${tool}${straightArm(w.outfit)}${hand(0, 24, 0, w.outfit)}</g></g>`;
  return [
    o.shadow ? SHADOW : "", '<g class="h-body">', backHair, legs[pose], restArm(w.outfit), torso[w.outfit](0),
    `<g transform="translate(56 ${w.outfit === "cloak" ? 158 : 156})">${CHARMS[w.charm]}</g>`,
    // the arm is behind the head, so a raised tool never crosses the face
    arm, headG, "</g>",
  ].join("\n");
}

/** An outfit on its own, sleeves and all, for its card. */
export const outfitAlone = (o: Outfit) => {
  const [c, s] = SLEEVE[o];
  const arm = `${fillP("M60 125 C47 126 38 140 33.5 155 L46 160 C49 152 53 147 60 144 Z", c)}${line("M44 152 C46 146 50 141 55 138", 2.6, s)}${line("M60 125 C47 126 38 140 33.5 155 L46 160 C49 152 53 147 60 144", 2.3)}${cuff(39.6, 158, 21, o)}`;
  return `${arm}<g transform="translate(144 0) scale(-1 1)">${arm}</g>${torso[o](0)}`;
};
