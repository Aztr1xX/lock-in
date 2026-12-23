// The tabs' icons (24 x 24, drawn with a stroke), shared by the tab bar and the break's cards.
export const TAB_ICONS: Record<"home" | "garden" | "hero" | "map" | "stats" | "settings" | "shop", string> = {
  home: '<path d="M4 11.5 12 5l8 6.5"/><path d="M6 10v9h12v-9"/><path d="M10 19v-5h4v5"/>',
  garden: '<path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14"/><path d="M5 19l7-7"/>',
  hero: '<path d="M7.500 13V9.500a4.500 4.500 0 0 1 9 0V13"/><path d="M2.500 14.500c2.500-1.800 16.500-1.800 19 0-2 3.600-17 3.600-19 0z"/>',
  map: '<path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
  stats: '<path d="M4 20V11M10 20V5M16 20v-6M21 20H3"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
  shop: '<path d="M4 9h16l-1.4 10.5H5.4z"/><path d="M8.5 9a3.5 3.5 0 0 1 7 0"/>',
};
