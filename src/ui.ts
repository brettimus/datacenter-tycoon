import { flights, launchBlock, lot, notices, padLine, padPrice, pavingPrice } from './civic.ts'
import { advice, plot, target } from './guide.ts'
import { route } from './routing.ts'
import { bid, payment } from './rush.ts'
import { refits } from './refits.ts'
import { deals } from './deals.ts'
import type { Tile } from './world.ts'
import { ribbons, type Records } from './records.ts'
import { projects, blockResearch, risk } from './research.ts'
import {
  clamp,
  catalog,
  localize,
  compute,
  kinds,
  number,
  money,
  date,
  scenarios,
  weather,
  daysInMonth,
  quote,
  counter,
  parkBuffer,
  type State,
  type Stats,
  type Building,
  type Kind,
  policies,
  policyBlock,
  canUpgrade,
  upgradeCost,
  refund,
} from './sim.ts'
import { events, clients } from './press.ts'
import { portrait } from './portraits.ts'
import { icon } from './icons.ts'
import type { Tool, Scene } from './scene.ts'
export const tools: Tool[] = ['select', ...kinds.slice(0, -1), 'remove']
export const toolName = (k: Tool) => (k === 'select' ? 'Select' : k === 'remove' ? 'Bulldoze' : catalog[k][0])
export const short = (n: number) =>
  n >= 1000000 ? '$' + (n / 1000000).toFixed(1) + 'M' : n >= 1000 ? '$' + number(n / 1000) + 'k' : money(n)
const btn = (a: string, html: string, block = false, cls = '') =>
  `<button class="btn ${cls}" data-a="${a}" ${block ? 'disabled' : ''}>${html}</button>`
const row = (label: string, value: string, cls = '') =>
  `<div class="row ${cls}"><span>${label}</span><b>${value}</b></div>`
const signed = (n: number) => (n > 0 ? '+' : '') + number(n)
const income = (n: number) => (n > 0 ? '+' : '') + money(n)
export function forecast(s: State, t: Stats, sites: Building[]) {
  const after = compute({ ...s, buildings: s.buildings.concat(sites) })
  const b = sites[0]
  if (b?.kind === 'park') return '+4 approval · −' + parkBuffer(t.taken, b.x, b.y) + ' noise'
  if (after.offline > t.offline) return 'Needs power'
  const delta = after.gpus - t.gpus
  return (delta ? signed(delta) + ' GPUs · ' : '') + income(after.net - t.net) + '/mo'
}
const financial = (n: number) => (n >= 0 ? 'good' : 'bad')
const check = (label: string, value: string, ok: boolean) =>
  row((ok ? '✓  ' : '□  ') + label, value, ok ? 'good' : '')
const port = (i: number) => `<img class="portrait" src="${portrait(i)}" alt="">`
function meter(value: number, max: number) {
  return `<div class="meter"><div style="width:${Math.min(100, (value / max) * 100)}%"></div></div>`
}
export function problem(t: Stats) {
  if (t.offline) return t.offline + ' site' + (t.offline > 1 ? 's' : '') + ' without power'
  if (t.load > t.available) return 'Short by ' + (t.load - t.available) + ' MW'
  if (t.cooling < t.racks * 1000) return 'More cooling needed'
  if (t.gpus - t.idle < t.committed) return number(t.committed - t.gpus + t.idle) + ' GPUs short on orders'
  if (t.support < t.limit) return 'Building permits frozen'
  if (!t.halls) return 'Build a data hall'
  return ''
}
function specs(k: Kind, s: State) {
  const benefits = {
    hall: '+1,000 GPUs · ' + (s.policies.includes('efficient') ? 5 : 6) + ' MW · −3 approval',
    grid: s.quota + ' MW',
    cooling:
      'Cools ' +
      number((s.scenario === 1 ? 1000 : 2000) + (s.policies.includes('liquid') ? 1000 : 0)) +
      ' GPUs · ' +
      (s.policies.includes('fans') ? '0.5' : '1') +
      ' MW',
    line: 'Drag to connect multiple plots',
    substation: '+' + (s.policies.includes('island') ? 25 : 20) + ' MW distribution',
    wind: '3–9 MW · −3 approval',
    solar: s.policies.includes('tracking') ? '4–8 MW' : '2–6 MW',
    battery: '4 MW peak reserve',
    park: '+4 approval · −3 noise beside a hall or turbine, −1 elsewhere',
    office: '+10% spot price · counteroffers · 1 MW',
  }
  return benefits[k] + ' · ' + short(catalog[k][4]) + '/mo'
}
export function hud(s: State, t: Stats, g: Scene, speed: number, audio: boolean, undo: boolean) {
  const job = advice(s, t),
    m = job.goal,
    sc = scenarios[s.scenario],
    guided = g.marker && g.marker.kind === g.tool,
    call = s.rush || s.call || s.receipt,
    issue = s.actions.pad && !t.padLive ? 'Launchpad disconnected' : problem(t),
    tool = g.tool
  const metric = (action: string, image: string, label: string, value: string, tip: string, cls = '') =>
    `<button data-a="${action}" class="metric ${cls}" data-tip="${tip}">${icon(image)}<span><small>${label}</small><strong>${value}</strong></span></button>`
  const util = (a: string, id: string, name: string, active = false) =>
    `<button data-a="${a}" class="square ${active ? 'active' : ''}" aria-label="${name}" data-tip="${name}">${icon(id)}</button>`
  return `<header>
  <button class="brand" data-a="menu" aria-label="Datacenter Tycoon menu"><img alt="" src="/rack.svg"><span>DATACENTER <em>TYCOON</em></span></button>
  <div class="metrics">
   ${metric('finance', 'cash', 'Cash', money(s.cash), money(t.net) + ' per month • Finances', s.cash < 0 ? 'danger' : '')}
   ${metric('grid', 'bolt', 'Power', t.load + '<i> / </i>' + t.available + ' <i>MW</i>', 'Grid allocation ' + s.quota + ' MW · Substation limit ' + t.transformer + ' MW · ' + weather[s.weather], t.load > t.available ? 'danger' : '')}
   ${metric('capacity', 'gpu', 'GPUs online', number(t.gpus), number(t.free) + ' GPUs on the spot market')}
   ${metric('council', 'heart', 'Approval', t.support + '%', 'County council • Permits need ' + t.limit + '% approval', t.support < t.limit ? 'danger' : '')}
  </div>
  <div class="actions"><button data-a="guide" class="square help" aria-label="Field guide" data-tip="Field guide and controls">?</button>${util('audio', audio ? 'sound' : 'mute', audio ? 'Mute sound' : 'Enable sound')}${util('night', g.night ? 'sun' : 'moon', g.night ? 'Day view' : 'Night view')}${util('menu', 'menu', 'Game menu')}</div>
 </header>
 <aside>
  <div class="panel quest">
    <button class="bar" data-a="mission" data-tip="County charter and rewards">${icon('cup')}<small>${s.won ? 'Charter secured' : s.scenario === 3 ? 'Free play' : sc.name}</small>${icon('arrow')}</button>
    <div class="goal">
    <button data-a="details" class="summary" aria-label="Objective details">
      <strong>${m?.title || 'County records'}</strong>
      ${m ? meter(m.value, m.max) + `<div class="count">${m.max === 1 ? m.detail : number(m.value) + ' / ' + number(m.max) + ' ' + (m.title === 'More headroom' ? 'MW' : m.title === 'Deliver the goods' ? 'orders' : s.rank === 2 ? 'MW' : 'GPUs')}${m.reward ? '<b>+' + short(m.reward) + '</b>' : ''}</div>` : ''}
    </button>
    <div class="instruction">${guided ? 'Tap the + to build. You can also pick your own plot.' : job.hint}</div>
    ${guided ? btn('atmarker', 'Build on + · ' + short(quote(s, t, g.world, g.marker!).cost), false, 'primary') : btn(job.action, job.label, false, 'primary')}
    </div>
  </div>
  ${issue ? `<button data-a="${s.actions.pad && !t.padLive ? 'launchpad' : 'status'}" class="alert">! &nbsp;${issue} &nbsp;›</button>` : ''}
  ${undo ? '<button class="btn undo" data-a="undo">↶ &nbsp; Undo last change</button>' : ''}
 </aside>

 <nav class="panel offices">
   ${['contracts', 'council', 'finance', 'research'].map((a, i) => `<button data-a="${a}" aria-label="${['Contracts', 'Politics', 'Finances', 'Research'][i]}">${icon(a)}<span>${['Contracts', 'Politics', 'Finances', 'Research'][i]}</span>${i === 3 && (s.actions.labDone || s.study) ? '<b class="lab">' + (s.study ? (t.research ? s.study.months + '/' + projects[s.study.index].months : '!') : '✓') + '</b>' : !i && s.offers.length ? `<b>${s.offers.length}</b>` : ''}</button>`).join('')}
 </nav>
 <div class="messages">
 ${call ? `<button class="panel call ${s.call ? 'ringing' : ''}" data-a="phone">${port(call.client)}<div><small>${s.call ? 'Rush call' : s.receipt ? 'Receipt' : t.rushCash > 0 ? 'Ready' : 'Short batch'}</small><b>${s.call ? clients[call.client].company : s.receipt ? income(s.receipt.paid) : number(t.rushUnits) + ' / ' + number(call.qty)}</b>${s.receipt ? '' : `<span id="remaining">${daysInMonth(s.month) + 1 - Math.floor(s.day)}d left</span>`}</div></button>` : ''}
 ${s.weather === 3 ? `<button class="alert" data-a="grid">Grid cut · −${s.quota - t.supply} MW</button>` : ''}
 ${s.overdrive ? `<button class="alert" data-a="status">Overdrive on</button>` : ''}
 </div>
 <div class="panel time">
   <button class="date" data-a="news">${icon('calendar')}<span id="date">${date(s)}</span></button>
   <div class="speeds">${['pause', 'play', 'fast', 'fastest'].map((a, i) => util('speed:' + i, a, ['Pause', 'Play', 'Fast • 3×', 'Fastest • 8×'][i], i === speed)).join('')}</div>
 </div>
 <div class="tools panel">
   ${tools.map((k, i) => `<button class="tool ${tool === k ? 'active' : ''}" data-a="tool:${k}" aria-label="${toolName(k)}" aria-pressed="${tool === k}" data-tip="${k === 'select' ? 'Inspect or upgrade a site' : k === 'remove' ? 'Remove a site for salvage' : toolName(k) + ' • ' + money(catalog[k][1]) + ' • ' + catalog[k][2] + '×' + catalog[k][2] + ' • ' + specs(k, s)}">${icon(k)}<span>${k === 'line' ? 'Power line' : k === 'remove' ? 'Bulldoze' : toolName(k)}</span></button>`).join('')}
   <button class="tool projects" data-a="projects" aria-label="Projects" data-tip="County projects • Launchpad and cemetery • P">${icon('rocket')}<span>Projects</span></button>
 </div>
 ${g.visit && tool === 'select' ? `<button class="hint site-tag" data-a="${g.visit === 'cemetery' ? 'cemetery' : 'launchpad'}">${icon(g.visit === 'cemetery' ? 'contracts' : 'rocket')}<b>${g.visit === 'cemetery' ? (s.actions.paved ? 'Memorial parking' : 'Plot 14') : s.actions.pad ? 'Mission control' : 'Playground'}</b>${g.visit === 'cemetery' ? (s.actions.paved ? money(t.parking) + ' / mo' : 'Cemetery') : s.actions.pad ? number(t.orbital) + ' GPUs in orbit' : 'Launchpad plans'} ${icon('arrow')}</button>` : ''}
 <div class="view panel">${util('layer', 'layers', g.layer === 'normal' ? 'Show power grid' : g.layer === 'power' ? 'Show plots' : 'Normal view', g.layer !== 'normal')}${util('home', 'home', 'Center campus')}${util('out', 'minus', 'Zoom out')}${util('in', 'plus', 'Zoom in')}</div>
 ${tool === 'select' ? '' : `<div class="hint"><b>${toolName(tool)} ${tool === 'remove' ? '' : money(catalog[tool][1])}</b> ${tool === 'remove' ? 'Select a site to remove it.' : specs(tool, s)}<button data-a="tool:select" aria-label="Cancel construction">×</button></div>`}`
}
export type Options = {
  best: Records
  night: boolean
  audio: boolean
  music: boolean
  reduced: boolean
  slot: string
  slowCalls: boolean
  world: Tile[]
}
function poles(n: number) {
  return n + (n === 1 ? ' pole' : ' poles')
}
function constraint(after: Stats) {
  if (after.cooling < after.racks * 1000)
    return `<p class="bad">Cooling covers ${number(after.cooling)} GPUs. Add a tower or upgrade one to use all the racks.</p>`
  if (after.load > after.available)
    return `<p class="bad">${after.load - after.available} MW short. ${after.load > after.transformer ? 'Upgrade a substation.' : 'Add power or ask the council for a larger allocation.'}</p>`
  return ''
}

function rescue(s: State, t: Stats, world: Tile[]) {
  if (!s.rush || t.rushCash > 0) return ''
  const needed = s.rush.qty
  const picks: { action: string; label: string; served: number; cost: number }[] = []
  for (const k of ['hall', 'cooling', 'substation', 'solar', 'wind'] as const) {
    const b = target(s, t, k)
    const site = plot(s, t, world, k, innerWidth < 580)
    const trySite = (loc: Building, upgrade: boolean) => {
      const cost = upgrade ? upgradeCost(loc) : quote(s, t, world, loc).cost
      if (cost > s.cash || (k === 'hall' && t.support < t.limit)) return
      const buildings = upgrade
        ? s.buildings.map((v) => (v === loc ? { ...v, level: v.level + 1 } : v))
        : s.buildings.concat(loc)
      const after = compute({ ...s, buildings })
      if (after.rushUnits <= t.rushUnits) return
      picks.push({
        action: (upgrade ? 'inspect:' : 'suggest:') + k,
        label: (upgrade ? 'Upgrade ' : 'Build ') + catalog[k][0].toLowerCase(),
        cost,
        served: after.rushUnits,
      })
    }
    if (b) trySite(b, true)
    if (site) trySite(site, false)
  }
  const drive = compute({ ...s, overdrive: !s.overdrive })
  const info = (qty: number) => (qty >= needed ? 'Ready' : number(needed - qty) + ' still short')
  const helpful = picks.sort((a, b) => b.served - a.served || a.cost - b.cost).slice(0, 2)
  const lines = helpful
    .map((p) =>
      btn(
        p.action,
        `${p.label} · ${money(p.cost)}<span>${number(p.served)} / ${number(needed)} GPUs · ${info(p.served)}</span>`,
        false,
        'choice',
      ),
    )
    .join('')
  return `<h3>Dispatch options</h3>${t.offline ? btn('repair', 'Connect a site') : ''}${row(s.overdrive ? 'Switch off' : 'Overdrive', info(drive.rushUnits), drive.rushCash > 0 ? 'good' : 'bad')}${drive.rushCash > 0 ? btn('drive', s.overdrive ? 'Switch off overdrive' : 'Run hot · ' + money(drive.overtime) + ' · −4 approval', false, 'primary') : ''}${lines}${!lines && drive.rushCash < 0 ? btn('status', 'Check campus limits') : ''}`
}

function operations(s: State, t: Stats, dispatch = false) {
  const after = compute({ ...s, overdrive: !s.overdrive })
  const on = s.overdrive ? t : after
  return `<article class="drive"><h2>Overdrive${s.overdrive ? ' · On' : ''}</h2><p>Run cooled racks 25% faster until month end. Each 1,000 connected ground GPUs need 2 extra MW. The December vote counts boosted output.</p>${row('While boosted', on.load + ' / ' + on.available + ' MW', on.load > on.available ? 'bad' : '')}${row('Overtime • −4 approval', money(-on.overtime))}${row(s.overdrive ? 'Switching off' : 'Switching on', signed(after.gpus - t.gpus) + ' GPUs · ' + income(after.net - t.net) + ' net', financial(after.net - t.net))}${dispatch && t.rushCash < 0 && after.rushCash > 0 ? '' : btn('drive', s.overdrive ? 'Switch off' : 'Run hot this month', !t.racks)} </article>`
}
export function panel(id: string, s: State, t: Stats, opts: Options, selected?: Building, result = '') {
  const sc = scenarios[s.scenario]
  const section = (title: string, html: string, fixed = false) =>
    `<div class="bar"><h1 id="page-title">${title}</h1>${fixed ? '' : `<button data-a="close" aria-label="Close">${icon('close')}</button>`}</div><div class="page">${html}</div>`
  const stack = (html: string) => `<div class="stack">${html}</div>`
  const job = advice(s, t),
    goal = job.goal
  const path =
    selected && (id === 'site' || id === 'connection') ? route(s, t, opts.world, selected) : undefined
  switch (id) {
    case 'projects': {
      const parking = s.actions.paved
      return section(
        'County projects',
        `<p class="works-budget">${sc.name} · ${money(s.cash)} · ${t.support}% approval</p>
        <button data-a="cemetery" class="lot-card"><canvas width="142" height="106" data-lot="${parking ? 'paved' : 'cemetery'}"></canvas><div><small>Plot 14</small><h2>${parking ? 'Memorial parking' : 'Lutheran cemetery'}</h2><p>${parking ? money(t.parking) + ' a month from parking.' : 'Pave four plots for parking or construction.'}</p></div>${icon('arrow')}</button>
        <button data-a="launchpad" class="lot-card"><canvas width="142" height="${s.actions.pad ? 160 : 106}" data-lot="${s.actions.pad ? 'pad' : 'playground'}"></canvas><div><small>${s.actions.pad ? 'Mission control' : 'County playground'}</small><h2>${s.actions.pad ? 'Orbital data center' : 'Build a launchpad'}</h2><p>${s.actions.pad ? number(t.orbital) + ' GPUs in orbit. ' + (s.actions.modules === 3 ? 'Station complete.' : launchBlock(s, t) || 'Ready to launch.') : 'Replace the swings. Send a data center into orbit.'}</p></div>${icon('arrow')}</button>
        <p class="note">Select either site on the map or press P to return here.</p>`,
      )
    }
    case 'cemetery': {
      const done = s.actions.paved
      const hall = done && t.parking === 4000 ? quote(s, t, opts.world, lot(s, 'cemetery')) : undefined
      const construct = !t.parking
        ? '<p>All four spaces are occupied. The meter reader still comes by.</p>'
        : !hall
          ? '<p>Select a tool and build on any empty space.</p>'
          : hall.error
            ? `<p>Data hall · ${hall.error}</p>`
            : btn('onlot', 'Build a data hall · ' + money(hall.cost), false, 'primary')
      const choice = (memorial: boolean) => {
        const cost = pavingPrice(memorial)
        const loss = memorial ? 4 : 14
        const after = clamp(Math.max(0, s.approval - loss) + t.units('park') * 4, 0, 100)
        return btn(
          'pave:' + (memorial ? 1 : 0),
          `${memorial ? 'Pave with a memorial garden' : 'Pave over the cemetery'} · ${money(cost)}<span>Approval ${t.support}% → ${after}%${after < t.limit ? ' · Hall permits will freeze' : ''}</span>`,
          cost > s.cash,
          memorial ? 'choice' : 'choice warn',
        )
      }
      return section(
        done ? 'Memorial parking' : 'Plot 14',
        `<div class="lot-card"><canvas width="142" height="106" data-lot="${done ? 'paved' : 'cemetery'}"></canvas><div><small>${done ? 'Family of Plot 14' : 'Lutheran cemetery'}</small><p>${done ? (done === 2 ? notices.memorial : notices.paved) : 'The deed promises a quiet spot in perpetuity. The county attorney has circled “quiet.”'}</p></div></div>
        ${done ? row('Meter revenue', money(t.parking) + ' / mo', 'good') : row('Cash available', money(s.cash))}
        <p>Each empty plot earns $1,000 a month. You can build on all four paved plots. Occupied plots lose their parking fees.</p>
        ${done ? construct : choice(false) + choice(true)}
        ${stack(btn('find:cemetery', 'Show on map') + btn('projects', 'All projects'))}`,
      )
    }
    case 'launchpad':
    case 'arrived': {
      const count = s.actions.modules || 0
      const pad = s.actions.pad
      const f = flights[count]
      const prev = flights[count - 1]
      const line = padLine(s, t, opts.world)
      const block = launchBlock(s, t)
      const net =
        f && pad && t.padLive
          ? compute({ ...s, actions: { ...s.actions, modules: count + 1 } }).net - t.net
          : 0
      const shortage = t.load + 2 - t.available
      const buy = (swings: boolean) => {
        const total = padPrice(swings) + line.cost
        const after = clamp(Math.max(0, s.approval - (swings ? 1 : 10)) + t.units('park') * 4, 0, 100)
        return btn(
          'pad:' + (swings ? 1 : 0),
          `${swings ? 'Build and replace the swings' : 'Build on the playground'} · ${money(total)}<span>With first flight ${money(total + flights[0].price)}${total + flights[0].price > s.cash ? ' · Short ' + money(total + flights[0].price - s.cash) : ''}</span><span>Approval ${t.support}% → ${after}%${after < t.limit ? ' · Hall permits will freeze' : ''}</span>`,
          !!line.error || total > s.cash,
          swings ? 'choice' : 'choice warn',
        )
      }
      const orbit = `<div class="orbit"><canvas width="280" height="110" id="orbit" aria-label="Orbital data center • ${count} modules"></canvas><small>Low Earth orbit</small><b>${number(t.orbital)} GPUs</b></div>`
      const repair = !t.padLive
        ? line.error
          ? `<p class="bad">${line.error} Clear a path to the grid.</p>`
          : btn('pad:2', 'Reconnect launchpad · ' + money(line.cost), line.cost > s.cash, 'primary') +
            (line.cost > s.cash ? btn('finance', 'Visit the bank') : '')
        : ''
      const action = !f
        ? '<p class="good">The station has all three modules.</p>' + repair
        : repair ||
          `<h3>Flight ${count + 1} · ${f.name}</h3>${row('Server module · +1,500 GPUs', money(f.price))}${row('Change in monthly profit at current rates', income(net), financial(net))}
       ${btn('launch', block || 'Launch module · ' + money(f.price), !!block, 'primary')}
       ${block ? (s.actions.nextFlight > s.month ? btn('month', 'Run to month end') : t.load > t.available ? btn('status', 'Check the grid') : btn('finance', 'Visit the bank')) : ''}`
      return section(
        pad ? 'Mission control' : 'Playground launchpad',
        pad
          ? `${orbit}
        <p class="quote">“${prev ? prev.quote : (pad === 2 ? notices.swings : notices.pad).slice(1, -1)}” <b>— ${prev ? prev.by : pad === 2 ? 'School principal' : 'County clerk'}</b></p>
        ${row('Cash available', money(s.cash))}${action}
        <p class="note">Each module costs $12,000 per month. Solar panels and radiators keep the servers online through grid cuts. They fill orders, run research and count toward the charter. Flights are two months apart.</p>
        ${row('Launchpad', t.padLive ? '2 MW · $1,500 / mo' : 'Disconnected', t.padLive ? '' : 'bad')}
        ${stack(btn('find:playground', 'Show launchpad') + btn('projects', 'All projects'))}`
          : `<div class="lot-card"><canvas width="142" height="106" data-lot="playground"></canvas><div><small>Parks department</small><p>The sign says ages 5 to 12. The launch crew has requested a waiver.</p></div></div>
        <p>Build a launchpad on the playground. The first flight costs another ${money(flights[0].price)} and puts 1,500 solar-powered GPUs in orbit.</p>
        ${row('Cash available', money(s.cash))}${row('Launchpad upkeep', '2 MW · $1,500 / mo')}
        ${line.error ? `<p class="bad">${line.error} Clear a path to the grid.</p>` : row('Power line included · ' + poles(line.list.length), money(line.cost))}
        ${shortage > 0 ? `<p class="bad">The pad will put you ${number(shortage)} MW over capacity. Add power before launch.</p>` : ''}
        ${buy(false)}${buy(true)}<p class="note">The school will take replacement swings across town.</p>
        ${padPrice(true) + line.cost + flights[0].price > s.cash ? btn('finance', 'Visit the bank') : ''}
        ${stack(btn('find:playground', 'Show on map') + btn('projects', 'All projects'))}`,
      )
    }

    case 'connection': {
      if (!selected || !path) return ''
      const b = selected
      const cost = quote(s, t, opts.world, b).cost
      return section(
        'Power line needed',
        `<div class="person site">${icon(b.kind)}<div><small>Plot ${b.x}, ${b.y}</small><h2>${catalog[b.kind][0]}</h2></div></div>
        <p>Buildings need an edge on a live line or substation. A hall can’t pass power to its neighbor.</p>
        ${row('Construction', money(cost))}
        ${path.error ? `<p class="bad">${path.error}</p>` : row('Cheapest line • ' + poles(path.list.length), money(path.cost)) + row('After connection', forecast(s, t, [b, ...path.list])) + btn('build:wire', 'Build and connect • ' + money(cost + path.cost), cost + path.cost > s.cash, 'primary')}
        ${path.error ? '' : constraint(compute({ ...s, buildings: s.buildings.concat(b, path.list) }))}
        ${btn('build:alone', 'Build without power • ' + money(cost))}${btn('close', 'Pick another plot')}`,
      )
    }
    case 'phone': {
      const c = s.rush || s.call || s.receipt
      if (!c) return ''
      const d = deals[c.client],
        v = clients[c.client]
      const contact = `<div class="person">${port(c.client)}<div><small>${v.company}</small><h2>${v.name}</h2></div></div>`
      if (s.receipt) {
        const { paid, credit, double } = s.receipt
        return section(
          'Rush receipt',
          contact +
            `<p class="story">${paid > 0 ? d.success : d.failure}</p>` +
            row(d.title, income(paid), financial(paid)) +
            (credit
              ? '<p class="good">Three double jobs. The county credited one contract.</p>'
              : double && paid > 0
                ? row('Double jobs toward a contract', String(s.actions.rushBig % 3) + ' / 3')
                : '') +
            btn('hang', 'File receipt', false, 'primary'),
        )
      }
      const deadline = `${date({ ...s, day: daysInMonth(s.month) })}`
      const delivery =
        `<h3>Due ${deadline}</h3>` + row('Spare after orders and lab', number(t.free + t.rushUnits) + ' GPUs')
      const stakes = `<p class="note">Orders and the lab go first. If you miss the deadline, you lose the batch’s spot sales and pay the full fine. Three doubles earn one contract credit.</p>`
      if (s.rush) {
        const ok = t.rushCash > 0
        return section(
          d.title,
          contact +
            delivery +
            meter(t.rushUnits, c.qty) +
            row(
              ok ? 'Ready to ship' : number(c.qty - t.rushUnits) + ' short',
              number(t.rushUnits) + ' / ' + number(c.qty) + ' GPUs',
              ok ? 'good' : 'bad',
            ) +
            row('If delivered', income(payment(s.rush, true)), 'good') +
            row('If short', money(payment(s.rush, false)), 'bad') +
            rescue(s, t, opts.world) +
            btn(
              'month',
              ok ? 'Run to month end' : 'Close short · ' + money(t.rushCash),
              false,
              ok ? 'primary' : 'warn',
            ) +
            btn('close', 'Back to campus') +
            operations(s, t, true) +
            stakes,
        )
      }
      const offer = (double: boolean) => {
        const job = bid(c, double)
        const after = compute({ ...s, rush: job })
        const gap = job.qty - t.free
        return btn(
          double ? 'take:double' : 'take:single',
          `${double ? 'Promise double' : 'Take the job'} · ${number(job.qty)} GPUs<span>${income(payment(job, true))} delivered · ${money(payment(job, false))} if short</span><span class="${gap > 0 ? 'bad' : 'good'}">${gap > 0 ? number(gap) + ' short' : 'Fits now'} · ${income(after.net - t.net)} net change</span>`,
          false,
          'choice ' + (gap > 0 ? 'warn' : 'primary'),
        )
      }
      return section(
        d.title,
        contact +
          `<p class="story">“${d.pitch}”</p><p class="note">P.S. ${d.conditions}</p>` +
          delivery +
          offer(false) +
          offer(true) +
          btn('hang', 'Pass • No charge') +
          stakes,
      )
    }

    case 'menu':
      return section(
        'Datacenter Tycoon',
        `<p>${sc.name} &nbsp; • &nbsp; ${date(s)} &nbsp; • &nbsp; ${money(s.cash)}</p>
     ${stack(btn('resume', 'Resume game', false, 'primary') + btn('mission', 'County charter') + btn('guide', 'Field guide') + btn('save', 'Save a snapshot') + btn('load', 'Load snapshot' + (opts.slot ? ' • ' + opts.slot : ''), !opts.slot) + btn('new', 'New game'))}
     ${btn('awards', 'County records · ' + opts.best.ribbons.filter(Boolean).length + ' / ' + ribbons.length + ' ribbons')}<h3>Settings</h3><div class="settings">${btn('audio', 'Sound ' + (opts.audio ? 'on' : 'off'))}${btn('music', 'Music ' + (opts.music ? 'on' : 'off'))}${btn('motion', 'Motion ' + (opts.reduced ? 'reduced' : 'full'))}${btn('night', opts.night ? 'Day view' : 'Night view')}</div>${btn('slowcalls', 'Slow clock for calls · ' + (opts.slowCalls ? 'On' : 'Off'))}<p class="note">Calls slow fast-forward to 1× when enabled. The game saves automatically in this browser. You can also keep one separate snapshot.</p>`,
      )
    case 'awards':
      return section(
        'County records',
        `<h3>Fastest charter</h3>${scenarios
          .slice(0, 3)
          .map((v, i) =>
            check(
              v.name,
              opts.best.times[i] ? opts.best.times[i] + ' months' : 'Pending',
              !!opts.best.times[i],
            ),
          )
          .join('')}
     <h3>Blue ribbons</h3><p class="note">Records stay in this browser across campaigns. The county fair judges at month end. Free play does not count.</p>
     ${ribbons.map(([name, detail], i) => `<article><small class="${opts.best.ribbons[i] ? 'good' : ''}">${opts.best.ribbons[i] ? '✓ Awarded' : 'Open'}</small><h2>${name}</h2><p>${detail}</p></article>`).join('')}${btn('menu', 'Game menu')}`,
      )
    case 'new':
      return section(
        'New game',
        `<p>Choose a county to replace the current game. Your saved snapshot stays available.</p>${scenarios.map((v, i) => `<article><h2>${v.name}</h2><p>${v.blurb}</p>${row(money(v.cash) + ' • ' + v.grid + ' MW', v.months ? v.months + ' months' : 'No deadline')}${btn('start:' + i, 'Start ' + v.name, false, 'primary')}</article>`).join('')}`,
      )
    case 'guide':
      return section(
        'Field guide',
        `<h2>Your first expansion</h2><p>Choose Data hall. Place it on the marked plot by the yellow substation. You can also select your current hall to add a floor.</p>
   <h3>County projects</h3><p>Press P or select the rocket in the toolbar. You can pave the cemetery for parking or build a launchpad on the playground. Send up to three server modules into low Earth orbit.</p>${btn('projects', 'County projects')}
   <h3>Power</h3><p>Lay lines from the regional tower or any connected substation. Drag to run several poles. Facilities need direct edge contact with a live pole, substation or grid. Buildings do not pass power along.</p>
   <p>Every substation level handles ${s.policies.includes('island') ? 25 : 20} MW. Your grid allocation and generators supply the power. The smaller of those limits sets your capacity. A shortage slows all halls.</p>
   <h3>Orders</h3><p>Unbooked GPUs sell automatically. Billionaires pay more, but they sometimes walk away. A default costs one invoice and ties up the racks for another month. A missing GPU costs ${money(t.fine)} each month. Orders get priority in signing order.</p>
   <h3>Rush calls</h3><p>Answer a call to bid for a one-month batch. Regular orders and research come first. Deliver three double jobs to earn one contract credit. Use Power to turn on overdrive for one month. Check the net change before you commit.</p>
   <h3>Finding your way</h3><p>Choose the county name for your charter. Select a building to upgrade it or buy a power line. Select Power or GPUs for a breakdown. The date opens your ledger. A checkmark at the lab means a project finished.</p>
   <h3>Votes</h3><p>A park beside a hall or turbine absorbs three noise points. Other parks absorb one each. Fund the fair to win votes. Each January a public vote adjusts grid capacity. Keep 60% approval to qualify for the county charter.</p>
   <h3>Controls</h3><p>Drag the map or use WASD. Scroll or pinch to zoom. Right-click or press Esc to cancel. Space pauses the clock. Keys 1–9 select building tools. Press G for the grid, N for night view, and H to return home. Undo reverses your last site change before another transaction or month end.</p>
   ${btn('mission', 'View charter', false, 'primary')}`,
      )
    case 'details':
    case 'mission':
      return section(
        sc.name + ' • Charter',
        `${goal ? `<article><small>Current objective · ${money(goal.reward)} bonus</small><h2>${goal.title}</h2><p>${goal.detail}.</p>${meter(goal.value, goal.max)}<p>${job.hint}</p>${btn(job.action === 'suggest:hall' ? 'suggest' : job.action, job.label, false, 'primary')}</article>` : ''}
   ${
     sc.target
       ? `<h3>January vote · ${s.won ? 'Charter secured' : s.extended ? 'Free play' : sc.months - s.month + ' months left'}</h3>
   ${check('GPUs online', number(t.gpus) + ' / ' + number(sc.target), t.gpus >= sc.target)}
   ${check('Completed orders', s.completed + ' / ' + sc.orders, s.completed >= sc.orders)}
   ${check('Public approval', t.support + ' / 60%', t.support >= 60)}
   ${check('Positive monthly profit', money(t.net), t.net > 0)}
   <p class="note">Voters check December’s GPUs and profit, completed orders and approval each January. The bank takes over if you end a month below −$100,000.</p>`
       : '<h3>Free play • No deadlines</h3>'
   }
   ${btn('guide', 'Field guide')}`,
      )
    case 'contracts':
      return section(
        'Contracts',
        `${t.idle ? row('Equipment removal', number(t.idle) + ' GPUs tied up', 'bad') : ''}${row('GPUs promised', number(t.committed) + ' / ' + number(t.gpus - t.idle), t.committed > t.gpus - t.idle ? 'bad' : '')}
   ${row('Spot market', money(t.price) + ' per GPU / month')}
   ${s.rush ? row('Reserved for rush • orders take priority', number(t.rushUnits) + ' GPUs') : ''}${s.study ? row('Lab use • orders take priority', number(t.research) + ' GPUs') : ''}${s.orders.length ? '<h3>Under contract</h3><div class="cards current">' + s.orders.map((o, i) => `<article>${row(clients[o.client].company, o.left + ' mo left')}${row(number(t.delivery[i]) + ' / ' + number(o.qty) + ' GPUs', money(o.rate) + ' each', t.delivery[i] < o.qty ? 'bad' : 'good')}${row(o.good + ' full deliveries', risk(s, o.risk) + '% monthly default risk')}</article>`).join('') + '</div>' : ''}
   <h3>Offers • refresh in ${3 - (s.month % 3)} mo</h3>
   <p class="note fineprint">When a client defaults, you lose one invoice and those GPUs sit idle for a month. You pay ${money(t.fine)} per missing GPU. Serve at least four full months, including the last, for completion credit.</p>
   ${t.units('office') ? `<p class="desk">${s.actions.counter === 1 + Math.floor(s.month / 3) ? 'Sales desk • Back next quarter.' : 'Sales desk • Negotiate one smaller order this quarter. Take up to half for four months at $10 less per GPU. Same risk. You need 250 spare GPUs.'}</p>` : ''}
   <div class="cards">${
     s.offers.length
       ? s.offers
           .map((o) => {
             const v = clients[o.client],
               shortfall = o.qty - t.free - t.research - t.rushUnits
             const forecast = compute({ ...s, orders: s.orders.concat(o) })
             const change = forecast.net - t.net
             const alt = counter(s, t, o)
             return `<article><div class="person">${port(o.client)}<div><small>${v.company}</small><h2>${v.name}</h2></div></div>
     <p>“${v.pitch}”</p>${row(number(o.qty) + ' GPUs × ' + money(o.rate), money(o.rate * o.qty) + ' / mo')}
     ${row(o.left + ' months', risk(s, o.risk) + '% monthly default risk')}
     ${row('Profit change', income(change) + ' / mo', financial(change))}${forecast.rushCash < t.rushCash ? '<p class="bad">This order will cost you the rush job.</p>' : t.research && !forecast.research ? '<p class="bad">Your lab will have to wait.</p>' : ''}${btn('sign:' + o.id, shortfall > 0 ? 'Overbook by ' + number(shortfall) + ' GPUs • ' + money(shortfall * t.fine) + ' / mo penalty' : 'Sign contract', false, shortfall > 0 ? 'warn' : 'primary')}${alt ? btn('counter:' + o.id, 'Sign for ' + number(alt.qty) + ' × ' + money(alt.rate) + ' · 4 mo') : ''}</article>`
           })
           .join('')
       : '<p>All offers signed. New offers arrive each quarter.</p>'
   }</div>${!t.units('office') ? '<p class="note">An office lets you negotiate one smaller, four-month order each quarter.</p>' : ''}`,
      )
    case 'council':
      return section(
        'Politics',
        `<div class="person">${port(8)}<div><small>County council</small><h2>Mayor Dot Vanderhoof</h2></div></div>
    ${btn('projects', 'County projects · Cemetery & launchpad')}
    ${row('Public approval', t.support + '%')}${row('Grid allocation', s.quota + ' MW')}${row('Cash available', money(s.cash))}
    ${row('Permit threshold', t.limit + '%', t.support >= t.limit ? 'good' : 'bad')}
    ${row('Substation limit', t.transformer + ' MW')}${row('Park noise reduction', String(t.buffer))}${row('Noise penalty', Math.min(4, Math.ceil(t.noise / 3)) + ' points / mo')}
    <p>Each January, voters grant 4 MW if approval reaches 55%. Otherwise they take 4 MW back.</p>
    ${policies
      .map((p, i) => {
        const block = policyBlock(s, i)
        return `${i === 3 ? '<h3>Federal programs</h3>' : i === 6 ? '<h3>County financing</h3>' : ''}<article><h2>${p.title}</h2><p>${p.body}</p>${i === 0 && t.transformer < t.supply + t.renewable + 12 ? `<p class="note">Upgrade a substation to use more than ${t.transformer} MW.</p>` : ''}${btn('enact:' + i, block || (p.cost > 0 ? (p.id === 'quota' ? 'Buy 12 MW' : 'Approve') + ' • ' + money(p.cost) : 'Issue bond'), !!block, 'primary')}</article>`
      })
      .join('')}`,
      )
    case 'research': {
      const current = s.study && projects[s.study.index]
      return section(
        'Research lab',
        `${row('GPUs after orders', number(t.free + t.research + t.rushUnits))}${row('Cash available', money(s.cash))}
     <p class="note">Pick one project at a time. Orders come first, then the lab, then rush jobs. Research waits if there aren’t enough GPUs.</p>
     ${
       current && s.study
         ? `<article><small>${t.research ? 'In progress' : 'Waiting for capacity'}</small><h2>${current.name}</h2>
       ${meter(s.study.months, current.months)}${row(number(current.units) + ' GPUs', s.study.months + ' / ' + current.months + ' months')}
       <p>${current.effect}</p>${btn('abandon', 'Cancel without refund')}</article>`
         : ''
     }
     ${projects
       .map((p, i) => {
         if (s.study?.index === i) return ''
         const block = blockResearch(s, i)
         return `<article><h2>${p.name}</h2><p>${p.effect}</p>
         ${block === 'Complete' ? '<b class="good">✓ In service</b>' : row(number(p.units) + ' GPUs for ' + p.months + ' mo', money(p.fee)) + btn('study:' + i, block || (t.free + t.rushUnits < p.units ? 'Fund and wait for capacity' : t.rushCash > 0 && t.free < p.units ? 'Start and miss rush deadline' : 'Begin research'), !!block, 'primary')}</article>`
       })
       .join('')}`,
      )
    }
    case 'finance': {
      const bars = s.history.slice(-24),
        max = Math.max(1, ...bars.map((v) => Math.abs(v.net)))
      return section(
        'Finances',
        `<h3>Monthly forecast</h3>${t.parking ? row('Metered parking', money(t.parking), 'good') : ''}${t.spaceCost ? row('Space program', money(-t.spaceCost)) : ''}${t.heating ? row('Heat sales', money(t.heating), 'good') : ''}${row('Contract sales', money(t.sales), 'good')}${row('Spot sales • ' + number(t.free) + ' × ' + money(t.price), money(t.spot), 'good')}
   ${s.rush ? row('Rush batch • ' + number(t.rushUnits) + ' GPUs', money(t.rushCash), financial(t.rushCash)) : ''}${t.overtime ? row('Overtime', money(-t.overtime)) : ''}${row('Electricity', money(-t.power))}${row('Operations and staff', money(-t.upkeep))}${row('Shortfall penalties', money(-t.fines))}${row('Loan interest', money(-t.interest))}
   ${row('Net profit', money(t.net), 'total ' + financial(t.net))}
   ${bars.length ? `<h3>Net profit • last ${bars.length} mo</h3><div class="graph">${bars.map((v) => `<div title="${money(v.net)}" style="height:${Math.max(1, (Math.abs(v.net) / max) * 100)}%;background:${v.net >= 0 ? '#519c6b' : '#cc5142'}"></div>`).join('')}</div>` : ''}
   <h3>Bank</h3>${row('Cash available', money(s.cash))}${row('Debt • 1.2% per month', money(s.debt))}${row('Available credit', money(300000 - s.debt))}
   <div class="settings">${btn('borrow', 'Borrow $50k', s.debt >= 300000)}${btn('repay', 'Repay $50k', s.debt <= 0 || s.cash < 50000)}</div>
   ${btn('news', 'View ledger')}`,
      )
    }
    case 'status':
    case 'grid':
    case 'capacity':
      return section(
        'Campus operations',
        `${t.offline ? btn('repair', 'Connect a site', false, 'primary') : t.load > t.transformer ? btn('inspect:substation', 'Inspect substation', false, 'primary') : t.cooling < t.racks * 1000 ? btn('inspect:cooling', 'Inspect cooling tower', false, 'primary') : t.load > t.available ? btn('suggest:wind', 'Place a wind farm', false, 'primary') : ''}<h3>Power • ${weather[s.weather]}</h3>
    ${row('Grid allocation', s.quota + ' MW')}${row('Available from utility', t.supply + ' MW')}${row('Local generation', t.renewable + ' MW')}${row('Battery reserve', t.units('battery') * 4 + ' MW')}
    ${row('Substation limit', t.transformer + ' MW')}${row('Load / available', t.load + ' / ' + t.available + ' MW', 'total ' + (t.load > t.available ? 'bad' : 'good'))}${!t.offline && t.available === t.transformer ? '<p class="note">The substation limit sets your capacity. Upgrade a substation to use more power.</p>' : ''}
    <h3>Hardware</h3>${row('Ground racks', number(s.buildings.filter((b) => b.kind === 'hall').reduce((n, b) => n + (b.level + Number(b.refit === 'dense')) * 1000, 0)))}
    ${s.actions.pad ? row('Launchpad', t.padLive ? '2 MW' : 'Disconnected', t.padLive ? '' : 'bad') + row('In orbit', number(t.orbital) + ' GPUs') + btn('launchpad', 'Mission control') : ''}
    ${row(t.orbital ? 'Ground cooling capacity' : 'Cooling capacity', number(t.cooling) + ' GPUs')}${row('GPUs online', number(t.gpus))}${t.idle ? row('Client equipment removal', number(t.idle) + ' GPUs', 'bad') : ''}${row('In research', number(t.research))}${row('Disconnected sites', String(t.offline))}
    <p>${t.offline ? 'Run lines from the grid to the red markers. ' : ''}${t.load > t.transformer ? 'Upgrade a substation. ' : t.load > t.available ? 'Build generators or ask the council for more power. ' : ''}${t.cooling < t.racks * 1000 ? 'Add a cooling tower. ' : ''}${t.committed > t.gpus - t.idle ? 'Upgrade a hall to fill your orders. ' : ''}${t.support < t.limit ? 'Fund the county fair to restore permits. ' : ''}</p>
    ${t.offline ? btn('locate', 'Find disconnected site', false, 'primary') : ''}${btn('power', 'Show power grid', false, 'primary')}${operations(s, t)}${btn('council', 'Visit council')}`,
      )
    case 'news':
      return section(
        'County ledger',
        `${row('Lifetime sales', money(s.earned))}${row('Penalties', money(s.fees))}${row('Orders completed', String(s.completed))}${row('Rush jobs delivered', String(s.actions.rushWins || 0))}${row('Double jobs toward a contract', ((s.actions.rushBig || 0) % 3) + ' / 3')}${row('Failed rush jobs', String(s.actions.rushLosses || 0))}${row('Full delivery streak', (s.actions.streak || 0) + ' months')}${btn('awards', 'County records')}
    <h3>Recent activity</h3>${s.log.map((v) => `<p class="entry">${v}</p>`).join('')}`,
      )
    case 'site': {
      if (!selected) return ''
      const b = selected,
        k = b.kind,
        cat = catalog[k]
      const after = compute({
        ...s,
        buildings: s.buildings.map((v) => (v === b ? { ...v, level: v.level + 1 } : v)),
      })
      const change = after.net - t.net
      const offline = compute({ ...s, buildings: s.buildings.filter((v) => v !== b) }).gpus
      const needsPermit = k === 'hall' && t.support < t.limit
      return section(
        cat[0],
        `<div class="person site">${icon(k)}<div><small>Plot ${b.x}, ${b.y}</small><h2>${k === 'park' ? 'Open' : t.online(b) ? 'Connected' : 'Disconnected'} · Level ${b.level}</h2></div></div>
    ${path?.error ? `<p class="bad">${path.error}</p>` : path?.list.length ? row('New line • ' + poles(path.list.length), forecast(s, t, path.list)) + btn('connect', 'Connect to grid • ' + money(path.cost), path.cost > s.cash, 'primary') : ''}
    <p>${k === 'hall' ? 'Houses ' + number(1000 * (b.level + Number(b.refit === 'dense'))) + ' GPUs. ' + (b.level < 3 ? 'At level 3 you can fit special equipment.' : '') : k === 'cooling' ? 'Cools ' + number(t.cooling / Math.max(1, t.units('cooling')) || (s.scenario === 1 ? 1000 : 2000) + (s.policies.includes('liquid') ? 1000 : 0)) + ' GPUs per level campus-wide.' : k === 'substation' ? 'Handles ' + (s.policies.includes('island') ? 25 : 20) + ' MW per level. Connect to the regional grid.' : k === 'solar' ? 'Supplies up to ' + (s.policies.includes('tracking') ? 8 : 6) + ' MW per level in sunny months.' : cat[5]}</p>${row('Monthly upkeep', money(cat[4] * b.level))}${row('Power draw', cat[3] * b.level + (b.refit === 'dense' ? 6 : b.refit === 'efficient' ? -5 : 0) + (k === 'hall' && s.overdrive ? 2 * (b.level + Number(b.refit === 'dense')) : 0) - (k === 'cooling' && s.policies.includes('fans') ? 0.5 * b.level : 0) - (k === 'hall' && s.policies.includes('efficient') ? b.level : 0) + ' MW')}
    ${k === 'park' ? row('Noise reduction', String(parkBuffer(t.taken, b.x, b.y))) : ''}
    ${canUpgrade(b) ? '<h3>Upgrade forecast</h3>' + (k === 'cooling' ? row('Cooling capacity', signed(after.cooling - t.cooling) + ' GPUs', 'good') : k === 'substation' ? row('Distribution limit', signed(after.transformer - t.transformer) + ' MW', 'good') : k === 'wind' || k === 'solar' ? row('Local generation', signed(after.renewable - t.renewable) + ' MW', 'good') : '') + row('Online now → after', number(t.gpus) + ' → ' + number(after.gpus)) + row('Monthly profit change', income(change), financial(change)) + row('Load after upgrade', after.load + ' / ' + after.available + ' MW', after.load > after.available ? 'bad' : '') + constraint(after) + btn('upgrade', needsPermit ? 'Permit denied' : 'Upgrade to level ' + (b.level + 1) + ' • ' + money(upgradeCost(b)), needsPermit || s.cash < upgradeCost(b), 'primary') : ''}
    ${
      k === 'hall' && b.level === 3
        ? '<h3>Special equipment</h3><p class="note">Pick one kit per hall. Replacing a kit costs full price.</p>' +
          refits
            .map((v) => {
              const next = compute({
                ...s,
                buildings: s.buildings.map((h) => (h === b ? { ...b, refit: v.id } : h)),
              })
              return `<article><h2>${v.name}</h2><p>${v.detail}</p>${b.refit === v.id ? '<b class="good">✓ Installed</b>' : row('Campus change', signed(next.gpus - t.gpus) + ' GPUs · ' + signed(next.load - t.load) + ' MW') + btn('kit:' + v.id, 'Fit kit • ' + money(v.cost), v.cost > s.cash, 'primary')}</article>`
            })
            .join('')
        : ''
    }
    ${k !== 'grid' && offline < t.gpus ? `<p class="bad">Removal takes ${number(t.gpus - offline)} GPUs offline.</p>` : ''}
    ${k === 'grid' ? btn('grid', 'Power report') : btn('remove', 'Bulldoze • Recover ' + money(refund(b)), false, 'warn')}`,
      )
    }
    case 'event': {
      const e = events[s.event]
      if (!e) return ''
      return section(
        e.scope === 'Federal'
          ? 'From Washington'
          : e.scope === 'Local'
            ? s.scenario === 0
              ? 'The Junction Ledger'
              : localize(s, 'The {town} Ledger')
            : 'Business desk',
        `<div class="person">${port(e.scope === 'Federal' ? 9 : e.scope === 'Local' ? 8 : 10)}<div><small>${date(s)}</small><h2>${localize(s, e.title)}</h2></div></div>
    <p class="story">${localize(s, e.body)}</p>${e.choices.map((v, i) => btn('choice:' + i, `${localize(s, v.label)}<span>${[v.cash ? income(v.cash) + (s.cash + v.cash < 0 && v.cash < 0 ? ' (overdrawn)' : '') : '', v.grid ? 'Grid ' + s.quota + ' → ' + Math.max(4, s.quota + v.grid) + ' MW' : '', v.approval ? signed(v.approval) + ' approval' : '', v.demand ? signed(v.demand) + '% spot rate' : ''].filter(Boolean).join(' · ')}</span>`, false, 'choice')).join('')}`,
        true,
      )
    }
    case 'default':
      return section(
        'Unpaid invoices',
        `${s.defaults?.map((d) => `<article><div class="person">${port(d.client)}<div><small>${clients[d.client].company}</small><h2>${clients[d.client].name}</h2></div></div><p>${clients[d.client].twist}</p>${row('Written off', money(d.loss), 'bad')}${row('Idle for one month', number(d.qty) + ' GPUs')}</article>`).join('')}${btn('close', 'Continue', false, 'primary')}`,
      )
    case 'result':
      return section(
        'County bulletin',
        `<div class="story">${result}</div>${s.bulletins?.length ? '<h3>Also this month</h3>' + s.bulletins.map((m) => `<p class="entry">${m}</p>`).join('') : ''}${btn('close', 'Continue', false, 'primary')}`,
      )
    default:
      return section(
        s.won ? 'Charter secured' : 'Charter lost',
        `<h2>${sc.name} • ${date(s)}</h2><p>${s.won ? 'The council voted to keep your campus. The new water tower will bear your name, space permitting.' : s.lost}</p>${row('Total sales', money(s.earned))}${row('Orders completed', String(s.completed))}${btn('continue', 'Keep playing', false, 'primary')}${btn('new', 'New game')}`,
        true,
      )
  }
}
