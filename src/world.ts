export const N = 54
export const pos = (x: number, y: number) => y * N + x
export type Terrain = 'meadow' | 'road' | 'bridge' | 'river' | 'field' | 'lot' | 'trees'
export type ParcelKind = 'cemetery' | 'playground'
export type Tile = {
  civic?: ParcelKind
  x: number
  y: number
  ground: Terrain
  kind: string
  size: number
  seed: number
}
export function random(i: number) {
  i = Math.imul(i ^ (i >>> 16), 0x7feb352d)
  i = Math.imul(i ^ (i >>> 15), 0x846ca68b)
  return ((i ^ (i >>> 16)) >>> 0) / 4294967296
}

// Inclusive corners of each parcel. Houses in residential areas face roads.
type Parcel = [number, number, number, number]
type District = {
  fields: Parcel[]
  blocks: Parcel[]
  occupancy: number
  forest: number
}
const districts: District[] = [
  {
    // Pell Junction
    fields: [
      [21, 6, 29, 10],
      [22, 32, 29, 36],
      [7, 22, 12, 27],
      [33, 15, 39, 20],
    ],
    blocks: [
      [32, 21, 42, 39],
      [8, 21, 15, 34],
      [22, 11, 53, 11],
      [29, 30, 37, 30],
    ],
    occupancy: 0.82,
    forest: 0.32,
  },
  {
    // Dry Fork. Large farms use the floodplain and leave the creeks clear.
    fields: [
      [4, 16, 11, 24],
      [16, 18, 19, 23],
      [16, 25, 18, 27],
      [19, 31, 25, 39],
      [27, 34, 29, 39],
      [33, 15, 45, 20],
      [37, 25, 49, 28],
      [33, 37, 42, 43],
      [24, 3, 29, 9],
    ],
    blocks: [
      [9, 8, 17, 15],
      [9, 27, 15, 31],
      [30, 23, 39, 35],
      [39, 35, 48, 38],
      [10, 39, 17, 46],
    ],
    occupancy: 0.62,
    forest: 0.13,
  },
  {
    // Ironwood. The town extends along the forest roads.
    fields: [
      [5, 36, 11, 40],
      [33, 5, 39, 9],
      [40, 31, 42, 34],
    ],
    blocks: [
      [13, 18, 19, 32],
      [17, 8, 19, 16],
      [19, 30, 25, 30],
      [29, 19, 43, 41],
      [13, 34, 32, 36],
      [35, 9, 47, 14],
      [42, 20, 45, 32],
    ],
    occupancy: 0.85,
    forest: 0.57,
  },
  {
    // Free play. The island chain leaves long stretches of open shoreline.
    fields: [
      [5, 12, 11, 17],
      [38, 16, 46, 19],
      [38, 37, 44, 40],
    ],
    blocks: [
      [32, 21, 40, 33],
      [12, 20, 15, 31],
      [7, 11, 16, 14],
      [26, 11, 34, 13],
    ],
    occupancy: 0.69,
    forest: 0.22,
  },
]
function contains(parcels: Parcel[], x: number, y: number) {
  return parcels.some(([left, top, right, bottom]) => x >= left && x <= right && y >= top && y <= bottom)
}
function pellRiver(x: number, y: number) {
  const bank = 17 + Math.round(Math.sin(y * 0.34 + 1.5) + 0.6 * Math.cos(y * 0.55))
  return x >= bank && x <= bank + 1 + (y % 9 < 3 ? 1 : 0)
}

export const lotIndex = (actions: Record<string, number>, kind: ParcelKind) =>
  kind === 'cemetery' ? (actions.graveSite ?? pos(33, 30)) : (actions.padSite ?? pos(29, 23))
export const lotTiles = (origin: number) => [origin, origin + 1, origin + N, origin + N + 1]
export function makeWorld(seed = 0, actions: Record<string, number> = {}) {
  const tiles: Tile[] = []
  const rand = (n: number) => random(n + seed * 9787 + 7)
  const district = districts[seed] ?? districts[0]
  const dry = seed === 1,
    iron = seed === 2,
    lakes = seed === 3
  function road(x: number, y: number) {
    // The through roads carry the two traffic streams in Scene.
    if (y === 29 || x === 31 || x === 14 || y === 12) return true
    if ((x >= 31 && (y === 23 || y === 35)) || (x === 36 && y >= 23 && y <= 35)) return true
    if (dry) return y === 41 && x <= 31
    if (iron)
      return (
        (x === 18 && y <= 35) ||
        (y === 35 && x >= 14) ||
        (x === 43 && y >= 12 && y <= 35) ||
        (y === 18 && x >= 14 && x <= 18)
      )
    return false
  }
  function water(x: number, y: number) {
    if (dry) {
      // The fork dries up between the millpond and the old riverbed.
      const stream = 16 + Math.round(Math.sin(y * 0.36))
      if (y < 16 || y > 32) return x === stream || x === stream + 1
      return (
        (x - 17) ** 2 + (y - 15) ** 2 < 6 ||
        (x - 16) ** 2 + (y - 33) ** 2 < 5 ||
        (x - 43) ** 2 / 12 + (y - 32) ** 2 / 5 < 1
      )
    }
    if (iron) {
      const river = 6 + Math.round(2 * Math.sin(y * 0.25))
      return (
        (x >= river && x <= river + 2) ||
        (x - 8) ** 2 / 17 + (y - 26) ** 2 / 31 < 1 ||
        (x - 25) ** 2 / 17 + (y - 6) ** 2 / 12 < 1 ||
        (x - 46) ** 2 / 35 + (y - 44) ** 2 / 16 < 1
      )
    }
    if (lakes) {
      const inlet = (x - 18) ** 2 / 10 + (y - 28) ** 2 / 46
      const island = (x - 18) ** 2 / 2 + (y - 25) ** 2 / 4
      const shore = 19 + Number((y >= 23 && y <= 26) || y % 6 > 1)
      if ((x - 46) ** 2 + (y - 26) ** 2 < 4 || (x - 5) ** 2 + (y - 38) ** 2 < 3) return false
      return (
        (x >= 15 && x <= shore && inlet < 1.15 + 0.18 * Math.sin(y) && island >= 1) ||
        (y >= 30 && (x - 23) ** 2 / 26 + (y - 37) ** 2 / 46 < 1 + 0.15 * Math.sin(x)) ||
        (x >= 15 && x <= shore && (x - 18) ** 2 / 10 + (y - 16) ** 2 / 30 < 1) ||
        (x <= 12 && (x - 6) ** 2 / 42 + (y - 37) ** 2 / 50 < 1) ||
        (x >= 38 && (x - 49) ** 2 / 95 + (y - 26) ** 2 / 50 < 1 + 0.14 * Math.cos(y))
      )
    }
    return pellRiver(x, y)
  }
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = pos(x, y),
        v = rand(i)
      const ground: Terrain = road(x, y)
        ? water(x, y)
          ? 'bridge'
          : 'road'
        : water(x, y)
          ? 'river'
          : contains(district.fields, x, y)
            ? 'field'
            : 'meadow'
      tiles.push({ x, y, ground, kind: '', size: 1, seed: Math.floor(v * 65536) })
    }
  const put = (x: number, y: number, kind: string, size = 1, ground: Terrain = 'lot') => {
    if (x < 0 || y < 0 || x + size > N || y + size > N) return
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) if (tiles[pos(x + i, y + j)].ground !== 'meadow') return
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) tiles[pos(x + i, y + j)].ground = ground
    Object.assign(tiles[pos(x, y)], { kind, size })
  }
  put(32, 26, 'townhall', 2)
  put(32, 24, 'shop')
  put(34, 28, 'shop')
  put(32, 30, 'church')
  put(27, 30, 'barn', 2)
  put(28, 15, 'barn', 2)
  put(15, 28, 'watertower')
  put(13, 23, 'church')
  put(30, 21, 'watertower')
  if (dry) {
    put(19, 25, 'barn', 2)
    put(20, 19, 'watertower')
    put(9, 25, 'barn', 2)
    put(26, 37, 'barn', 2)
    put(16, 24, 'house')
    put(19, 28, 'house')
    put(43, 22, 'watertower')
  } else if (iron) {
    put(17, 21, 'watertower')
    put(16, 25, 'church')
    put(19, 22, 'shop')
    put(23, 30, 'shop')
    put(42, 19, 'church')
    put(42, 25, 'watertower')
  } else if (lakes) {
    put(18, 25, 'house')
    put(46, 26, 'church')
    put(5, 38, 'house')
    put(18, 24, 'watertower')
    put(21, 30, 'house')
    put(30, 32, 'shop')
    put(40, 20, 'barn', 2)
  } else {
    put(20, 28, 'house')
    put(30, 25, 'house')
  }
  for (const t of tiles) {
    const { x, y } = t,
      i = pos(x, y)
    if (t.ground === 'field' && (rand(i + 45) > 0.979 || (dry && x === 18 && y === 21))) t.kind = 'tractor'
    if (
      contains(district.blocks, x, y) &&
      rand(i + 534) > 1 - district.occupancy &&
      (road(x + 1, y) || road(x - 1, y) || road(x, y - 1) || road(x, y + 1))
    ) {
      put(x, y, rand(i + 467) > (iron ? 0.66 : 0.78) ? 'shop' : 'house')
    }
  }
  for (const t of tiles) {
    const { x, y } = t,
      i = pos(x, y)
    if (
      t.ground !== 'meadow' ||
      (x >= 21 && x <= 28 && y >= 20 && y <= 28) ||
      (x >= 23 && x <= 25 && y >= 16 && y <= 20)
    )
      continue
    // Keep the original clearing and tree costs around the starter grid.
    const campus = x >= 21 && x <= 28 && y >= 16 && y <= 28
    const near = campus
      ? pellRiver(x - 1, y) || pellRiver(x + 1, y)
      : water(x - 1, y) || water(x + 1, y) || water(x, y - 1) || water(x, y + 1)
    const woods =
      (Math.cos(x * 0.7 + y * 0.34) + Math.sin(y * 0.63 + seed) + Math.cos(x * 0.52 - y * 0.55)) * 0.14
    const town = x >= 30 && x <= 37 && y >= 21 && y <= 35
    const grove = (x === 20 && y >= 21 && y <= 26) || (x === 29 && y >= 20 && y <= 24)
    const density = campus
      ? near
        ? 0.58
        : 0.32 + woods
      : near
        ? 0.78
        : town
          ? 0.22
          : grove && !dry
            ? 0.7
            : district.forest + woods
    if (rand(i + 251) < density) {
      const v = rand(i + 3344)
      const kind =
        near && v < 0.35 ? 'willow' : v < 0.07 ? 'rock' : v < 0.16 ? 'shrubs' : v < 0.55 ? 'pine' : 'oak'
      const local =
        iron && v > 0.25 ? 'pine' : dry && !near && v < 0.56 ? (v < 0.2 ? 'rock' : 'shrubs') : kind
      put(x, y, campus ? kind : local, 1, 'trees')
    }
  }
  // The town reserves two plots. These are drawn separately so that the player
  // can change their use without regenerating the underlying street map.
  for (const kind of ['cemetery', 'playground'] as const) {
    for (const i of lotTiles(lotIndex(actions, kind))) {
      Object.assign(tiles[i], { civic: kind, ground: 'lot', kind: '', size: 1 })
    }
  }
  return tiles
}
