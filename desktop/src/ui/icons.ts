// The tabs' icons (24 x 24, drawn with a stroke), shared by the tab bar and the break's cards.
export const TAB_ICONS: Record<"home" | "garden" | "hero" | "map" | "stats" | "settings" | "shop", string> = {
  home: '<path d="M4 11.5 12 5l8 6.5"/><path d="M6 10v9h12v-9"/><path d="M10 19v-5h4v5"/>',
  garden: '<path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14"/><path d="M5 19l7-7"/>',
  hero: '<path d="M7.500 13V9.500a4.500 4.500 0 0 1 9 0V13"/><path d="M2.500 14.500c2.500-1.800 16.500-1.800 19 0-2 3.600-17 3.600-19 0z"/>',
  map: '<path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
  stats: '<path d="M4 20V11M10 20V5M16 20v-6M21 20H3"/>',
  settings: '<path d="M10.2 3.5h3.6l.5 2.4 1.7 1 2.3-.8 1.8 3.1-1.8 1.6v2l1.8 1.6-1.8 3.1-2.3-.8-1.7 1-.5 2.4h-3.6l-.5-2.4-1.7-1-2.3.8-1.8-3.1 1.8-1.6v-2l-1.8-1.6 1.8-3.1 2.3.8 1.7-1z"/><circle cx="12" cy="12" r="2.7"/>',
  shop: '<path d="M4 9h16l-1.4 10.5H5.4z"/><path d="M8.5 9a3.5 3.5 0 0 1 7 0"/>',
};
