import { ribbons, type Records } from './records.ts'
import { projects, blockResearch, risk } from './research.ts'
import {
  catalog,
  localize,
  compute,
  kinds,
  number,
  money,
  date,
  scenarios,
  weather,
  objectives,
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
  if (t.cooling < t.halls * 1000) return 'More cooling needed'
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
    park: '+4 approval · offsets two hall levels of noise',
    office: '+10% spot price · 1 MW',
  }
  return benefits[k] + ' · ' + short(catalog[k][4]) + '/mo'
}
export function hud(s: State, t: Stats, g: Scene, speed: number, audio: boolean, undo: boolean) {
  const m = objectives(s, t)[s.rank],
    issue = problem(t),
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
  <div class="actions">${util('audio', audio ? 'sound' : 'mute', audio ? 'Mute sound' : 'Enable sound')}${util('night', g.night ? 'sun' : 'moon', g.night ? 'Day view' : 'Night view')}${util('menu', 'menu', 'Game menu')}</div>
 </header>
 <aside>
  <button class="panel quest" data-a="mission">
    <div class="bar">${icon('cup')}<small>${m ? 'Objective' : 'County charter'}</small>${icon('arrow')}</div>
    <div class="goal"><strong>${m?.title || scenarios[s.scenario].name}</strong>
    ${m ? meter(m.value, m.max) + `<div class="count">${s.rank === 0 ? number(t.gpus) + ' / 2,000 GPUs' : s.rank === 3 ? m.value + ' / ' + m.max + ' orders complete' : m.detail}</div>` : '<div class="count">View county records</div>'}</div>
  </button>
  ${issue ? `<button data-a="status" class="alert">! &nbsp;${issue}</button>` : ''}
  ${undo ? '<button class="btn undo" data-a="undo">↶ &nbsp; Undo last change</button>' : ''}
 </aside>
 <nav class="panel offices">
   ${['contracts', 'council', 'finance', 'research'].map((a, i) => `<button data-a="${a}" aria-label="${['Contracts', 'Politics', 'Finances', 'Research'][i]}">${icon(a)}<span>${['Contracts', 'Politics', 'Finances', 'Research'][i]}</span>${!i && s.offers.length ? `<b>${s.offers.length}</b>` : ''}</button>`).join('')}
 </nav>
 <div class="panel time">
   <button class="date" data-a="news">${icon('calendar')}<span id="date">${date(s)}</span></button>
   <div class="speeds">${['pause', 'play', 'fast', 'fastest'].map((a, i) => util('speed:' + i, a, ['Pause', 'Play', 'Fast • 3×', 'Fastest • 8×'][i], i === speed)).join('')}</div>
 </div>
 <div class="tools panel">
   ${tools.map((k, i) => `<button class="tool ${tool === k ? 'active' : ''}" data-a="tool:${k}" aria-label="${toolName(k)}" aria-pressed="${tool === k}" data-tip="${k === 'select' ? 'Inspect or upgrade a site' : k === 'remove' ? 'Remove a site for salvage' : toolName(k) + ' • ' + money(catalog[k][1]) + ' • ' + catalog[k][2] + '×' + catalog[k][2] + ' • ' + specs(k, s)}">${icon(k)}<span>${k === 'line' ? 'Power line' : k === 'remove' ? 'Bulldoze' : toolName(k)}</span></button>`).join('')}
 </div>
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
}
export function panel(id: string, s: State, t: Stats, opts: Options, selected?: Building, result = '') {
  const sc = scenarios[s.scenario]
  const section = (title: string, html: string, fixed = false) =>
    `<div class="bar"><h1 id="page-title">${title}</h1>${fixed ? '' : `<button data-a="close" aria-label="Close">${icon('close')}</button>`}</div><div class="page">${html}</div>`
  const stack = (html: string) => `<div class="stack">${html}</div>`
  const goal = objectives(s, t)[s.rank]
  switch (id) {
    case 'menu':
      return section(
        'Datacenter Tycoon',
        `<p>${sc.name} &nbsp; • &nbsp; ${date(s)} &nbsp; • &nbsp; ${money(s.cash)}</p>
     ${stack(btn('resume', 'Resume game', false, 'primary') + btn('mission', 'County charter') + btn('guide', 'Field guide') + btn('save', 'Save a snapshot') + btn('load', 'Load snapshot' + (opts.slot ? ' • ' + opts.slot : ''), !opts.slot) + btn('new', 'New game'))}
     ${btn('awards', 'County records · ' + opts.best.ribbons.filter(Boolean).length + ' / ' + ribbons.length + ' ribbons')}<h3>Settings</h3><div class="settings">${btn('audio', 'Sound ' + (opts.audio ? 'on' : 'off'))}${btn('music', 'Music ' + (opts.music ? 'on' : 'off'))}${btn('motion', 'Motion ' + (opts.reduced ? 'reduced' : 'full'))}${btn('night', opts.night ? 'Day view' : 'Night view')}</div><p class="note">The game saves automatically in this browser. You can also keep one separate snapshot.</p>`,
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
   <h3>Power</h3><p>Lay lines from the regional tower or any connected substation. Drag to run several poles. Facilities need direct edge contact with a live pole, substation or grid. Buildings do not pass power along.</p>
   <p>Every substation level handles ${s.policies.includes('island') ? 25 : 20} MW. Your grid allocation and generators supply the power. The smaller of those limits sets your capacity. A shortage slows all halls.</p>
   <h3>Orders</h3><p>Unbooked GPUs sell automatically. Billionaires pay more, but they sometimes walk away. A default costs one invoice and ties up the racks for another month. A missing GPU costs ${money(t.fine)} each month. Orders get priority in signing order.</p>
   <h3>Votes</h3><p>Build parks and fund the fair to offset noise. Each January a public vote adjusts grid capacity. Keep 60% approval to qualify for the county charter.</p>
   <h3>Controls</h3><p>Drag the map or use WASD. Scroll or pinch to zoom. Right-click or press Esc to cancel. Space pauses the clock. Keys 1–9 select building tools. Press G for the grid, N for night view, and H to return home. Undo reverses your last site change before another transaction or month end.</p>
   ${btn('mission', 'View charter', false, 'primary')}`,
      )
    case 'mission':
      return section(
        sc.name + ' • Charter',
        `${goal ? `<article><small>Current objective · ${money(goal.reward)} bonus</small><h2>${goal.title}</h2><p>${goal.detail}.</p>${meter(goal.value, goal.max)}<p>${[s.scenario === 1 ? 'Upgrade the cooling tower first. Then add a data hall next to the substation.' : 'Choose Data hall and build on the marked plot beside the substation. An extra floor on the existing hall also counts.', 'Open Contracts and choose an order that fits.', 'Connect solar panels or a wind farm to your network.', 'Fill each order for four months and on its last month.', 'Keep the figures below on target for the January vote.'][s.rank]}</p>${btn(['suggest', 'contracts', 'tool:solar', 'contracts', 'council'][s.rank], ['Build data hall', 'Find a client', 'Build solar farm', 'Review contracts', 'Visit council'][s.rank], false, 'primary')}</article>` : ''}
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
   ${s.study ? row('Lab use • orders take priority', number(t.research) + ' GPUs') : ''}${s.orders.length ? '<h3>Under contract</h3><div class="cards current">' + s.orders.map((o, i) => `<article>${row(clients[o.client].company, o.left + ' mo left')}${row(number(t.delivery[i]) + ' / ' + number(o.qty) + ' GPUs', money(o.rate) + ' each', t.delivery[i] < o.qty ? 'bad' : 'good')}${row(o.good + ' full deliveries', risk(s, o.risk) + '% monthly default risk')}</article>`).join('') + '</div>' : ''}
   <h3>Offers • refresh in ${3 - (s.month % 3)} mo</h3>
   <p class="note">When a client defaults, you lose one invoice and those GPUs sit idle for a month. You pay ${money(t.fine)} per missing GPU. Serve at least four full months, including the last, for completion credit.</p>
   <div class="cards">${
     s.offers.length
       ? s.offers
           .map((o) => {
             const v = clients[o.client],
               shortfall = o.qty - t.free - t.research
             const change = compute({ ...s, orders: s.orders.concat(o) }).net - t.net
             return `<article><div class="person">${port(o.client)}<div><small>${v.company}</small><h2>${v.name}</h2></div></div>
     <p>“${v.pitch}”</p>${row(number(o.qty) + ' GPUs × ' + money(o.rate), money(o.rate * o.qty) + ' / mo')}
     ${row(o.left + ' months', risk(s, o.risk) + '% monthly default risk')}
     ${row('Profit change', income(change) + ' / mo', financial(change))}${btn('sign:' + o.id, shortfall > 0 ? 'Overbook by ' + number(shortfall) + ' GPUs • ' + money(shortfall * t.fine) + ' / mo penalty' : 'Sign contract', false, shortfall > 0 ? 'warn' : 'primary')}</article>`
           })
           .join('')
       : '<p>All offers signed. New offers arrive each quarter.</p>'
   }</div>`,
      )
    case 'council':
      return section(
        'Politics',
        `<div class="person">${port(8)}<div><small>County council</small><h2>Mayor Dot Vanderhoof</h2></div></div>
    ${row('Public approval', t.support + '%')}${row('Grid allocation', s.quota + ' MW')}${row('Cash available', money(s.cash))}
    ${row('Permit threshold', t.limit + '%', t.support >= t.limit ? 'good' : 'bad')}
    ${row('Substation limit', t.transformer + ' MW')}${row('Noise penalty', Math.min(4, Math.ceil(t.noise / 3)) + ' points / mo')}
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
        `${row('GPUs after orders', number(t.free + t.research))}${row('Cash available', money(s.cash))}
     <p class="note">Pick one project at a time. Orders come first. If the lab falls short of GPUs, progress stops until the racks are free again.</p>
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
         ${block === 'Complete' ? '<b class="good">✓ In service</b>' : row(number(p.units) + ' GPUs for ' + p.months + ' mo', money(p.fee)) + btn('study:' + i, block || (t.free < p.units ? 'Fund and wait for capacity' : 'Begin research'), !!block, 'primary')}</article>`
       })
       .join('')}`,
      )
    }
    case 'finance': {
      const bars = s.history.slice(-24),
        max = Math.max(1, ...bars.map((v) => Math.abs(v.net)))
      return section(
        'Finances',
        `<h3>Monthly forecast</h3>${t.heating ? row('Heat sales', money(t.heating), 'good') : ''}${row('Contract sales', money(t.sales), 'good')}${row('Spot sales • ' + number(t.free) + ' × ' + money(t.price), money(t.spot), 'good')}
   ${row('Electricity', money(-t.power))}${row('Operations and staff', money(-t.upkeep))}${row('Shortfall penalties', money(-t.fines))}${row('Loan interest', money(-t.interest))}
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
        `<h3>Power • ${weather[s.weather]}</h3>
    ${row('Grid allocation', s.quota + ' MW')}${row('Available from utility', t.supply + ' MW')}${row('Local generation', t.renewable + ' MW')}${row('Battery reserve', t.units('battery') * 4 + ' MW')}
    ${row('Substation limit', t.transformer + ' MW')}${row('Load / available', t.load + ' / ' + t.available + ' MW', 'total ' + (t.load > t.available ? 'bad' : 'good'))}${t.available === t.transformer ? '<p class="note">The substation limit sets your capacity. Upgrade a substation to use more power.</p>' : ''}
    <h3>Hardware</h3>${row('Installed GPUs', number(s.buildings.filter((b) => b.kind === 'hall').reduce((n, b) => n + b.level * 1000, 0)))}
    ${row('Cooling capacity', number(t.cooling) + ' GPUs')}${row('GPUs online', number(t.gpus))}${t.idle ? row('Client equipment removal', number(t.idle) + ' GPUs', 'bad') : ''}${row('In research', number(t.research))}${row('Disconnected sites', String(t.offline))}
    <p>${t.offline ? 'Run lines from the grid to the red markers. ' : ''}${t.load > t.transformer ? 'Upgrade a substation. ' : t.load > t.available ? 'Build generators or ask the council for more power. ' : ''}${t.cooling < t.halls * 1000 ? 'Add a cooling tower. ' : ''}${t.committed > t.gpus - t.idle ? 'Upgrade a hall to fill your orders. ' : ''}${t.support < t.limit ? 'Fund the county fair to restore permits. ' : ''}</p>
    ${t.offline ? btn('locate', 'Find disconnected site', false, 'primary') : ''}${btn('power', 'Show power grid', false, 'primary')}${btn('council', 'Visit council')}`,
      )
    case 'news':
      return section(
        'County ledger',
        `${row('Lifetime sales', money(s.earned))}${row('Penalties', money(s.fees))}${row('Orders completed', String(s.completed))}${row('Full delivery streak', (s.actions.streak || 0) + ' months')}${btn('awards', 'County records')}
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
    <p>${k === 'cooling' ? 'Cools ' + number(t.cooling / Math.max(1, t.units('cooling')) || (s.scenario === 1 ? 1000 : 2000) + (s.policies.includes('liquid') ? 1000 : 0)) + ' GPUs per level campus-wide.' : k === 'substation' ? 'Handles ' + (s.policies.includes('island') ? 25 : 20) + ' MW per level. Connect to the regional grid.' : k === 'solar' ? 'Supplies up to ' + (s.policies.includes('tracking') ? 8 : 6) + ' MW per level in sunny months.' : cat[5]}</p>${row('Monthly upkeep', money(cat[4] * b.level))}${row('Power draw', cat[3] * b.level - (k === 'cooling' && s.policies.includes('fans') ? 0.5 * b.level : 0) - (k === 'hall' && s.policies.includes('efficient') ? b.level : 0) + ' MW')}
    ${canUpgrade(b) ? '<h3>Upgrade forecast</h3>' + row('GPU capacity', signed(after.gpus - t.gpus) + ' GPUs') + row('Monthly profit change', income(change), financial(change)) + row('Load after upgrade', after.load + ' / ' + after.available + ' MW', after.load > after.available ? 'bad' : '') + btn('upgrade', needsPermit ? 'Permit denied' : 'Upgrade to level ' + (b.level + 1) + ' • ' + money(upgradeCost(b)), needsPermit || s.cash < upgradeCost(b), 'primary') : ''}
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
