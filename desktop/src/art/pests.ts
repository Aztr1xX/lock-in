// Four pests drawn by hand with the gardener's pen: two guardians (200 x 260, feet at y 252) and two
// small pests (180 x 112, feet at y 106, facing left). The other pests are in guardians.ts and parts.ts.
import { CREAM, INK, fillP, line, lit, shape } from "./ink";

const DARK = "#1E1A14";
const soft = (d: string, w: number, col: string, op = 1) => line(d, w, col, op < 1 ? `opacity="${op}"` : "");
const eye = (x: number, y: number, look = -2, white = "#F6EEDC") =>
  `<ellipse cx="${x}" cy="${y}" rx="8" ry="9" fill="${white}" stroke="${INK}" stroke-width="2"></ellipse><circle cx="${x + look}" cy="${y + 1.8}" r="4.6" fill="${DARK}"></circle><circle cx="${x + look - 1.4}" cy="${y - 0.2}" r="1.6" fill="${CREAM}"></circle>`;

/** Wet strands hanging in a row from right to left, each a rounded tip: [left edge, tip depth]. */
const strands = (y: number, tips: [number, number][]) => {
  let out = "", from: number | null = null;
  for (const [x, deep] of tips) {
    if (from === null) { from = x; continue; }
    out += ` C${from - 1} ${deep} ${x + 1} ${deep} ${x} ${y}`;
    from = x;
  }
  return out;
};

// ---------- Blanketweed: a heap of wet pond weed that climbed out, with a lily pad on its head ----------
const WEED = "#7FA04C", WEED2 = "#587A38", WEED3 = "#A3BF68";
const BW_BODY = "M38 232 C28 190 34 138 58 108 C74 86 126 86 142 108 C166 138 172 190 162 232"
  + strands(232, [[162, 0], [144, 262], [128, 252], [106, 264], [88, 250], [68, 263], [54, 252], [38, 258]]) + " Z";
const blanketweed = `<path d="M8 250 C8 240 40 238 60 240 C90 236 140 238 160 240 C184 238 196 244 192 251 C188 259 150 260 100 260 C50 260 10 260 8 250 Z" fill="#4F7C86" opacity="0.55"></path>${soft("M22 251 q10 4 22 3 M158 255 q12 0 20 -4", 2, "#CFE6EA", 0.8)}
<g class="th-body">
<g class="th-armL">${lit("bwa", "M60 138 C36 142 18 160 10 186 C8 196 14 202 19 196 C20 206 28 210 32 200 C34 210 44 210 45 198 C48 184 56 176 66 172 Z", WEED, WEED2, { dx: -3, dy: -3, inside: soft("M50 150 C34 160 24 176 20 194 M56 160 C44 168 36 182 33 198", 2.2, WEED2, 0.8) })}</g>
<g class="th-armR">${lit("bwb", "M140 138 C164 142 182 160 190 186 C192 196 186 202 181 196 C180 206 172 210 168 200 C166 210 156 210 155 198 C152 184 144 176 134 172 Z", WEED, WEED2, { dx: -4, dy: -3, inside: soft("M150 150 C166 160 176 176 180 194 M144 160 C156 168 164 182 167 198", 2.2, WEED2, 0.8) })}</g>
${lit("bwc", BW_BODY, WEED, WEED2, { dx: -9, dy: -4, inside:
    soft("M52 176 C46 200 50 222 47 246 M70 188 C64 208 72 226 62 252 M92 192 C86 212 96 228 88 246 M112 192 C118 214 106 230 116 254 M132 184 C140 206 132 226 138 246 M148 170 C156 194 152 216 154 240", 2.6, WEED2, 0.75)
    + soft("M60 182 C56 206 62 224 55 240 M101 194 C98 214 104 230 98 246 M123 190 C130 210 122 228 127 244", 2.6, WEED3, 0.9) })}
<g class="th-head">
${/* the face looks out from under two curtains of weed */ ""}${fillP("M66 128 C70 108 130 108 136 128 C142 152 134 176 100 177 C66 176 60 152 66 128 Z", "#93B25A")}
<g class="th-eyes">${eye(84, 142)}${eye(117, 142)}</g>
${line("M73 131 Q83 126 93 132 M108 132 Q118 126 128 131", 3, DARK)}
${line("M87 165 Q94 158 101 163 Q107 167 114 162", 2.8, DARK)}
${lit("bwf", "M100 92 C76 88 54 104 46 134 C40 156 42 176 46 186 C52 190 54 184 54 178 C58 188 66 186 66 174 C66 156 68 140 78 128 C88 118 98 112 100 92 Z", WEED3, WEED, { dx: -3, dy: -2, inside: soft("M88 98 C66 110 56 134 54 170 M95 102 C76 116 64 134 62 168", 2.2, WEED2, 0.75) })}
${lit("bwg", "M98 92 C126 88 146 104 154 134 C160 156 158 176 154 186 C148 190 146 184 146 178 C142 188 134 186 134 174 C134 156 132 140 122 128 C112 118 100 112 98 92 Z", WEED3, WEED, { dx: -4, dy: -2, inside: soft("M112 98 C134 110 144 134 146 170 M105 102 C124 116 136 134 138 168", 2.2, WEED2, 0.75) })}
<g class="th-tuft">${lit("bwp", "M98 94 C70 96 48 88 50 78 C52 66 80 60 106 62 C134 64 152 72 150 82 C148 90 128 95 114 94 L104 80 Z", "#5E9A62", "#3E7550", { dx: -2, dy: -4, inside: soft("M104 80 L62 76 M104 80 L84 66 M104 80 L122 67 M104 80 L142 80 M104 80 L78 90", 1.8, "#9CC890", 0.9) })}
${shape("M84 72 C78 62 82 54 88 52 C92 58 94 66 94 73 Z M118 72 C126 62 122 54 116 52 C110 58 108 66 108 73 Z", "#E79DB4", 2)}${shape("M90 73 C84 58 90 48 96 46 C102 52 104 64 102 74 Z M112 73 C118 58 112 48 106 46 C100 52 99 64 101 74 Z", "#F3BFCD", 2)}${shape("M101 75 C92 64 96 50 101 45 C107 50 111 64 101 75 Z", "#FBE1E6", 2)}</g>
</g></g>
${shape("M20 236 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 M174 228 a6.5 6.5 0 1 0 13 0 a6.5 6.5 0 1 0 -13 0 M168 214 a3.4 3.4 0 1 0 6.8 0 a3.4 3.4 0 1 0 -6.8 0", "#BFE0E2", 1.7)}${soft("M22.5 234.5 q1 -2 3 -2 M177 226 q1.4 -2.4 4 -2.4", 1.6, "#FFFFFF")}`;

// ---------- Marsh Mist: fog that rolled off the water, carrying a marsh light ----------
const FOG = "#E3ECE8", FOG2 = "#AFC4C3", FOG3 = "#C9D8D5";
const reed = (x: number, y: number, lean: number) => {
  const tx = x + lean, ty = y;
  return line(`M${x} 246 Q${x} ${ty + 50} ${tx} ${ty}`, 5.4) + line(`M${x} 246 Q${x} ${ty + 50} ${tx} ${ty}`, 2.4, "#7C9A56")
    + `<g transform="translate(${tx} ${ty}) rotate(${lean * 0.9})">${line("M0 0 V-13", 2.2)}${lit(`rd${x}`, "M-5 0 C-6 -10 -6 -22 0 -26 C6 -22 6 -10 5 0 C5 6 -5 6 -5 0 Z", "#9A6A42", "#6E4628", { dx: -2.4, dy: -1, w: 2 })}</g>`.replace("M0 0 V-13", "M0 -20 V-36");
};
const MIST_BODY = "M50 214 C58 184 52 150 54 120 C57 78 84 56 114 57 C138 57 149 44 142 35 C137 28 126 31 128 40 C116 32 122 14 140 16 C164 19 168 48 152 70 C150 74 146 78 144 82 C152 108 146 150 150 178 C152 194 154 206 156 214 Z";
const mist = `<ellipse cx="100" cy="252" rx="82" ry="7" fill="#14110C" opacity="0.18"></ellipse>
${reed(16, 196, -7)}${reed(170, 176, 7)}${reed(182, 204, 6)}
<g class="th-body">
<g class="th-armR">${lit("mb", "M138 128 C158 130 172 144 178 164 C182 174 174 180 169 172 C168 182 158 182 156 172 C150 166 142 164 134 164 Z", FOG, FOG2, { dx: -3, dy: -3 })}</g>
${lit("mc", MIST_BODY, FOG, FOG2, { dx: -8, dy: -3, inside:
    soft("M66 178 C82 190 104 170 122 182 M78 200 C96 208 112 192 138 202", 5, FOG3) + soft("M138 23 C152 26 156 44 145 60", 3, "#FFFFFF", 0.9) + soft("M66 112 C68 92 80 76 96 70", 5, "#FFFFFF", 0.85) })}
<g class="th-head">
<g class="th-eyes">${eye(80, 112)}${eye(113, 112)}
${/* heavy lids, a slow sort of trouble */ ""}${fillP("M71 110 C70 100 90 100 89 110 Z M104 110 C103 100 123 100 122 110 Z", FOG3)}${line("M71 110 H89 M104 110 H122", 2.4)}</g>
${line("M69 97 Q78 90 89 95 M104 95 Q115 90 124 97", 2.8, DARK)}
<path d="M96 130 C102 130 104 135 103 141 C102 147 91 147 90 141 C89 135 91 130 96 130 Z" fill="${DARK}"></path>
<ellipse cx="68" cy="129" rx="6" ry="3.4" fill="#8FB0B4" opacity="0.6"></ellipse><ellipse cx="124" cy="129" rx="6" ry="3.4" fill="#8FB0B4" opacity="0.6"></ellipse></g>
${lit("mf", "M24 248 C6 248 6 226 22 224 C20 208 40 202 50 212 C56 198 78 196 84 210 C94 200 114 202 118 214 C126 202 146 202 150 214 C162 206 178 214 174 226 C192 228 192 248 176 248 Z", FOG, FOG2, { dx: -4, dy: -5, inside:
    soft("M34 236 C46 226 58 240 50 242 M84 234 C96 222 112 232 104 240 C98 244 94 236 100 234 M138 236 C146 226 162 232 156 240", 2.6, FOG2) })}
<g class="th-armL"><circle cx="26" cy="140" r="23" fill="#F6E08A" opacity="0.28"></circle><circle cx="26" cy="141" r="15" fill="#F9E9A6" opacity="0.4"></circle>
${lit("ma", "M62 134 C48 138 40 148 36 158 C28 154 18 158 20 166 C22 172 30 170 32 172 C44 180 58 176 66 166 Z", FOG, FOG2, { dx: -2, dy: -3 })}${line("M64 139 Q63 150 66.5 161", 5, FOG)}
${lit("ml", "M27 118 C30 128 40 134 38 146 C36 157 17 157 15 146 C14 138 20 136 20 130 C23 130 26 126 27 118 Z", "#FBE58C", "#EDB64A", { dx: -2, dy: -2, w: 2.2, inside: fillP("M27 136 C29 141 33 144 31 149 C29 154 22 153 22 148 C22 143 26 142 27 136 Z", "#FFFBE6") })}</g>
</g>`;

// ---------- Frost: a hunched little beast with ice for spines, breathing on the leaves ----------
const ICE = "#C6DFEE", ICE2 = "#7FA6C6", ICE3 = "#EFF8FC", FUR = "#A9C6DC", FUR2 = "#7597B6";
/** An icicle spine growing from (x, y), leaning a degrees from straight up. */
const spine = (x: number, y: number, a: number, len: number, w: number) => {
  const h = w / 2, s = -len * 0.66;
  return `<g transform="translate(${x} ${y}) rotate(${a})">${fillP(`M${-h} 0 L${-h * 1.1} ${s} L0 ${-len} L${h * 1.1} ${s} L${h} 0 Z`, ICE)}${fillP(`M${h * 0.15} 0 L${h * 0.15} ${s * 0.94} L0 ${-len} L${h * 1.1} ${s} L${h} 0 Z`, ICE2)}${line(`M${-h * 0.6} -4 V${s * 0.92}`, 1.6, ICE3)}${line(`M${-h} 0 L${-h * 1.1} ${s} L0 ${-len} L${h * 1.1} ${s} L${h} 0`, 2)}</g>`;
};
const frost = `<g class="r-body"><path d="M22 105 C40 99 140 98 164 104 C172 108 150 111 96 111 C44 111 12 110 22 105 Z" fill="#EAF5FA" opacity="0.75"></path><ellipse cx="96" cy="106" rx="58" ry="4" fill="#14110C" opacity="0.2"></ellipse>
${spine(144, 92, 72, 34, 14)}${spine(136, 78, 50, 42, 15)}${spine(120, 66, 28, 48, 16)}${spine(100, 60, 6, 50, 16)}${spine(80, 58, -16, 40, 14)}
${shape("M72 62 C84 50 104 52 118 64 C132 74 142 86 146 98 L90 98 Z", FUR2, 2)}${spine(134, 92, 58, 30, 13)}${spine(122, 80, 36, 34, 14)}${spine(104, 72, 12, 36, 14)}${spine(86, 66, -8, 30, 12)}
${shape("M58 96 h14 v7 q0 4 -4 4 h-10 q-6 0 -5 -5 Z M112 96 h14 v7 q0 4 -4 4 h-10 q-6 0 -5 -5 Z", FUR2, 2)}
${lit("fr", "M34 82 C30 66 48 52 70 54 C82 54 90 60 94 68 L102 66 L104 76 L114 75 L116 85 L128 85 L130 94 L142 97 C138 103 128 103 120 102 L112 106 L104 101 L94 106 L86 101 L76 106 L68 101 C52 102 37 96 34 82 Z", FUR, FUR2, { dx: -3, dy: -4, inside: soft("M86 90 l6 3 M104 90 l6 3 M94 82 l6 3", 2, ICE3, 0.9) })}
<g class="r-head">
${fillP("M40 78 C40 68 54 62 68 64 C80 66 84 78 80 88 C74 98 48 98 42 88 Z", "#E2EFF7")}
${shape("M66 56 C66 46 74 42 80 46 C82 52 78 60 72 60 Z", FUR, 2)}
<g class="r-eyes"><ellipse cx="50" cy="77" rx="3.6" ry="4.6" fill="${DARK}"></ellipse><ellipse cx="66" cy="77" rx="3.8" ry="4.8" fill="${DARK}"></ellipse><circle cx="48.9" cy="75.2" r="1.3" fill="${CREAM}"></circle><circle cx="64.8" cy="75.2" r="1.3" fill="${CREAM}"></circle></g>
<path class="r-brow" d="M43 67.5 L54 71.5 M61 71.5 L73 67" stroke="${DARK}" stroke-width="2.6" fill="none" stroke-linecap="round"></path>
<path class="r-frown" d="M51 90 Q56 85.5 62 89.5" stroke="${DARK}" stroke-width="2.3" fill="none" stroke-linecap="round"></path>
${shape("M32 81 C32 77 38 76 41 79 C42 83 38 86 35 85 C33 84 32 83 32 81 Z", "#5B7FA2", 1.9)}
<ellipse cx="74" cy="86" rx="4.4" ry="2.6" fill="#7FA6D6" opacity="0.55"></ellipse></g>
${shape("M4 101 C8 90 20 88 30 96 C26 106 12 108 4 101 Z", "#8FB59A", 1.9)}${line("M4 101 C12 98 20 97 27 97", 1.5)}${soft("M9 95 l3 3 M15 92 l2 4 M22 92.5 l0 3.5", 1.8, ICE3)}
${soft("M27 88 C21 87 20 81 15 82 M25 81 C20 79 19 74 13 75", 2.4, "#F4FAFD", 0.95)}</g>`;

// ---------- Bindweed: the real white trumpet flower, choking a garden cane ----------
const VINE = "#7E9F4E", VINE2 = "#54753A";
const vine = (d: string, w = 5) => line(d, w + 3.6) + line(d, w, VINE) + line(d, w * 0.32, "#A9C474", `transform="translate(-0.9 -0.7)"`);
/** Bindweed's arrowhead leaf, stalk end at (0, 0), pointing up. */
const arrowLeaf = (id: string, x: number, y: number, a: number, s = 1) =>
  `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${lit(id, "M0 -3 C-4 4 -10 7 -15 4 C-14 -8 -8 -22 0 -31 C8 -22 14 -8 15 4 C10 7 4 4 0 -3 Z", "#92B45C", VINE2, { dx: -2.4, dy: -1.6, w: 2.1, inside: soft("M0 -3 V-24 M0 -10 L-7 -4 M0 -10 L7 -4", 1.4, VINE2, 0.9) })}</g>`;
const CANE = "M127 108 L134 8 L140 8.4 L134 108 Z";
const bindweed = `<ellipse cx="104" cy="106" rx="66" ry="5" fill="#14110C" opacity="0.24"></ellipse>
${vine("M126 98 C146 92 150 78 137 74", 5)}${vine("M129 62 C150 60 152 44 139 42", 4.6)}
${lit("bc", CANE, "#D9B878", "#A8824C", { dx: -2.4, dy: 0, w: 2, inside: line("M126 78 h12 M129 42 h12", 1.8, "#8A683A") })}
${vine("M148 106 C160 104 168 96 163 87 C159 82 152 86 156 91", 3.6)}
${vine("M104 106 C104 98 114 98 126 98", 5)}${vine("M137 74 C126 70 122 66 129 62", 5)}${vine("M139 42 C126 40 120 48 108 49 C102 50 98 50 94 50", 4.6)}
${arrowLeaf("b1", 148, 62, 64, 0.8)}${arrowLeaf("b2", 116, 84, -58, 0.86)}${arrowLeaf("b3", 143, 97, 100, 0.72)}
<g transform="translate(139 30) rotate(24)">${vine("M0 12 C-1 6 0 4 0 0", 3)}${lit("bb", "M-5 0 C-8 -8 -4 -18 1 -23 C6 -17 8 -8 5 0 Z", "#F3D3D8", "#D79BA8", { dx: -2, dy: -1, w: 2, inside: soft("M-4 -3 C0 -6 4 -10 4 -16 M-5 -9 C-2 -11 1 -15 1 -19", 1.4, "#C07C8E") })}${shape("M-6 1 C-6 -5 -2 -5 0 -2 C2 -5 6 -5 6 1 C3 4 -3 4 -6 1 Z", VINE, 1.8)}</g>
${vine("M96 106 C78 108 58 98 42 102 C32 104 26 98 30 93", 3.8)}${arrowLeaf("b4", 62, 101, -20, 0.62)}
<g class="r-head">
${lit("bt", "M66 24 C80 30 92 42 103 47 C106 50 105 54 102 56 C92 60 82 72 70 78 Z", "#F1E3DF", "#CFA9AE", { dx: -2, dy: -4, w: 2.2 })}
${shape("M96 41 C102 40 109 45 110 50 C109 56 102 61 96 60 C99 54 99 47 96 41 Z", VINE, 2)}
${lit("bh", "M57 12 C66 10 74 15 78 23 C86 26 91 35 89 44 C94 53 91 64 83 69 C79 79 68 84 58 81 C49 86 37 82 33 73 C24 69 20 58 24 49 C20 39 25 28 34 25 C38 15 48 10 57 12 Z", "#FCF5EE", "#E3C3C6", { dx: -3, dy: -4, w: 2.4, inside:
    fillP("M57 47 L52 8 L62 8 Z M57 47 L92 30 L95 40 Z M57 47 L84 78 L76 85 Z M57 47 L38 86 L29 79 Z M57 47 L19 39 L23 29 Z", "#EFBFC9", 'opacity="0.75"') + fillP("M57 27 C70 27 78 37 77 49 C76 62 68 69 57 69 C45 69 37 61 37 48 C37 36 45 27 57 27 Z", "#FFFBF3") })}
<g class="r-eyes"><ellipse cx="47" cy="48" rx="3.6" ry="4.6" fill="${DARK}"></ellipse><ellipse cx="63" cy="48" rx="3.8" ry="4.8" fill="${DARK}"></ellipse><circle cx="45.9" cy="46.2" r="1.3" fill="${CREAM}"></circle><circle cx="61.8" cy="46.2" r="1.3" fill="${CREAM}"></circle></g>
<path class="r-brow" d="M39.5 38 L51 42.5 M58.5 42.5 L70.5 37.5" stroke="${DARK}" stroke-width="2.7" fill="none" stroke-linecap="round"></path>
<path class="r-frown" d="M48.5 61.5 Q54 56.5 60.5 61" stroke="${DARK}" stroke-width="2.4" fill="none" stroke-linecap="round"></path>
<ellipse cx="40.5" cy="56.5" rx="3.8" ry="2.4" fill="#E58E98" opacity="0.6"></ellipse><ellipse cx="70.5" cy="56.5" rx="3.8" ry="2.4" fill="#E58E98" opacity="0.6"></ellipse>
</g>`;

export const NEW_GUARDIANS: Record<string, string> = { blanketweed, mist };
export const NEW_RAIDERS: Record<string, string> = { bindweed, frost };
