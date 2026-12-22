import { drawFacility } from './sprites.ts'
import { catalog } from './sim.ts'
// Each icon uses a 20-unit pixel grid.
const ink = '#1c2936',
  ivory = '#fff4d2',
  gold = '#ffd050'
const path = (d: string, color = ink) => '<path d="' + d + '" fill="' + color + '"/>'
const p = path
const icons: Record<string, string> = {
  rocket:
    p('M9 0h2v1h1v1h1v2h1v6h1v1h1v2h1v5h-3v-2h-2v2H8v-2H6v2H3v-5h1v-2h1v-1h1V4h1V2h1V1h1z') +
    p('M9 1h2v1h1v2H8V2h1zM6 11h1v4H5v2H4v-4h1v-1h1zM13 11h1v1h1v1h1v4h-1v-2h-2z', '#ed583b') +
    p('M7 4h6v10H7z', '#bdced5') +
    p('M7 4h4v10H7z', ivory) +
    p('M8 6h4v4H8z') +
    p('M9 7h2v2H9z', '#46cbea') +
    p('M8 15h4v3h-1v2H9v-2H8z', '#f48524') +
    p('M9 15h2v3H9z', gold),
  cash:
    p('M1 5h18v12H1z', '#112731') +
    p('M2 6h16v10H2z', '#4ca679') +
    p('M2 5h16v8H2z', '#a5ef9e') +
    p('M4 6h12v1h1v4h-1v1H4v-1H3V7h1z', '#4ba979') +
    p('M8 6h4v1h1v4h-1v1H8v-1H7V7h1zM4 8h1v2H4zM15 8h1v2h-1zM2 14h16v1H2z', '#cefca0'),
  bolt:
    p('M10 1h6l-4 7h5l-11 12 2-9H3z', '#e88829') +
    p('M9 1h6l-5 7h5L7 17l2-7H4z', gold) +
    p('M9 1h3L7 9H5z', '#fff58f'),
  gpu:
    p('M2 5h16v10H2zM5 2h2v16H5zM9 2h2v16H9zM13 2h2v16h-2z', '#86a7bc') +
    p('M4 4h12v12H4z', '#69cce8') +
    p('M6 6h8v8H6z', ink) +
    p('M7 7h6v6H7z', '#359ccb') +
    p('M7 7h6v1H8v4H7z', '#bff8fc'),
  heart:
    p('M2 5h2V3h5v2h2V3h5v2h2v6h-2v2h-2v2h-2v2H8v-2H6v-2H4v-2H2z', '#d2454e') +
    p('M2 5h2V3h5v2h2V3h5v2h1v4h-2v2h-2v2h-2v2H8v-2H6v-2H4v-1H2z', '#ff7775') +
    p('M4 5h3v1H5v2H4z', '#ffecca'),
  cup:
    p('M3 4h14v5h-2v2h-3v2h-1v2h3v2H6v-2h3v-2H8v-2H5V9H3z', '#ed9029') +
    p('M5 2h10v6h-1v2h-2v2H8v-2H6V8H5zM2 4h3v1H3v3h2v1H2zM15 4h3v5h-3V8h2V5h-2zM7 15h6v1H7z', gold) +
    p('M6 3h8v1H8v4H6z', '#fff3b1'),
  select: p('M3 1h2v2h2v2h2v2h2v2h2v2h2v2h-5l3 5-4 1-3-6-3 3z') + p('M4 4l8 8H8l3 5h-1l-3-6-3 3z', 'white'),
  remove:
    p('M4 4h6v5h3V6h2v7h2v3h-3v-1h-1v2H2v-1H1v-5h1V7h2zM17 10h2v7h-3v-3h1z') +
    p('M3 8h2V5h5v5h3v3H2V9h1z', gold) +
    p('M5 6h4v4H5zM17 11h1v5h-1z', '#7b9fa2') +
    p('M3 14h9v2H3z', '#8b8890') +
    p('M6 6h2v4H6zM3 11h9v1H3z', '#f8f2cd'),
  calendar:
    p('M2 4h16v14H2z') +
    p('M3 7h14v10H3z', ivory) +
    p('M3 4h14v4H3z', '#e46446') +
    p('M5 2h2v4H5zM13 2h2v4h-2zM5 10h2v2H5zM9 10h2v2H9zM13 10h2v2h-2zM5 13h2v2H5zM9 13h2v2H9z'),
  contracts:
    p('M2 4h16v13H2z') +
    p('M3 5h14v11H3z', '#f4bd46') +
    p('M3 5l7 7 7-7z', '#ffe795') +
    p('M3 6l7 6 7-6v2l-7 6-7-6z', '#9c5d31'),
  research:
    p('M6 2h8v2h-1v4l5 8v2H2v-2l5-8V4H6z') +
    p('M8 4h4v5l4 7H4l4-7z', '#a5d6e1') +
    p('M7 11h6l3 5H4z', '#369c87') +
    p('M9 5h1v5H9zM8 13h2v1H8zM11 11h1v1h-1z', '#faffdf'),
  council:
    p('M1 7l9-6 9 6v2H1zM2 16h16v2H2zM4 9h3v7H4zM9 9h3v7H9zM14 9h3v7h-3z') +
    p('M3 7l7-4 7 4zM5 9h1v6H5zM10 9h1v6h-1zM15 9h1v6h-1zM3 16h14v1H3z', '#8aa3b0'),
  finance:
    p('M2 10h4v7H2zM8 6h4v11H8zM14 2h4v15h-4z') +
    p('M3 11h2v5H3z', '#f17e4b') +
    p('M9 7h2v9H9z', '#fab535') +
    p('M15 3h2v13h-2z', '#47b180'),
  layers:
    p('M1 7l9-5 9 5-9 5zM1 11v-2l9 5 9-5v2l-9 5zM1 15v-2l9 5 9-5v2l-9 5z') +
    p('M5 7l5-3 5 3-5 3z', '#8fc26b'),
  minus: p('M4 9h12v2H4z'),
  plus: p('M4 9h12v2H4zM9 4h2v12H9z'),
  home: p('M2 7V3h5v2H4v3H2zM13 3h5v5h-2V5h-3zM2 12h2v3h3v2H2zM16 12h2v5h-5v-2h3zM8 8h4v4H8z'),
  sound: p('M2 8h3l5-5v14l-5-5H2zM12 7h2v6h-2zM15 5h1v2h1v6h-1v2h-1z', ivory),
  mute: p('M2 8h3l5-5v14l-5-5H2zM12 7h2v2h-2zM16 7h2v2h-2zM14 9h2v2h-2zM12 11h2v2h-2zM16 11h2v2h-2z', ivory),
  moon: p(
    'M10 2H7v1H5v2H3v3H2v4h1v3h2v2h3v1h5v-1h2v-2h2v-3h-5v-1h-2V9H8V5h2zM15 3h1v2h2v1h-2v2h-1V6h-2V5h2z',
    ivory,
  ),
  sun: p(
    'M8 5h4v1h2v2h1v4h-1v2h-2v1H8v-1H6v-2H5V8h1V6h2zM9 1h2v3H9zM9 16h2v3H9zM1 9h3v2H1zM16 9h3v2h-3zM3 3h2v2H3zM15 3h2v2h-2zM3 15h2v2H3zM15 15h2v2h-2z',
    gold,
  ),
  menu: p('M3 4h14v2H3zM3 9h14v2H3zM3 14h14v2H3z', ivory),
  close: p('M4 3l6 6 6-6 1 1-6 6 6 6-1 1-6-6-6 6-1-1 6-6-6-6z', ivory),
  pause: p('M5 4h4v12H5zM11 4h4v12h-4z'),
  play: p('M6 4l10 6-10 6z'),
  fast: p('M2 4l8 6-8 6zM10 4l8 6-8 6z'),
  fastest: p('M1 4l6 6-6 6zM7 4l6 6-6 6zM13 4l6 6-6 6z'),
  arrow: p('M7 4l6 6-6 6-2-2 4-4-4-4z', ivory),
}
const cache: Record<string, string> = {}
export function icon(name: string) {
  if (cache[name]) return cache[name]
  if (name in catalog) {
    const canvas = document.createElement('canvas'),
      s = ['hall', 'substation', 'solar', 'grid'].includes(name) ? 140 : name === 'wind' ? 104 : 80
    canvas.width = canvas.height = s
    drawFacility(
      canvas.getContext('2d')!,
      name,
      s / 2,
      s / 2 + (name === 'wind' ? 30 : 12),
      450,
      1,
      true,
      name === 'line' ? 10 : 0,
    )
    return (cache[name] = '<img class="ico facility" alt="" src="' + canvas.toDataURL() + '">')
  }
  return (cache[name] =
    '<svg aria-hidden="true" class="ico" viewBox="0 0 20 20" shape-rendering="crispEdges">' +
    icons[name] +
    '</svg>')
}
