// 48x48 pixel portraits. 0-7 follow `clients` in press.ts, then 8 mayor, 9 senator, 10 utility worker.

type Draw = {
  box: (x: number, y: number, w: number, h: number, c: string) => void;
  oval: (cx: number, cy: number, rx: number, ry: number, c: string) => void;
};

type Person = {
  bg: [string, string];
  skin: [string, string]; // base, shade
  outfit: string;
  wide?: number; // head half-width
  back?: (d: Draw) => void; // behind the head
  clothes: (d: Draw) => void;
  front: (d: Draw) => void; // hair, face, props
};

const INK = "#1b1426";
const WHITE = "#fff6e8";
const GOLD = "#f4c542";

function eyes(d: Draw, iris = INK, y = 21) {
  for (const x of [17, 27]) {
    d.box(x, y, 4, 3, WHITE);
    d.box(x + 1, y, 2, 3, iris);
    d.box(x + 1, y, 1, 1, WHITE);
  }
}

function brows(d: Draw, c: string, tilt = 0, y = 18) {
  d.box(16, y + tilt, 3, 1, c);
  d.box(19, y, 3, 1, c);
  d.box(26, y, 3, 1, c);
  d.box(29, y + tilt, 3, 1, c);
}

function smile(d: Draw, c = "#8c3346", y = 31) {
  d.box(20, y, 1, 1, c);
  d.box(21, y + 1, 6, 1, c);
  d.box(27, y, 1, 1, c);
}

function glasses(d: Draw, frame: string, y = 20) {
  for (const x of [15, 26]) {
    d.box(x, y, 7, 1, frame);
    d.box(x, y + 4, 7, 1, frame);
    d.box(x, y, 1, 5, frame);
    d.box(x + 6, y, 1, 5, frame);
  }
  d.box(22, y + 1, 4, 1, frame);
}

const people: Person[] = [
  // Bram Oosterlund, Second Sunrise: ageless, glowing, far too well moisturised.
  {
    bg: ["#ff9e64", "#ffc978"],
    skin: ["#ffd9c2", "#efab98"],
    outfit: "#f2efe6",
    clothes: (d) => {
      d.box(20, 37, 8, 4, "#d8d3c4");
      d.oval(24, 43, 2, 2, GOLD);
      for (const [x, y] of [[24, 39], [24, 47], [20, 43], [28, 43]]) d.box(x, y, 1, 1, GOLD);
    },
    front: (d) => {
      d.oval(24, 12, 12, 6, "#ffe27a");
      d.box(12, 12, 3, 8, "#ffe27a");
      d.box(33, 12, 3, 8, "#ffe27a");
      d.box(16, 8, 12, 2, "#fff3b8");
      d.box(19, 14, 17, 2, "#e8b93f");
      brows(d, "#c8922f");
      eyes(d, "#2f8fd0");
      d.box(20, 30, 8, 3, "#8c3346");
      d.box(21, 30, 6, 2, WHITE);
      d.box(15, 26, 3, 2, "#ff9c9c");
      d.box(30, 26, 3, 2, "#ff9c9c");
      for (const [x, y] of [[6, 8], [41, 15], [7, 29]]) {
        d.box(x, y - 2, 1, 5, WHITE);
        d.box(x - 2, y, 5, 1, WHITE);
      }
    },
  },
  // Philippa Stroud-Nakamura, Kindly: sleek bob, soft cardigan, sorry eyebrows.
  {
    bg: ["#8fd6c4", "#b6ead9"],
    skin: ["#f2c9a0", "#d79c78"],
    outfit: "#c98bb9",
    back: (d) => {
      d.oval(24, 20, 15, 15, "#2d2145");
      d.box(9, 20, 30, 14, "#2d2145");
    },
    clothes: (d) => {
      for (let i = 0; i < 9; i++) d.box(19 + i / 2, 37 + i, 10 - i, 1, WHITE);
      d.box(32, 42, 5, 1, "#e8485f");
      d.box(31, 40, 3, 2, "#e8485f");
      d.box(35, 40, 3, 2, "#e8485f");
      d.box(33, 43, 3, 1, "#e8485f");
    },
    front: (d) => {
      d.oval(24, 12, 13, 6, "#2d2145");
      d.box(11, 12, 4, 20, "#2d2145");
      d.box(33, 12, 4, 20, "#2d2145");
      d.box(14, 14, 20, 3, "#2d2145");
      d.box(17, 9, 9, 1, "#6c57a0");
      brows(d, "#2d2145", 1);
      eyes(d);
      glasses(d, "#e8485f");
      d.box(21, 31, 6, 1, "#8c3346");
      d.box(20, 32, 1, 1, "#8c3346");
      d.box(27, 32, 1, 1, "#8c3346");
      d.box(30, 25, 2, 3, "#8fdcff");
    },
  },
  // Cassius Wembley III: inherited everything, including the monocle.
  {
    bg: ["#5b2a45", "#7a3b58"],
    skin: ["#f7cdb6", "#dc9b8c"],
    outfit: "#26355e",
    wide: 11,
    clothes: (d) => {
      for (let i = 0; i < 11; i++) d.box(18 + i / 2, 37 + i, 12 - i, 1, WHITE);
      d.box(19, 37, 10, 3, "#e3b23c");
      d.box(22, 40, 4, 3, "#e3b23c");
      d.box(21, 43, 6, 3, "#e3b23c");
      d.box(34, 41, 3, 3, "#e8485f");
    },
    front: (d) => {
      d.oval(24, 12, 12, 5, "#8a5a2b");
      d.oval(19, 9, 8, 4, "#8a5a2b");
      d.box(12, 13, 3, 9, "#8a5a2b");
      d.box(33, 13, 3, 9, "#8a5a2b");
      d.box(14, 8, 10, 1, "#c99352");
      d.box(24, 9, 1, 6, "#c99352");
      brows(d, "#5f3b1c", -1, 17);
      eyes(d);
      d.box(17, 21, 4, 1, "#dc9b8c");
      d.box(27, 21, 4, 1, "#dc9b8c");
      d.box(26, 19, 7, 1, GOLD);
      d.box(26, 25, 7, 1, GOLD);
      d.box(25, 20, 1, 5, GOLD);
      d.box(33, 20, 1, 5, GOLD);
      for (let y = 25; y < 40; y += 2) d.box(33, y, 1, 1, GOLD);
      d.box(21, 31, 7, 1, "#8c3346");
      d.box(27, 30, 2, 1, "#8c3346");
    },
  },
  // Juno Pakulski, Tiny God: teenager, hoodie, bedhead, braces.
  {
    bg: ["#7b61d9", "#9a82ee"],
    skin: ["#dca57c", "#b87a5c"],
    outfit: "#4bbf6b",
    back: (d) => d.oval(24, 34, 17, 9, "#35944f"),
    clothes: (d) => {
      d.box(20, 37, 8, 2, "#35944f");
      d.box(19, 39, 1, 8, WHITE);
      d.box(28, 39, 1, 7, WHITE);
      d.box(22, 43, 4, 3, GOLD);
      d.box(21, 42, 6, 1, WHITE);
    },
    front: (d) => {
      d.oval(24, 13, 14, 7, "#e85d3f");
      for (const [x, y] of [[9, 9], [14, 4], [22, 2], [30, 5], [36, 10]]) d.box(x, y, 4, 6, "#e85d3f");
      d.box(12, 13, 3, 11, "#e85d3f");
      d.box(14, 15, 9, 3, "#e85d3f");
      d.box(16, 7, 9, 2, "#ff8c5a");
      brows(d, "#8a2f25", 0, 19);
      eyes(d, "#3d7a3a");
      for (const [x, y] of [[16, 26], [19, 27], [29, 26], [31, 28]]) d.box(x, y, 1, 1, "#9c5f49");
      d.box(19, 30, 10, 3, "#8c3346");
      d.box(20, 30, 8, 2, WHITE);
      d.box(20, 31, 8, 1, "#8fa3b8");
    },
  },
  // Leopold Achterberg, Bunker Intelligence: hard hat, tactical vest, sweating.
  {
    bg: ["#55604a", "#6c785d"],
    skin: ["#e9bda0", "#c48d76"],
    outfit: "#7a7448",
    clothes: (d) => {
      d.box(13, 39, 9, 9, "#3f4430");
      d.box(26, 39, 9, 9, "#3f4430");
      d.box(15, 42, 5, 3, "#8d9168");
      d.box(28, 42, 5, 3, "#8d9168");
      d.box(32, 35, 2, 8, INK);
      d.box(32, 34, 1, 1, "#ff4a4a");
    },
    front: (d) => {
      d.oval(24, 13, 13, 8, "#f08a24");
      d.box(8, 16, 32, 3, "#f08a24");
      d.box(22, 5, 4, 10, "#ffb04d");
      d.box(11, 19, 3, 6, "#4a3628");
      d.box(34, 19, 3, 6, "#4a3628");
      brows(d, "#4a3628", 1, 20);
      eyes(d, INK, 22);
      d.oval(24, 33, 10, 4, "#4a3628");
      d.box(19, 29, 10, 2, "#4a3628");
      d.box(21, 32, 6, 1, "#e9bda0");
      d.box(35, 24, 2, 3, "#8fdcff");
      d.box(36, 23, 1, 1, "#8fdcff");
    },
  },
  // Marguerite Dell'Orso, Pasture: grey braids, straw hat, overalls, listening to cows.
  {
    bg: ["#79c3f2", "#a5dafa"],
    skin: ["#b97a56", "#935a42"],
    outfit: "#d9483f",
    back: (d) => d.oval(24, 20, 14, 12, "#c9c4d4"),
    clothes: (d) => {
      for (let x = 6; x < 44; x += 6) d.box(x, 38, 2, 10, "#f07a62");
      d.box(14, 38, 4, 10, "#3d65a8");
      d.box(30, 38, 4, 10, "#3d65a8");
      d.box(16, 43, 16, 5, "#3d65a8");
      d.box(15, 42, 2, 2, GOLD);
      d.box(31, 42, 2, 2, GOLD);
    },
    front: (d) => {
      for (let y = 22; y < 40; y += 4) {
        d.oval(11, y, 3, 2, "#c9c4d4");
        d.oval(37, y, 3, 2, "#c9c4d4");
      }
      d.box(10, 40, 3, 3, "#d9483f");
      d.box(36, 40, 3, 3, "#d9483f");
      d.oval(24, 8, 11, 7, "#e5bd5a");
      d.box(5, 13, 38, 3, "#e5bd5a");
      d.box(13, 11, 22, 2, "#3d8b55");
      d.box(18, 4, 8, 1, "#ffe08a");
      brows(d, "#e8e4ef", 1, 19);
      eyes(d, INK, 22);
      smile(d);
      d.box(15, 27, 3, 1, "#d06a5c");
      d.box(30, 27, 3, 1, "#d06a5c");
      for (let i = 0; i < 9; i++) d.box(29 + i, 32 - i / 3, 1, 1, "#4f8a2c");
      d.box(37, 28, 3, 2, "#e5bd5a");
    },
  },
  // Desmond Fairweather-Pugh, Ultimate Assistant: has not slept or chosen since March.
  {
    bg: ["#3b7d8c", "#4e99a8"],
    skin: ["#f3d3c0", "#d3a398"],
    outfit: "#8b8f9e",
    wide: 10,
    clothes: (d) => {
      d.box(18, 37, 12, 2, "#5d6170");
      d.box(23, 39, 1, 9, "#5d6170");
      d.box(29, 40, 8, 5, WHITE);
      d.box(30, 41, 6, 1, "#e8485f");
      d.box(30, 43, 4, 1, INK);
    },
    front: (d) => {
      d.oval(24, 12, 11, 4, "#a68b6b");
      d.box(14, 12, 3, 8, "#a68b6b");
      d.box(31, 12, 3, 8, "#a68b6b");
      for (const x of [19, 23, 27]) d.box(x, 6, 1, 5, "#a68b6b");
      brows(d, "#7d654c", 1, 18);
      eyes(d);
      d.box(17, 21, 4, 1, "#d3a398");
      d.box(27, 21, 4, 1, "#d3a398");
      d.box(17, 25, 4, 1, "#9d7ba8");
      d.box(27, 25, 4, 1, "#9d7ba8");
      d.box(21, 31, 3, 1, "#8c3346");
      d.box(24, 32, 3, 1, "#8c3346");
      d.box(34, 19, 3, 6, INK);
      d.box(35, 21, 1, 2, "#5cf2ff");
      d.box(30, 29, 5, 1, INK);
      d.box(34, 25, 1, 4, INK);
    },
  },
  // Ingrid Vasquez-Thorne, Moon Lease: silver quiff, flight suit, moon earrings.
  {
    bg: ["#141a3d", "#222b5c"],
    skin: ["#c98d6b", "#a36a52"],
    outfit: "#e46a2e",
    clothes: (d) => {
      d.box(17, 36, 14, 3, "#c9ced9");
      d.box(23, 39, 2, 9, "#c9ced9");
      d.oval(34, 43, 3, 3, "#3d65a8");
      d.box(33, 42, 2, 2, WHITE);
    },
    front: (d) => {
      for (const [x, y] of [[4, 6], [42, 9], [6, 24], [43, 29], [39, 3]]) d.box(x, y, 1, 1, WHITE);
      d.oval(24, 12, 13, 6, "#cfd6ea");
      d.oval(29, 7, 10, 6, "#cfd6ea");
      d.box(11, 12, 4, 10, "#8f98b8");
      d.box(33, 12, 3, 7, "#cfd6ea");
      d.box(25, 3, 9, 2, WHITE);
      brows(d, "#4a3048", -1);
      eyes(d, "#6b3fa0");
      d.box(16, 20, 5, 1, INK);
      d.box(27, 20, 5, 1, INK);
      smile(d, "#b02a55", 30);
      for (const x of [11, 35]) {
        d.box(x, 27, 3, 4, GOLD);
        d.box(x + 1, 28, 2, 2, "#141a3d");
      }
    },
  },
  // Mayor Vanderhoof: tall auburn hair, pearls, chain of office.
  {
    bg: ["#c9a46a", "#dfbd83"],
    skin: ["#f0c2a4", "#cf9180"],
    outfit: "#1f6f66",
    back: (d) => d.oval(24, 19, 16, 14, "#9c3d2e"),
    clothes: (d) => {
      for (let i = 0; i < 8; i++) d.box(19 + i / 2, 37 + i, 10 - i, 1, "#f0c2a4");
      for (let x = 19; x < 30; x += 2) d.box(x, 37 + (x > 21 && x < 27 ? 1 : 0), 1, 1, WHITE);
      for (let i = 0; i < 8; i++) {
        d.box(13 + i, 39 + i, 2, 1, GOLD);
        d.box(33 - i, 39 + i, 2, 1, GOLD);
      }
      d.oval(24, 46, 2, 2, GOLD);
    },
    front: (d) => {
      d.oval(24, 10, 14, 8, "#9c3d2e");
      d.box(10, 12, 5, 14, "#9c3d2e");
      d.box(33, 12, 5, 14, "#9c3d2e");
      d.oval(10, 27, 3, 3, "#9c3d2e");
      d.oval(38, 27, 3, 3, "#9c3d2e");
      d.box(15, 6, 12, 2, "#c9604a");
      brows(d, "#6d241d", 1);
      eyes(d, "#2f6f4a");
      smile(d, "#b02a3c", 30);
      d.box(21, 31, 6, 1, WHITE);
      d.box(13, 27, 2, 2, WHITE);
      d.box(33, 27, 2, 2, WHITE);
    },
  },
  // Senator Thaddeus Crisp, 88: bald, white tufts, enormous brows, flag pin.
  {
    bg: ["#8c2f39", "#a84550"],
    skin: ["#f1c6ae", "#cd9486"],
    outfit: "#3a3f4b",
    clothes: (d) => {
      for (let i = 0; i < 10; i++) d.box(18 + i / 2, 37 + i, 12 - i, 1, WHITE);
      d.box(19, 38, 4, 3, "#c22f3f");
      d.box(25, 38, 4, 3, "#c22f3f");
      d.box(23, 38, 2, 3, "#8c1f2e");
      d.box(32, 41, 5, 3, "#c22f3f");
      d.box(32, 41, 2, 2, "#2f55b0");
      d.box(34, 42, 3, 1, WHITE);
    },
    front: (d) => {
      d.oval(10, 18, 4, 5, "#eeeaf2");
      d.oval(38, 18, 4, 5, "#eeeaf2");
      d.box(19, 11, 6, 2, "#ffe3d0");
      for (const x of [20, 25, 28]) d.box(x, 6, 1, 4, "#eeeaf2");
      d.box(19, 15, 10, 1, "#cd9486");
      eyes(d, "#57708c", 22);
      d.box(17, 22, 4, 1, "#cd9486");
      d.box(27, 22, 4, 1, "#cd9486");
      d.box(14, 18, 9, 3, "#eeeaf2");
      d.box(25, 18, 9, 3, "#eeeaf2");
      d.box(13, 17, 3, 2, "#eeeaf2");
      d.box(32, 17, 3, 2, "#eeeaf2");
      d.box(22, 25, 4, 4, "#e2a596");
      d.box(20, 32, 8, 2, "#8c3346");
      d.box(16, 29, 2, 1, "#cd9486");
      d.box(30, 29, 2, 1, "#cd9486");
    },
  },
  // Utility worker: hard hat, hi-vis, moustache, and an owl sticker.
  {
    bg: ["#6fa8d6", "#8fc0e6"],
    skin: ["#8d5a43", "#6d3f32"],
    outfit: "#d8f23a",
    clothes: (d) => {
      d.box(20, 37, 8, 11, "#51606e");
      d.box(12, 37, 3, 11, "#c9ced9");
      d.box(33, 37, 3, 11, "#c9ced9");
      d.box(5, 44, 15, 2, "#ff8a2a");
      d.box(28, 44, 15, 2, "#ff8a2a");
    },
    front: (d) => {
      d.oval(24, 12, 13, 8, GOLD);
      d.box(9, 15, 30, 3, GOLD);
      d.box(22, 4, 4, 11, "#ffe27a");
      d.box(28, 9, 5, 5, "#8a5a2b"); // Kevin
      d.box(29, 10, 1, 2, WHITE);
      d.box(31, 10, 1, 2, WHITE);
      d.box(11, 18, 3, 7, INK);
      d.box(34, 18, 3, 7, INK);
      brows(d, INK, 0, 19);
      eyes(d, INK, 22);
      d.box(18, 29, 12, 3, INK);
      d.box(17, 31, 3, 2, INK);
      d.box(28, 31, 3, 2, INK);
      d.box(22, 33, 4, 1, "#4a231f");
    },
  },
];

export function portrait(index: number): string {
  const p = people[index] ?? people[0];
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 48;
  const ctx = canvas.getContext("2d")!;

  // The figure is drawn into a grid first, so that it can be outlined.
  const grid: string[] = Array(48 * 48).fill("");
  const box: Draw["box"] = (x, y, w, h, c) => {
    const left = Math.floor(x);
    const top = Math.floor(y);
    for (let j = top; j < top + h; j++)
      for (let i = left; i < left + w; i++)
        if (i >= 0 && i < 48 && j >= 0 && j < 48) grid[j * 48 + i] = c;
  };
  const oval: Draw["oval"] = (cx, cy, rx, ry, c) => {
    for (let dy = -ry; dy <= ry; dy++) {
      const half = Math.round(rx * Math.sqrt(1 - (dy / (ry + 0.5)) ** 2));
      box(cx - half, cy + dy, half * 2, 1, c);
    }
  };
  const d: Draw = { box, oval };
  const [skin, shade] = p.skin;
  const wide = p.wide ?? 12;

  p.back?.(d);
  oval(24, 48, 20, 12, p.outfit);
  box(20, 31, 8, 7, shade);
  p.clothes(d);
  oval(24, 22, wide, 14, skin);
  oval(24 - wide, 23, 2, 3, skin);
  oval(24 + wide, 23, 2, 3, skin);
  box(23, 24, 2, 4, shade);
  box(22, 28, 4, 1, shade);
  p.front(d);

  const solid = (x: number, y: number) => x >= 0 && x < 48 && y >= 0 && y < 48 && !!grid[y * 48 + x];
  for (let y = 0; y < 48; y++)
    for (let x = 0; x < 48; x++) {
      const edge = solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1);
      // Dithered band across the lower background.
      const bg = y > 30 && (y > 38 || (x + y) % 2 === 0) ? p.bg[0] : p.bg[1];
      ctx.fillStyle = grid[y * 48 + x] || (edge ? INK : bg);
      ctx.fillRect(x, y, 1, 1);
    }
  return canvas.toDataURL("image/png");
}
