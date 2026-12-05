// Garden things that fill the beds while the garden is young, in the same gouache style as the
// plants: ink outlines, flat colour, a little shade on the lower right. Each sits on (0, 0).
const INK = "#1E1A14";
const ln = `stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"`;

export const DECOR: Record<string, string> = {
  bench: `<path d="M-30 -8 h60 v6 h-60 z" fill="#A9774E" ${ln}></path><path d="M-28 -22 h56 v5 h-56 z M-28 -15 h56 v4 h-56 z" fill="#C08A5C" ${ln}></path><path d="M-24 -2 v10 M24 -2 v10 M-22 -22 v14 M22 -22 v14" stroke="${INK}" stroke-width="3" stroke-linecap="round"></path>`,
  pond: `<ellipse cx="0" cy="-4" rx="32" ry="11" fill="#6F9AB0" ${ln}></ellipse><path d="M-18 -6 q8 -3 16 0 M4 -2 q6 -2 12 0" stroke="#CFE2EA" stroke-width="1.6" fill="none" stroke-linecap="round"></path><ellipse cx="14" cy="-6" rx="7" ry="3" fill="#86A259" ${ln}></ellipse><circle cx="-26" cy="-10" r="4" fill="#9A9A8A" ${ln}></circle><circle cx="27" cy="0" r="3.4" fill="#A8A898" ${ln}></circle>`,
  stones: `<ellipse cx="-16" cy="-2" rx="9" ry="4.5" fill="#B8AE98" ${ln}></ellipse><ellipse cx="2" cy="-6" rx="8" ry="4" fill="#C6BCA6" ${ln}></ellipse><ellipse cx="18" cy="-1" rx="9" ry="4.5" fill="#B8AE98" ${ln}></ellipse>`,
  birdbath: `<path d="M-4 0 h8 l-2 -22 h-4 z" fill="#C6BCA6" ${ln}></path><path d="M-18 -24 q18 10 36 0 z" fill="#D2C8B0" ${ln}></path><path d="M-12 -24 q12 -3 24 0" stroke="#8FB4C8" stroke-width="2.4" fill="none"></path><path d="M-10 4 h20" stroke="${INK}" stroke-width="2" stroke-linecap="round"></path>`,
  lantern: `<path d="M-2 0 v-26" stroke="${INK}" stroke-width="3" stroke-linecap="round"></path><path d="M-8 -26 h16 l-2 -14 h-12 z" fill="#E9C25A" ${ln}></path><path d="M-10 -40 h20 l-10 -7 z" fill="#5E6E4A" ${ln}></path><circle cx="0" cy="-33" r="9" fill="#F6E7A0" opacity="0.35"></circle>`,
  mushrooms: `<path d="M-10 0 v-8 M8 0 v-6" stroke="#EDE3C6" stroke-width="4" stroke-linecap="round"></path><path d="M-19 -8 q9 -14 18 0 z" fill="#C9483F" ${ln}></path><path d="M1 -6 q7 -11 14 0 z" fill="#D9805A" ${ln}></path><circle cx="-12" cy="-11" r="1.4" fill="#F6EEDC"></circle><circle cx="-6" cy="-12" r="1.2" fill="#F6EEDC"></circle>`,
  can: `<path d="M-12 0 h20 l-2 -20 h-16 z" fill="#7FA9C9" ${ln}></path><path d="M8 -16 l14 -8" stroke="${INK}" stroke-width="3" stroke-linecap="round"></path><path d="M-12 -18 q-8 4 -2 12" stroke="${INK}" stroke-width="2.4" fill="none"></path>`,
  rocks: `<path d="M-20 0 q2 -12 12 -12 q8 0 10 12 z" fill="#9A9A8A" ${ln}></path><path d="M2 0 q2 -8 9 -8 q7 0 8 8 z" fill="#B0B0A0" ${ln}></path>`,
};
export const DECOR_ORDER = ["bench", "pond", "stones", "birdbath", "mushrooms", "lantern", "rocks", "can"];
