// Four pests drawn by hand with the gardener's pen: two guardians (200 x 260, feet at y 252) and two
// small pests (180 x 112, feet at y 106, facing left). The other pests are in guardians.ts and parts.ts.
import { bumps, CREAM, INK, fillP, line, lit, shape } from "./ink";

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


// ---------- the six bosses and the pigeon, redrawn: one big shape each, the face in the body ----------
const P2 = (n: number) => Math.round(n * 10) / 10;
/** A closed ring of points round (cx, cy) with spikes that lean clockwise. */
const spiky = (cx: number, cy: number, rx: number, ry: number, n: number, out: number, lean: number, a0 = 0) => {
  let d = "";
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * Math.PI * 2, b = a + (Math.PI * 2) / n, m = (a + b) / 2 + lean * Math.sign(Math.cos((a + b) / 2) || 1);
    const p = (t: number, k: number) => `${P2(cx + Math.cos(t) * (rx + k))} ${P2(cy + Math.sin(t) * (ry + k))}`;
    if (!i) d += `M${p(a, 0)}`;
    d += ` Q${p(a + (m - a) * 0.4, out * 0.25)} ${p(m, out)} Q${p(b - (b - m) * 0.4, out * 0.25)} ${p(b, 0)}`;
  }
  return d + " Z";
};
const ground = (rx: number, x = 100, op = 0.26) => `<ellipse cx="${x}" cy="252" rx="${rx}" ry="7.5" fill="#14110C" opacity="${op}"></ellipse>`;
const cross = (l: number, r: number, y: number) => line(`M${l - 13} ${y - 15} L${l + 9} ${y - 7} M${r + 13} ${y - 15} L${r - 9} ${y - 7}`, 3.4, DARK);
const cheeks = (l: number, r: number, y: number, c: string) => `<ellipse cx="${l}" cy="${y}" rx="6.5" ry="3.8" fill="${c}" opacity="0.6"></ellipse><ellipse cx="${r}" cy="${y}" rx="6.5" ry="3.8" fill="${c}" opacity="0.6"></ellipse>`;

// Great Thistle: the flower head itself, on a short stalk, with two jagged leaves for arms
const TH = "#8FB07A", TH2 = "#5D8058", TH3 = "#B9D19C";
const jag = "M0 0 C6 -10 16 -16 26 -17 L27 -29 L37 -21 C44 -25 52 -28 59 -29 L63 -42 L71 -31 C79 -34 86 -39 92 -47 C93 -34 90 -23 83 -14 L91 -7 L78 -5 C71 2 63 6 55 8 L57 19 L46 11 C36 14 25 14 16 12 L13 21 L7 11 C2 8 0 4 0 0 Z";
const thLeaf = (id: string, x: number, y: number, a: number, flip = false, s = 0.8) => `<g transform="translate(${x} ${y}) ${flip ? "scale(-1 1) " : ""}rotate(${a}) scale(${s})">${lit(id, jag, TH, TH2, { dx: -2, dy: -5, w: 2.8, inside: soft("M3 2 C28 -4 58 -14 88 -40 M30 -6 L28 -18 M58 -17 L62 -30 M50 -11 L50 5 M74 -26 L82 -12", 2.4, TH3) })}</g>`;
const floret = (a: number, l: number, w: number, c: string, i: number) => `<g transform="translate(100 118) rotate(${a})">${shape(`M${-w} 0 C${-w * 1.5} ${-l * 0.5} ${-w * 1.3} ${-l * 0.8} ${-w * 0.7} ${-l * 0.9} L${-w * 0.25} ${-l * 0.82} L0 ${-l} L${w * 0.4} ${-l * 0.82} L${w * 0.9} ${-l * 0.9} C${w * 1.3} ${-l * 0.7} ${w * 1.4} ${-l * 0.5} ${w} 0 Z`, c, 2.1)}${i % 2 ? soft(`M0 -${l * 0.45} V-${l * 0.76}`, 1.8, "#E3B8E6", 0.9) : ""}</g>`;
const scale = (x: number, y: number, s: number, c = TH3) => `<g transform="translate(${x} ${y}) scale(${s})">${shape("M-9 -6 C-9 2 -5 8 0 15 C5 8 9 2 9 -6 C4 -9 -4 -9 -9 -6 Z", c, 1.7)}${soft("M0 -4 V7", 1.6, TH2)}</g>`;
const thistle = `${ground(66)}
<g class="th-body">
${line("M88 238 C80 246 70 248 60 251 M100 240 C99 247 97 250 92 253 M112 238 C120 246 130 248 140 251", 7.6)}${line("M88 238 C80 246 70 248 60 251 M100 240 C99 247 97 250 92 253 M112 238 C120 246 130 248 140 251", 3.8, "#8A6E48")}
${lit("tha", "M88 206 L112 206 L116 244 C108 248 92 248 84 244 Z", TH, TH2, { dx: -6, dy: 0 })}
${thLeaf("thd", 92, 236, 6, false, 0.52)}${thLeaf("the", 108, 236, 6, true, 0.52)}
<g class="th-armR">${thLeaf("thb", 146, 182, -14)}</g><g class="th-armL">${thLeaf("thc", 54, 182, -14, true)}</g>
<g class="th-head">
<g class="th-tuft">${[-66, 66, -50, 50, -34, 34, -18, 18, 0].map((a, i) => floret(a, 92 - Math.abs(a) * 0.3, 11, ["#8A4F9C", "#8A4F9C", "#A565B4", "#A565B4", "#8A4F9C", "#8A4F9C", "#B97AC6", "#B97AC6", "#A565B4"][i], i)).join("")}</g>
${lit("thf", spiky(100, 158, 54, 50, 22, 11, 0.05, 0.1), TH, TH2, { dx: -7, dy: -5, w: 2.4, inside: soft("M62 134 C68 122 80 114 92 112", 5, TH3, 0.9) })}
${[[68, 122], [84, 115], [100, 113], [116, 115], [132, 122]].map(([x, y]) => scale(x, y, 0.92)).join("")}
${[[76, 192], [92, 197], [108, 197], [124, 192]].map(([x, y]) => scale(x, y, 0.86, "#A3C088")).join("")}
<g class="th-eyes">${eye(80, 156)}${eye(116, 156)}</g>${cross(80, 116, 156)}
${line("M86 180 Q98 171 110 180", 3, DARK)}${shape("M90 177.6 l3 5.4 l3.4 -7 Z M106 177.6 l-3 5.4 l-3.4 -7 Z", CREAM, 1.3)}
${cheeks(65, 131, 171, "#D98A78")}
</g></g>`;

// Codling Moth Queen: a plump moth in a fur collar, with the apple she came for
const MO = "#C9AE86", MO2 = "#94775A", MO3 = "#E4D2AE";
const WING = "M0 0 C-14 -34 -48 -56 -76 -46 C-94 -38 -92 -8 -78 12 C-70 24 -76 30 -74 42 C-70 62 -44 66 -26 54 C-10 44 -2 24 0 0 Z";
const wing = (id: string, x: number, flip: boolean) => `<g transform="translate(${x} 152)${flip ? " scale(-1 1)" : ""}">${lit(id, WING, "#B3926C", "#87694D", { dx: flip ? 4 : -4, dy: -4, w: 2.5, inside:
  soft("M-84 -20 C-70 -32 -46 -30 -30 -14 M-80 -4 C-64 -14 -46 -12 -34 0", 4, "#D7BF97") + soft("M-70 46 C-56 54 -38 50 -26 38", 3.6, "#D7BF97")
  + shape("M-58 14 C-70 14 -72 30 -60 34 C-46 38 -40 24 -46 18 C-49 15 -53 14 -58 14 Z", "#5A4232", 2) + shape("M-58 19 C-64 20 -64 29 -58 30 C-51 31 -48 25 -51 21 C-53 19 -55 19 -58 19 Z", "#D9A03E", 1.4) })}</g>`;
const plume = (x: number, flip: boolean) => `<g transform="translate(${x} 88)${flip ? " scale(-1 1)" : ""}">${line("M0 0 C-6 -20 -18 -34 -36 -40", 2.6)}${line("M-5 -13 l-12 1 M-10 -21 l-13 0 M-17 -28 l-12 -1 M-7 -17 l1 -12 M-13 -25 l2 -12 M-22 -33 l3 -10 M-30 -38 l2 -7", 2.2)}</g>`;
const moth = `${ground(58)}
<g class="th-body"><g class="th-armL">${wing("mwa", 78, false)}</g><g class="th-armR">${wing("mwb", 122, true)}</g>
${shape("M78 238 h16 v8 q0 5 -5 5 h-11 q-7 0 -6 -6 Z M106 238 h16 l6 7 q1 6 -6 6 h-11 q-5 0 -5 -5 Z", "#6B5140", 2.2)}
${lit("mq", "M100 118 C134 118 146 152 144 186 C142 222 124 244 100 244 C76 244 58 222 56 186 C54 152 66 118 100 118 Z", MO, MO2, { dx: -7, dy: -3, w: 2.5, inside: soft("M52 200 C72 212 124 212 148 198 M56 219 C76 230 122 230 144 217 M70 236 C86 243 114 243 130 236", 4.4, MO2, 0.75) })}
<g class="th-head"><g class="th-tuft">${plume(82, false)}${plume(118, true)}</g>
${lit("mh", "M100 80 C130 80 146 100 145 124 C144 150 124 162 100 162 C76 162 56 150 55 124 C54 100 70 80 100 80 Z", MO3, "#BFA47C", { dx: -5, dy: -4, w: 2.5 })}
<g class="th-eyes">${eye(82, 122)}${eye(116, 122)}</g>${cross(82, 116, 122)}
${line("M88 145 Q99 137 110 145", 3, DARK)}${cheeks(66, 133, 137, "#D98A78")}
<g transform="rotate(-7 100 84)">${lit("mk", "M74 86 L70 58 L85 70 L99 50 L113 70 L128 58 L124 86 C110 91 88 91 74 86 Z", "#EBC04E", "#BF8E2C", { dx: -3, dy: -2, w: 2.4, inside: soft("M77 80 C90 84 108 84 121 80", 2, "#F8E3A0") })}${shape("M95 73 C95 68 103 68 103 73 C103 78 95 78 95 73 Z", "#CF5E63", 1.6)}</g></g>
${lit("mr", "M52 158 C50 148 62 144 68 150 C74 143 84 145 87 151 C93 145 105 145 110 151 C115 144 127 144 131 150 C139 144 150 149 147 159 C151 168 141 176 133 172 C127 180 116 179 111 173 C105 181 94 181 89 173 C83 180 72 179 67 172 C58 176 48 168 52 158 Z", "#F3E8CE", "#D2BD95", { dx: -3, dy: -4, w: 2.4, inside: soft("M72 158 q4 6 3 9 M98 159 q3 6 2 10 M124 158 q2 6 0 9", 2, "#C9B28A") })}
${lit("ma2", "M84 200 C82 188 94 184 102 189 C112 183 124 190 122 203 C120 217 110 223 102 220 C94 223 85 215 84 200 Z", "#D4604F", "#A23F3A", { dx: -3, dy: -3, w: 2.4, inside: soft("M89 198 q1 -6 6 -7", 2.6, "#F0A08C") })}${shape("M122 193 C115 192 112 197 115 201 C110 203 111 210 117 211 C122 208 124 198 122 193 Z", "#F6E8C4", 1.9)}${line("M102 189 C102 184 104 181 108 179", 2.6)}${shape("M103 185 C97 178 90 179 87 183 C92 188 98 188 103 185 Z", "#7FA04C", 1.8)}
${shape("M76 204 C72 198 78 192 84 195 C90 198 89 206 84 208 C80 209 78 208 76 204 Z M127 212 C131 207 126 200 120 203 C115 206 116 213 120 215 C124 216 125 215 127 212 Z", MO2, 2.1)}
</g>`;

// Old Briar: a squat old stump that never stopped growing, thorny canes for hair and a beard of leaves
const BK = "#A67C52", BK2 = "#75523A", BK3 = "#C9A377";
const cane = (d: string, thorns: [number, number, number][]) => line(d, 8.6) + line(d, 5, "#7E9650") + line(d, 1.5, "#B3C87E", 'transform="translate(-1 -0.8)"') + thorns.map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})">${shape("M-3.6 0 L0.4 -9 L3.6 0 Z", "#D9C39A", 1.7)}</g>`).join("");
const berry = (x: number, y: number, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${[[-4, -3], [4, -3], [0, -6], [-5, 3], [5, 3], [0, 1], [0, 7]].map(([a, b], i) => `<circle cx="${a}" cy="${b}" r="4.3" fill="${i % 2 ? "#6D3352" : "#874264"}" stroke="${INK}" stroke-width="1.5"></circle>`).join("")}<circle cx="-5" cy="-4.4" r="1.2" fill="#E3B4CC"></circle><circle cx="-1" cy="-0.6" r="1.2" fill="#E3B4CC"></circle></g>`;
const oval = (x: number, y: number, a: number, s: number, c = "#8FB25C") => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${shape("M0 0 C-9 -5 -11 -17 0 -27 C11 -17 9 -5 0 0 Z", c, 2)}${soft("M0 -2 V-21 M0 -9 l-5 -4 M0 -9 l5 -4", 1.5, "#56763A")}</g>`;
const rose = (x: number, y: number, s: number) => `<g transform="translate(${x} ${y}) scale(${s})">${shape("M0 -13 C8 -17 15 -10 13 -2 C18 6 11 14 3 12 C-3 18 -13 14 -12 6 C-18 0 -14 -10 -6 -10 C-5 -12 -2 -14 0 -13 Z", "#D77C93", 2.2)}${line("M-5 -2 C-5 -8 5 -8 5 -1 C5 5 -3 5 -3 0 M-10 4 C-6 10 4 10 8 3 M9 -6 C12 -2 11 2 8 3", 1.7, "#97465F")}</g>`;
const briar = `${ground(82)}
<g class="th-body">
<g class="th-tuft">${cane("M74 122 C66 92 44 74 22 88 C12 95 10 108 16 118", [[56, 87, -30], [36, 82, -8], [17, 96, -70]])}${cane("M128 122 C136 88 158 72 180 88 C190 96 191 110 185 120", [[145, 88, 30], [166, 80, 8], [186, 98, 70]])}${cane("M98 120 C92 88 98 58 122 50 C138 46 148 54 146 66", [[94, 92, -80], [101, 68, -50], [124, 49.6, 0]])}
${berry(16, 124, 0.95)}${berry(186, 127, 0.95)}${rose(146, 70, 1)}${oval(60, 88, 200, 0.66)}${oval(160, 80, 150, 0.66)}${oval(108, 60, 130, 0.62)}</g>
${lit("br", "M58 122 C56 150 54 176 46 206 C40 226 26 236 14 244 C10 250 16 254 24 253 C40 252 50 248 60 243 C66 249 76 253 84 252 C90 250 90 246 92 243 C98 243 104 243 110 243 C112 249 120 253 128 252 C134 250 137 247 140 243 C150 248 162 252 178 253 C186 254 192 249 186 243 C174 236 160 226 154 206 C146 176 144 150 142 122 Z", BK, BK2, { dx: -8, dy: -2, w: 2.5, inside:
  soft("M64 192 C62 210 54 226 44 238 M80 212 C80 226 76 236 72 244 M124 212 C124 228 128 238 132 244 M138 190 C142 210 150 226 162 238", 3, BK2, 0.85) + soft("M66 132 C64 146 63 158 61 170", 4, BK3, 0.9) })}
${lit("bt2", "M58 122 C58 110 78 104 100 104 C122 104 142 110 142 122 C142 133 122 138 100 138 C78 138 58 133 58 122 Z", "#E0C08E", "#BF9862", { dx: -2, dy: -3, w: 2.4, inside: line("M72 122 C72 114 128 114 128 122 C128 130 72 130 72 122 Z M86 122 C86 118 114 118 114 122 C114 126 86 126 86 122 Z", 1.8, "#A67C4C") })}
<g class="th-head"><g class="th-eyes">${eye(82, 162)}${eye(116, 162)}</g>
${oval(98, 156, -74, 1.05, "#7FA04C")}${oval(102, 156, 74, 1.05, "#7FA04C")}
${cheeks(66, 133, 177, "#D98A78")}
${[[76, 184, 200], [124, 184, 160], [86, 188, 190], [114, 188, 170], [100, 190, 180]].map(([x, y, a], i) => oval(x, y, a, 1.05 + (i > 1 ? 0.25 : 0) + (i > 3 ? 0.2 : 0), i % 2 ? "#7FA04C" : "#94B65F")).join("")}
${line("M87 185 Q99 177 111 185", 3, DARK)}</g>
<g class="th-armL">${cane("M56 178 C40 178 28 168 24 152", [[42, 176, 190], [28, 164, 240]])}${oval(24, 154, -14, 0.8)}</g><g class="th-armR">${cane("M145 178 C160 178 172 168 176 152", [[158, 176, 170], [172, 164, 120]])}${oval(176, 154, 14, 0.8)}</g>
</g>`;

// The Gale: a twist of wind with its cheeks full, throwing leaves about
const GA = "#DCE7EA", GA2 = "#9DB6C2", GA3 = "#FFFFFF";
const swirl = (d: string) => line(d, 11.5) + line(d, 7.4, GA) + line(d, 2, GA3, 'transform="translate(-1 -1.4)"');
const gale = `${ground(34, 104, 0.22)}
<g class="th-body">
${line("M30 244 q10 6 24 4 M150 247 q14 2 24 -4 M20 226 q6 5 14 5", 3, "#F3F7F7", 'opacity="0.8"')}
<g class="th-armL">${swirl("M50 150 C24 156 6 140 12 120 C17 106 36 106 38 118 C39 126 30 129 26 124")}</g><g class="th-armR">${swirl("M150 150 C176 154 194 138 188 118 C183 104 164 104 162 116 C161 124 170 127 174 122")}</g>
${lit("gb", "M66 172 C74 188 72 196 84 206 C78 214 92 222 92 230 C88 240 100 250 106 252 C108 244 118 238 114 228 C124 222 118 214 124 206 C136 196 132 186 138 172 Z", GA, GA2, { dx: -6, dy: -2, w: 2.5, inside: soft("M70 190 C90 202 120 198 136 184 M80 212 C94 220 112 216 126 206 M90 234 C98 238 108 234 116 226", 4, GA2) })}
<g class="th-head">${lit("gh", "M44 178 C24 172 20 142 40 132 C34 104 58 84 80 92 C86 70 112 62 128 74 C140 60 164 66 162 82 C161 93 146 95 144 86 C156 98 160 112 158 126 C182 132 182 168 160 176 C146 192 122 188 116 184 C104 194 90 192 82 186 C68 192 52 188 44 178 Z", GA, GA2, { dx: -7, dy: -5, w: 2.6, inside: soft("M52 126 C54 112 64 104 76 104 M94 88 C100 80 110 78 118 82", 5, GA3) + soft("M128 74 C138 78 142 82 144 86", 2.6, GA2) })}
<g class="th-eyes">${eye(80, 134)}${eye(116, 134)}</g>${cross(80, 116, 134)}
${fillP("M62 146 C74 142 82 152 80 162 C78 172 64 174 58 166 C54 158 56 149 62 146 Z M134 146 C122 142 114 152 116 162 C118 172 132 174 138 166 C142 158 140 149 134 146 Z", "#EAB3AA", 'opacity="0.6"')}${soft("M60 170 C70 178 80 172 82 163 M136 170 C126 178 116 172 114 163", 2.2, "#7C98A6")}
<path d="M98 154 C105 154 107 161 105 167 C103 172 93 172 91 167 C89 161 91 154 98 154 Z" fill="${DARK}"></path></g>
${oval(40, 214, 60, 0.7)}${oval(168, 212, -50, 0.62, "#D9A24A")}${oval(150, 58, 40, 0.6)}${oval(30, 92, -30, 0.56, "#D9A24A")}
</g>`;

// Black Frost: a heavy lump of night ice, icicles for a crown and a beard
const BF = "#54698F", BF2 = "#33425F", BF3 = "#8FA8CC", RIME = "#DCEBF5";
const spike = (x: number, y: number, a: number, len: number, w: number) => {
  const h = w / 2, s = -len * 0.62;
  return `<g transform="translate(${x} ${y}) rotate(${a})">${fillP(`M${-h} 0 L${-h * 1.15} ${s} L0 ${-len} L${h * 1.15} ${s} L${h} 0 Z`, "#7E97BF")}${fillP(`M${h * 0.1} 0 L${h * 0.1} ${s * 0.94} L0 ${-len} L${h * 1.15} ${s} L${h} 0 Z`, "#45587C")}${line(`M${-h * 0.62} -4 V${s * 0.9}`, 2.2, RIME)}${line(`M${-h} 0 L${-h * 1.15} ${s} L0 ${-len} L${h * 1.15} ${s} L${h} 0`, 2.4)}</g>`;
};
const blackfrost = `<path d="M10 250 C14 240 44 243 60 240 C96 236 140 238 158 241 C180 241 194 245 190 252 C182 260 150 259 100 260 C50 260 8 260 10 250 Z" fill="#E4F0F7" opacity="0.7"></path>
<g class="th-body">
<g class="th-tuft">${spike(48, 138, -46, 50, 22)}${spike(152, 138, 46, 50, 22)}${spike(66, 118, -27, 66, 24)}${spike(134, 118, 27, 66, 24)}${spike(84, 110, -10, 78, 25)}${spike(118, 110, 11, 74, 25)}</g>
<g class="th-armL">${lit("bfa", "M56 152 L34 158 L16 180 L12 206 L22 220 L38 218 L46 204 L44 192 L62 184 Z", BF, BF2, { dx: -4, dy: -4, w: 2.5, inside: soft("M34 158 L30 182 L14 204 M30 182 L44 192", 2, BF3) })}${soft("M34 160 L18 181", 3, RIME)}</g>
<g class="th-armR">${lit("bfb", "M144 152 L166 158 L184 180 L188 206 L178 220 L162 218 L154 204 L156 192 L138 184 Z", BF, BF2, { dx: -5, dy: -4, w: 2.5, inside: soft("M166 158 L170 182 L186 204 M170 182 L156 192", 2, BF3) })}</g>
${lit("bfc", "M72 104 L128 104 L152 128 L160 178 L154 224 L146 246 L136 234 L126 250 L114 236 L101 252 L88 236 L75 250 L65 234 L54 246 L46 224 L40 178 L48 128 Z", BF, BF2, { dx: -9, dy: -4, w: 2.6, inside: fillP("M72 104 L128 104 L120 118 L66 122 L48 128 Z", BF3, 'opacity="0.75"') + soft("M48 128 L40 178 M120 118 L152 128 M42 180 L62 206 L58 244 M158 178 L138 208 L142 240 M62 206 L100 214 L138 208 M100 214 L101 244", 2.2, BF3, 0.7) })}
<g class="th-head">${lit("bfd", "M62 136 L78 126 L122 126 L138 136 L142 166 L128 188 L100 196 L72 188 L58 166 Z", "#C4D8EA", "#96B2CF", { dx: -4, dy: -3, w: 2.3 })}
<g class="th-eyes">${eye(82, 154, -2, "#F4FAFD")}${eye(116, 154, -2, "#F4FAFD")}</g>${cross(82, 116, 154)}
${line("M85 179 L92 175 L98 179 L105 175 L112 179", 3, DARK)}${cheeks(69, 130, 169, "#7E9CCB")}</g>
${soft("M50 130 L44 174 M74 107 L108 107", 3.2, RIME)}</g>`;

// Grey Mould: what happens to the last strawberry in the greenhouse
const MB = "#B4574F", MB2 = "#7F3A3E", FZ = "#C4C3BA", FZ2 = "#94938C";
const stalk = (x: number, y: number, a: number, l: number) => `<g transform="translate(${x} ${y}) rotate(${a})">${line(`M0 0 V${-l}`, 2.6)}<circle cx="0" cy="${-l - 4}" r="5" fill="#DEDDD3" stroke="${INK}" stroke-width="2"></circle><circle cx="-1.4" cy="${-l - 5.6}" r="1.3" fill="#FFFFFF"></circle></g>`;
const fuzz = (id: string, pts: [number, number][], inside = "") => lit(id, bumps(pts, 0.6), FZ, FZ2, { dx: -3, dy: -4, w: 2.4, inside });
const seed = (x: number, y: number) => fillP(`M${x} ${y - 4} C${x + 3} ${y} ${x + 2} ${y + 4} ${x} ${y + 4} C${x - 2} ${y + 4} ${x - 3} ${y} ${x} ${y - 4} Z`, "#E6BE6E");
const mould = `${ground(62)}
<g class="th-body">
${shape("M76 236 h16 v10 q0 6 -6 6 h-12 q-8 0 -6 -7 Z M108 236 h16 l8 9 q2 7 -6 7 h-12 q-6 0 -6 -6 Z", FZ2, 2.3)}
${stalk(48, 118, -34, 22)}${stalk(60, 104, -20, 26)}${stalk(152, 136, 44, 20)}${stalk(147, 116, 30, 18)}
${lit("mo", "M100 92 C138 84 164 104 162 140 C160 178 134 232 104 244 C100 246 96 246 92 244 C62 230 40 178 38 140 C36 104 62 84 100 92 Z", MB, MB2, { dx: -8, dy: -4, w: 2.6, inside: [[60, 170], [74, 204], [94, 224], [118, 218], [134, 194], [148, 166], [96, 200], [116, 196], [152, 142]].map(([x, y]) => seed(x, y)).join("") })}
${fuzz("mof", [[36, 132], [34, 116], [42, 102], [56, 94], [72, 92], [90, 96], [104, 104], [100, 118], [86, 124], [74, 120], [66, 132], [54, 140], [42, 142], [36, 132]], soft("M46 118 q4 -8 12 -9 M70 106 q8 -2 14 3", 3, "#E6E5DC"))}
${fuzz("mog", [[164, 150], [166, 168], [156, 184], [144, 186], [138, 174], [146, 162], [150, 150], [164, 150]])}${fuzz("moh", [[70, 214], [84, 212], [92, 222], [104, 226], [106, 238], [98, 246], [84, 240], [74, 228], [70, 214]])}
<g class="th-head">
<g class="th-eyes">${eye(82, 150)}${eye(117, 150)}</g>${cross(82, 117, 150)}
${line("M88 174 Q99 166 111 174", 3, DARK)}${cheeks(67, 134, 164, "#E88F7E")}
<g class="th-tuft">${lit("mol", "M100 98 C84 108 62 104 48 92 C62 90 68 84 74 80 C66 76 60 66 60 58 C74 60 84 66 92 74 C92 62 98 52 108 46 C114 56 114 66 112 74 C122 66 134 64 146 66 C142 76 134 82 126 84 C134 90 142 94 154 98 C138 108 116 108 100 98 Z", "#8FA668", "#5F7A46", { dx: -2, dy: -4, w: 2.4, inside: soft("M100 90 L70 92 M100 88 L74 68 M103 84 L107 58 M106 88 L132 74 M106 92 L138 96", 2, "#C1CF97") })}${stalk(80, 84, -18, 20)}${stalk(124, 84, 16, 16)}</g></g>
<g class="th-armL">${fuzz("moa", [[48, 196], [40, 208], [28, 214], [16, 206], [14, 192], [24, 180], [38, 176], [50, 182], [48, 196]])}</g><g class="th-armR">${fuzz("mob", [[152, 196], [160, 194], [174, 198], [186, 208], [184, 222], [172, 226], [162, 218], [154, 210], [146, 208], [152, 196]])}</g>
</g>`;

// Wood pigeon: round, smug, and full of your peas
const PG = "#A9B1C2", PG2 = "#7C8499";
const pigeon = `<g class="r-body"><ellipse cx="94" cy="106" rx="54" ry="5" fill="#14110C" opacity="0.24"></ellipse>
${line("M80 96 V105 M80 105 l-9 1.5 M80 105 l5 2 M106 96 V105 M106 105 l-9 1.5 M106 105 l5 2", 5.6)}${line("M80 96 V105 M80 105 l-9 1.5 M80 105 l5 2 M106 96 V105 M106 105 l-9 1.5 M106 105 l5 2", 2.4, "#D98A70")}
${lit("pt", "M136 62 C150 60 164 58 176 60 C178 68 176 78 170 84 C158 88 144 86 134 82 Z", "#7C8499", "#525A6E", { dx: -2, dy: -4, inside: soft("M150 64 L172 66 M148 74 L172 76", 2, "#525A6E") })}
${lit("pb", "M34 40 C34 20 50 8 68 10 C86 12 94 26 100 38 C126 38 150 50 150 72 C150 92 126 101 94 101 C56 101 32 88 32 62 C32 54 34 48 34 40 Z", PG, PG2, { dx: -5, dy: -4, w: 2.4, inside:
  fillP("M26 60 C34 70 48 74 62 70 C80 66 86 84 84 108 L20 104 Z", "#D9A9AE", 'opacity="0.85"') + soft("M44 86 q6 5 13 5 M58 78 q6 4 12 3", 2, "#B98088") })}
${shape("M76 40 C84 38 92 42 95 49 C90 55 80 55 75 50 Z", "#F6F1E4", 1.8)}
${lit("pw", "M86 62 C100 48 126 50 140 66 C146 73 150 80 152 88 C132 94 100 92 88 80 C83 74 82 68 86 62 Z", "#8D95AA", "#666E84", { dx: -3, dy: -4, inside: soft("M100 76 q8 6 18 6 M116 72 q8 6 18 7", 2.2, "#666E84") + soft("M92 64 C102 56 116 56 126 62", 3.4, "#F6F1E4", 0.9) })}
<g class="r-head"><g class="r-eyes"><ellipse cx="46" cy="35" rx="3.6" ry="4.6" fill="${DARK}"></ellipse><ellipse cx="64" cy="35" rx="3.8" ry="4.8" fill="${DARK}"></ellipse><circle cx="44.9" cy="33.2" r="1.3" fill="${CREAM}"></circle><circle cx="62.8" cy="33.2" r="1.3" fill="${CREAM}"></circle></g>
<path class="r-brow" d="M39.5 26 L51 29.5 M59 29.5 L71 25" stroke="${DARK}" stroke-width="2.6" fill="none" stroke-linecap="round"></path>
<ellipse cx="70" cy="45" rx="4.4" ry="2.6" fill="#D98A8E" opacity="0.6"></ellipse>
${line("M34 56 C26 58 22 64 22 72 M40 57 C40 64 36 68 34 72", 4.4)}${line("M34 56 C26 58 22 64 22 72 M40 57 C40 64 36 68 34 72", 1.8, "#8FB25C")}
${shape("M22 70 C12 68 6 74 5 82 C14 86 22 80 22 70 Z M34 71 C28 74 26 82 30 88 C38 85 39 77 34 71 Z", "#92B45C", 1.8)}${soft("M19 73 L10 80 M33.5 74 L31 84", 1.3, VINE2)}
${shape("M48 43 C56 41 60 45 59 49 C54 53 44 57 34 57 C38 50 42 45 48 43 Z", "#E6A94E", 2)}${line("M36 55.6 C44 54 50 51 57 49.4", 1.5)}${shape("M47 42.6 C50 39.6 57 40 58.6 44 C55 46.6 49 46 47 42.6 Z", "#F6EEDC", 1.5)}</g></g>`;

export const NEW_GUARDIANS: Record<string, string> = { blanketweed, mist };
export const REDRAWN: Record<string, string> = { thistle, moth, briar, gale, frost: blackfrost, mould };
export const NEW_RAIDERS: Record<string, string> = { bindweed, frost };
export const PIGEON = pigeon;
