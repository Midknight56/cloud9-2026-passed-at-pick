import {
  draftsBehind,
  gap,
  headline,
  leagueYears,
  parseDrafts,
  patchesIn,
  rate,
  splitsIn,
  tableFor,
  teamsIn,
  type Drafts,
  type Filters,
  type GameEntry,
  type Row,
  type TeamTable,
} from './wide-core.js'

type Measure = 'picks' | 'open' | 'bannedAgainst' | 'bannedBy'
type SortKey = 'champion' | 'picks' | 'open' | 'gap' | 'picks1' | 'picksL' | 'bannedAgainst' | 'bannedBy'
type SortDirection = 'ascending' | 'descending'

function required<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector)
  if (!element) throw new Error('The screen could not start.')
  return element
}

const root = required<HTMLElement>('#app')
const ledger = required<HTMLDialogElement>('#ledger')
const ledgerTitle = required<HTMLElement>('#ledger-title')
const ledgerBody = required<HTMLElement>('#ledger-body')
const ledgerClose = required<HTMLButtonElement>('#ledger-close')

let drafts: Drafts
let dataReady = false
let filters: Filters
let sortKey: SortKey = 'gap'
let sortDirection: SortDirection = 'descending'
let showMinimum = 5
let search = ''
let returnFocus: HTMLElement | null = null

const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}[character] || character))

function sortedTeams(league: string, year: number): string[] {
  return teamsIn(drafts, league, year).sort((left, right) => {
    if (left === 'Cloud9 Kia') return -1
    if (right === 'Cloud9 Kia') return 1
    return left < right ? -1 : left > right ? 1 : 0
  })
}

function preferredTeam(names: string[]): string {
  if (names.includes('Team Liquid Alienware')) return 'Team Liquid Alienware'
  return names[0] || ''
}

function validQueryFilters(): Filters {
  const query = new URLSearchParams(location.search)
  const scopes = leagueYears(drafts)
  const leagues = [...new Set(scopes.map((scope) => scope.league))]
  const requestedLeague = query.get('league')
  const league = requestedLeague && leagues.includes(requestedLeague)
    ? requestedLeague
    : leagues.includes('LCS') ? 'LCS' : leagues[0] || ''
  const years = scopes.filter((scope) => scope.league === league).map((scope) => scope.year)
  const requestedYear = Number(query.get('year'))
  const year = years.includes(requestedYear)
    ? requestedYear
    : years.includes(2026) ? 2026 : years[years.length - 1] || 0
  const teamOptions = sortedTeams(league, year)
  const requestedTeam = query.get('team')
  const team = requestedTeam && teamOptions.includes(requestedTeam)
    ? requestedTeam
    : preferredTeam(teamOptions)
  const splitOptions = splitsIn(drafts, league, year)
  const patchOptions = patchesIn(drafts, league, year)
  const requestedSplit = query.get('split') || undefined
  const requestedPatch = query.get('patch') || undefined
  const side = query.get('side')
  const order = query.get('order')
  return {
    league,
    year,
    team,
    ...(requestedSplit && splitOptions.includes(requestedSplit) ? { split: requestedSplit } : {}),
    ...(requestedPatch && patchOptions.includes(requestedPatch) ? { patch: requestedPatch } : {}),
    ...(side === 'b' || side === 'r' ? { side } : {}),
    ...(order === 'first' || order === 'second' ? { order } : {}),
  }
}

function optionList(values: string[], selected: string, anyLabel?: string): string {
  const any = anyLabel === undefined ? '' : `<option value="">${escapeHtml(anyLabel)}</option>`
  return any + values.map((value) => `<option value="${escapeHtml(value)}"${value === selected ? ' selected' : ''}>${escapeHtml(value)}</option>`).join('')
}

function writeQuery(): void {
  const query = new URLSearchParams()
  query.set('league', filters.league)
  query.set('year', String(filters.year))
  query.set('team', filters.team)
  if (filters.split) query.set('split', filters.split)
  if (filters.patch) query.set('patch', filters.patch)
  if (filters.side) query.set('side', filters.side)
  if (filters.order) query.set('order', filters.order)
  const searchText = query.toString().replace(/\+/g, '%20')
  history.replaceState(null, '', `${location.pathname}?${searchText}`)
}

function activeTable(): TeamTable {
  return tableFor(drafts, filters)
}

function controlMarkup(): string {
  const scopes = leagueYears(drafts)
  const leagues = [...new Set(scopes.map((scope) => scope.league))]
  const years = scopes.filter((scope) => scope.league === filters.league).map((scope) => String(scope.year))
  const teams = sortedTeams(filters.league, filters.year)
  const splits = splitsIn(drafts, filters.league, filters.year)
  const patches = patchesIn(drafts, filters.league, filters.year)
  return `<section class="controls" aria-label="Draft filters">
    <div class="control-row">
      <label>League<select id="league">${optionList(leagues, filters.league)}</select></label>
      <label>Year<select id="year">${optionList(years, String(filters.year))}</select></label>
      <label>Team<select id="team">${optionList(teams, filters.team)}</select></label>
      <details class="more-filters" id="more-filters">
        <summary>More filters</summary>
        <div class="filter-grid">
          <label>Split<select id="split">${optionList(splits, filters.split || '', 'Any split')}</select></label>
          <label>Patch<select id="patch">${optionList(patches, filters.patch || '', 'Any patch')}</select></label>
          <label>Side<select id="side">
            <option value=""${filters.side ? '' : ' selected'}>Any</option>
            <option value="b"${filters.side === 'b' ? ' selected' : ''}>Blue</option>
            <option value="r"${filters.side === 'r' ? ' selected' : ''}>Red</option>
          </select></label>
          <label>Pick order<select id="order">
            <option value=""${filters.order ? '' : ' selected'}>Any</option>
            <option value="first"${filters.order === 'first' ? ' selected' : ''}>First pick</option>
            <option value="second"${filters.order === 'second' ? ' selected' : ''}>Second pick</option>
          </select></label>
        </div>
      </details>
    </div>
  </section>`
}

function screenMarkup(): string {
  return `<div class="page-shell">
    <header class="site-header">
      <a class="brand" href="/" aria-label="Passed at Pick home"><img src="/mark.svg" alt="" />Passed at Pick</a>
      <nav aria-label="Main navigation"><a href="/" aria-current="page">Table</a><a href="/pairs.html">Pair study</a></nav>
    </header>
    ${controlMarkup()}
    <section class="finding" aria-live="polite">
      <h1 id="finding-headline"></h1>
      <p class="finding-note" id="finding-note"></p>
    </section>
    <section class="table-section" aria-label="Champion table">
      <div class="table-tools">
        <label>Find a champion<input id="find-champion" type="search" value="${escapeHtml(search)}" /></label>
        <label>Show<select id="show-minimum">
          <option value="5"${showMinimum === 5 ? ' selected' : ''}>5 or more open chances</option>
          <option value="10"${showMinimum === 10 ? ' selected' : ''}>10 or more</option>
          <option value="0"${showMinimum === 0 ? ' selected' : ''}>Every row</option>
        </select></label>
      </div>
      <div class="table-wrap" id="table-wrap"></div>
    </section>
    <details class="method">
      <summary>How to read this</summary>
      <div class="method-copy">
        <p>An open chance means the champion was not banned or picked before this team's first pick turn. A champion picked earlier in the series is no longer open because of Fearless Draft.</p>
        <p>Picks are counted by team and champion. A small number of open chances is a lead, not proof.</p>
        <p>Source: Cloud9 x JetBrains hackathon GRID starter data for League of Legends. Dates: 2025-01-15 to 2026-10-12. Games: 1709 complete drafts.</p>
      </div>
    </details>
  </div>`
}

function score(row: Row, table: TeamTable, key: SortKey): number | string {
  if (key === 'gap') return gap(row, table.games)
  if (key === 'champion') return row.champion
  return row[key]
}

function metricButton(row: Row, table: TeamTable, measure: Measure, text: string, label: string, ticket = false): string {
  return `<button type="button" class="metric-button${ticket ? ' open-ticket' : ''}" data-ledger="${measure}" data-champion="${escapeHtml(row.champion)}" aria-label="${escapeHtml(label)}">${escapeHtml(text)}</button>`
}

function tableMarkup(table: TeamTable): string {
  const minOpen = showMinimum
  const query = search.trim().toLocaleLowerCase()
  const rows = table.rows
    .filter((row) => row.open >= minOpen && row.champion.toLocaleLowerCase().includes(query))
    .sort((left, right) => {
      const a = score(left, table, sortKey)
      const b = score(right, table, sortKey)
      const comparison = typeof a === 'string' && typeof b === 'string' ? a.localeCompare(b) : Number(a) - Number(b)
      return comparison * (sortDirection === 'ascending' ? 1 : -1) || left.champion.localeCompare(right.champion)
    })
  const columns: { key: SortKey; label: string }[] = [
    { key: 'champion', label: 'Champion' },
    { key: 'picks', label: 'Picked' },
    { key: 'open', label: 'When open' },
    { key: 'gap', label: 'Gap' },
    { key: 'picks1', label: 'Game 1' },
    { key: 'picksL', label: 'Later games' },
    { key: 'bannedAgainst', label: 'Banned against' },
    { key: 'bannedBy', label: 'Banned by' },
  ]
  const heading = columns.map(({ key, label }) => `<th scope="col"${sortKey === key ? ` aria-sort="${sortDirection}"` : ' aria-sort="none"'}><button type="button" class="sort-button" data-sort="${key}">${label}</button></th>`).join('')
  const body = rows.map((row) => {
    const rawRate = rate(row.picks, table.games)
    const openRate = rate(row.picks, row.open)
    const gapPoints = Math.round(gap(row, table.games))
    const sign = gapPoints > 0 ? '+' : ''
    return `<tr>
      <th scope="row">${escapeHtml(row.champion)}</th>
      <td>${metricButton(row, table, 'picks', `${row.picks} of ${table.games} · ${rawRate}`, `Picked, ${row.champion}, ${row.picks} of ${table.games} games`)}</td>
      <td>${metricButton(row, table, 'open', `${row.picks} of ${row.open} · ${openRate}`, `When open, ${row.champion}, ${row.picks} of ${row.open}, ${openRate}`, true)}</td>
      <td class="number">${sign}${gapPoints}</td>
      <td class="number">${row.picks1} of ${row.open1}</td>
      <td class="number">${row.picksL} of ${row.openL}</td>
      <td>${metricButton(row, table, 'bannedAgainst', `${row.bannedAgainst} of ${table.games}`, `Banned against, ${row.champion}, ${row.bannedAgainst} games`)}</td>
      <td>${metricButton(row, table, 'bannedBy', `${row.bannedBy} of ${table.games}`, `Banned by, ${row.champion}, ${row.bannedBy} games`)}</td>
    </tr>`
  }).join('')
  return `<table>
    <caption>Every champion this team had a chance to pick</caption>
    <thead><tr>${heading}</tr></thead>
    <tbody>${body || '<tr><td class="empty-row" colspan="8">No champions match these filters.</td></tr>'}</tbody>
  </table>`
}

function renderTable(): void {
  const table = activeTable()
  const target = document.querySelector<HTMLElement>('#table-wrap')
  const title = document.querySelector<HTMLElement>('#finding-headline')
  const note = document.querySelector<HTMLElement>('#finding-note')
  if (!target || !title || !note) return
  title.textContent = headline(table) || `${filters.team} has too few open chances for a finding in this filter.`
  note.textContent = `${table.games} games of ${filters.team} in ${filters.league} ${filters.year} · picks counted at the team's first pick turn`
  target.innerHTML = tableMarkup(table)
}

function stateFor(entry: GameEntry, champion: string, measure: Measure): string {
  if (measure === 'open') return entry.picked.includes(champion) ? 'Picked' : 'Passed'
  if (measure === 'picks') return 'Picked'
  if (measure === 'bannedAgainst' || measure === 'bannedBy') return 'Banned'
  return 'Closed'
}

function showLedger(button: HTMLButtonElement): void {
  const table = activeTable()
  const champion = button.dataset.champion || ''
  const measure = button.dataset.ledger as Measure
  const row = table.rows.find((item) => item.champion === champion)
  if (!row) return
  const entries = draftsBehind(table, champion, measure)
  const label = measure === 'open'
    ? `When open, ${row.picks} picked of ${row.open} chances`
    : measure === 'picks'
      ? `Picked, ${row.picks} of ${table.games} games`
      : measure === 'bannedAgainst'
        ? `Banned against, ${row.bannedAgainst} games`
        : `Banned by, ${row.bannedBy} games`
  ledgerTitle.textContent = `${filters.team} · ${champion} · ${label}`
  ledgerBody.innerHTML = entries.map((entry) => `<tr>
    <td>${entry.date}</td>
    <td>${escapeHtml(entry.opponent)}</td>
    <td>${entry.number}</td>
    <td>${entry.side === 'b' ? 'Blue' : 'Red'}</td>
    <td>${entry.order === 'first' ? 'First pick' : 'Second pick'}</td>
    <td>${entry.result === 'W' ? 'Win' : entry.result === 'L' ? 'Loss' : 'Not recorded'}</td>
    <td>${stateFor(entry, champion, measure)}</td>
  </tr>`).join('')
  returnFocus = button
  ledger.showModal()
  ledgerClose.focus()
}

function preferredTeamInFilters(): string {
  const names = sortedTeams(filters.league, filters.year)
  return preferredTeam(names)
}

function render(activeId?: string): void {
  const wasOpen = document.querySelector<HTMLDetailsElement>('#more-filters')?.open || false
  root.innerHTML = screenMarkup()
  const details = document.querySelector<HTMLDetailsElement>('#more-filters')
  if (details) details.open = wasOpen
  renderTable()
  const leagueControl = document.querySelector<HTMLSelectElement>('#league')
  const yearControl = document.querySelector<HTMLSelectElement>('#year')
  const teamControl = document.querySelector<HTMLSelectElement>('#team')
  const splitControl = document.querySelector<HTMLSelectElement>('#split')
  const patchControl = document.querySelector<HTMLSelectElement>('#patch')
  const sideControl = document.querySelector<HTMLSelectElement>('#side')
  const orderControl = document.querySelector<HTMLSelectElement>('#order')

  leagueControl?.addEventListener('change', () => {
    const scopes = leagueYears(drafts).filter((scope) => scope.league === leagueControl.value)
    const years = scopes.map((scope) => scope.year)
    filters.league = leagueControl.value
    filters.year = years.includes(2026) ? 2026 : years[years.length - 1] || 0
    filters.team = preferredTeamInFilters()
    delete filters.split
    delete filters.patch
    writeQuery()
    render('league')
  })
  yearControl?.addEventListener('change', () => {
    filters.year = Number(yearControl.value)
    filters.team = preferredTeamInFilters()
    delete filters.split
    delete filters.patch
    writeQuery()
    render('year')
  })
  teamControl?.addEventListener('change', () => {
    filters.team = teamControl.value
    writeQuery()
    render('team')
  })
  splitControl?.addEventListener('change', () => {
    if (splitControl.value) filters.split = splitControl.value
    else delete filters.split
    writeQuery()
    render('split')
  })
  patchControl?.addEventListener('change', () => {
    if (patchControl.value) filters.patch = patchControl.value
    else delete filters.patch
    writeQuery()
    render('patch')
  })
  sideControl?.addEventListener('change', () => {
    if (sideControl.value === 'b' || sideControl.value === 'r') filters.side = sideControl.value
    else delete filters.side
    writeQuery()
    render('side')
  })
  orderControl?.addEventListener('change', () => {
    if (orderControl.value === 'first' || orderControl.value === 'second') filters.order = orderControl.value
    else delete filters.order
    writeQuery()
    render('order')
  })
  document.querySelector<HTMLInputElement>('#find-champion')?.addEventListener('input', (event) => {
    search = (event.currentTarget as HTMLInputElement).value
    renderTable()
  })
  document.querySelector<HTMLSelectElement>('#show-minimum')?.addEventListener('change', (event) => {
    showMinimum = Number((event.currentTarget as HTMLSelectElement).value)
    renderTable()
  })
  document.querySelector<HTMLElement>('#table-wrap')?.addEventListener('click', (event) => {
    const target = event.target
    if (!(target instanceof HTMLButtonElement)) return
    if (target.dataset.sort) {
      const key = target.dataset.sort as SortKey
      if (key === sortKey) sortDirection = sortDirection === 'ascending' ? 'descending' : 'ascending'
      else {
        sortKey = key
        sortDirection = 'ascending'
      }
      renderTable()
    } else if (target.dataset.ledger) {
      showLedger(target)
    }
  })
  if (activeId) document.getElementById(activeId)?.focus({ preventScroll: true })
}

ledger.addEventListener('close', () => returnFocus?.focus({ preventScroll: true }))
ledgerClose.addEventListener('click', () => ledger.close())

async function boot(): Promise<void> {
  try {
    const [draftResponse, wideResponse] = await Promise.all([
      fetch('/data/drafts.json', { cache: 'no-store' }),
      fetch('/data/wide.json', { cache: 'no-store' }),
    ])
    if (!draftResponse.ok || !wideResponse.ok) throw new Error('Data could not load.')
    const [draftData] = await Promise.all([draftResponse.json(), wideResponse.json()])
    drafts = parseDrafts(draftData)
    filters = validQueryFilters()
    dataReady = true
    render()
  } catch {
    root.innerHTML = `<section class="load-error" role="alert"><h1>Data could not load</h1><p>Check the local server, then try again.</p><button type="button" id="retry">Retry</button></section>`
    document.querySelector<HTMLButtonElement>('#retry')?.addEventListener('click', () => {
      if (!dataReady) void boot()
    })
  }
}

void boot()