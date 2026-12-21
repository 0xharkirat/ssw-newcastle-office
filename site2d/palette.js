// Fixed palette (39 colours). Every sprite, tile and UI plate uses these names only.
// Brief colours: SSW red, yellow timber, charcoal, white, grey carpet, orange seats, wall/screen blue.
export const C = {
  navy: "#1c2742", ink: "#1a1b22", char: "#2b2d34", char2: "#3a3d47", slate: "#4f5360",
  grey2: "#7f858f", carpet3: "#8b919a", grey1: "#9da3ab", carpet2: "#a9aeb6", grey0: "#b6bbc2", silver: "#cfd2d6", cream: "#e2dfd4", white: "#f2f2ee",
  red: "#d63a2a", red2: "#9c2a20", red0: "#ec6a54",
  orange: "#f06a2a", orange2: "#bd4a18", orange0: "#f8a060",
  timber: "#d8a945", timber2: "#a97f2c", timber0: "#f0cd78",
  blue: "#3f6fb5", blue2: "#28487f", blue0: "#8ab6ea", sky: "#a9d0ee", sky2: "#7fb0d6",
  green: "#4d9a52", green2: "#2c6a3a", green0: "#8ccb6c",
  skin0: "#f4cfae", skin1: "#d69f72", skin2: "#94623e",
  brown: "#5a3a24", roof: "#434752", road: "#484b54", paver: "#c4bfb0", pink: "#e88aa0", purple: "#7a5aa8"
};
export const PALETTE_HEX = new Set(Object.values(C).map(h => h.toLowerCase()));
