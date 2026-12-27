import {
  claim,
  countOf,
  draftsBehind,
  fearless,
  gap,
  headline,
  iconSlug,
  leagueYears,
  parseDrafts,
  patchesIn,
  rate,
  splitsIn,
  spotlight,
  tableFor,
  teamsIn,
  underBanned,
  underBannedTeams,
  whatNext,
  type Drafts,
  type Filters,
  type GameEntry,
  type Row,
  type TeamTable,
} from './wide-core.js'

type Measure = 'picks' | 'open' | 'bannedAgainst' | 'bannedBy'
type SortKey = 'champion' | 'picks' | 'open' | 'gap' | 'picks1' | 'picksL' | 'bannedAgainst' | 'bannedBy'
type SortDirection = 'ascending' | 'descending'
type View = 'table' | 'fearless' | 'banned' | 'claim'
type ShowMode = 'picked' | '5' | '10' | 'all'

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
let view: View = 'table'
let sortKey: SortKey = 'gap'
let sortDirection: SortDirection = 'descending'
let showAllRows = false
let showMode: ShowMode = 'picked'
let search = ''
let claimChampion = ''
let returnFocus: HTMLElement | null = null

const underBannedThresholds = { minOpen: 8, minRate: 0.4, maxBanShare: 0.15 }

// For text that is already escaped: a line break must not part a count such as "8 of 13".
const keepWhole = (html: string): string => html.replace(/\d+ of \d+(?: games?| chances?| times?)?\.?|Games \d and \d|\d+ (?:games?|times?|chances?)/g, '<span class="keep">$&</span>')
const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}[character] || character))

function portrait(champion: string, size = 40, tone = ''): string {
  const slug = iconSlug(champion)
  if (!slug) return ''
  return `<img class="champ${tone ? ` is-${tone}` : ''}" src="/c-${slug}.webp" alt="" width="${size}" height="${size}" style="--size:${size}px" />`
}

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

function validQueryView(): View {
  const requested = new URLSearchParams(location.search).get('view')
  return requested === 'fearless' || requested === 'banned' || requested === 'claim' ? requested : 'table'
}

function validQueryShowAll(nextView: View): boolean {
  return nextView === 'table' && new URLSearchParams(location.search).get('all') === '1'
}

function optionList(values: string[], selected: string, anyLabel?: string): string {
  const any = anyLabel === undefined ? '' : `<option value="">${escapeHtml(anyLabel)}</option>`
  return any + values.map((value) => `<option value="${escapeHtml(value)}"${value === selected ? ' selected' : ''}>${escapeHtml(value)}</option>`).join('')
}

function queryForView(nextView: View): string {
  const query = new URLSearchParams()
  query.set('view', nextView)
  query.set('league', filters.league)
  query.set('year', String(filters.year))
  query.set('team', filters.team)
  if (filters.split) query.set('split', filters.split)
  if (filters.patch) query.set('patch', filters.patch)
  if (filters.side) query.set('side', filters.side)
  if (filters.order) query.set('order', filters.order)
  if (nextView === 'claim' && claimChampion) query.set('champion', claimChampion)
  if (nextView === 'table' && showAllRows) query.set('all', '1')
  return query.toString().replace(/\+/g, '%20')
}

function writeQuery(): void {
  history.replaceState(null, '', `${location.pathname}?${queryForView(view)}`)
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
      <details class="more-filters" id="more-filters"><summary>More filters</summary></details>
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
    </div>
  </section>`
}

function spotlightMarkup(table: TeamTable, title: string, note: string): string {
  const best = spotlight(table)
  if (!best) {
    return `<aside class="spotlight"><section class="finding" aria-live="polite"><h1 id="finding-headline">${keepWhole(escapeHtml(title))}</h1>${note}</section></aside>`
  }
  const chances = draftsBehind(table, best.champion, 'open')
  const dots = chances.map((entry, index) => {
    const picked = entry.picked.includes(best.champion)
    return `<li class="dot ${picked ? 'picked' : 'passed'}" aria-label="${picked ? 'Picked' : 'Passed'}, ${escapeHtml(entry.date)} against ${escapeHtml(entry.opponent)}, game ${entry.number}" title="${escapeHtml(entry.date)} · ${escapeHtml(entry.opponent)}"><span aria-hidden="true">${picked ? '✓' : '✕'}</span><span class="visually-hidden">${index + 1}</span></li>`
  }).join('')
  const tickets = underBanned(table, underBannedThresholds).slice(0, 3).map((row) => `<li>
      ${portrait(row.champion, 36)}<strong>${escapeHtml(row.champion)}</strong>
      <span>${row.picks} of ${row.open} when open</span><b>${row.bannedAgainst}</b>
    </li>`).join('')
  const barRaw = Math.round((best.picks * 100) / Math.max(table.games, 1))
  const barOpen = Math.round((best.picks * 100) / Math.max(best.open, 1))
  return `<aside class="spotlight" aria-label="Biggest gap between raw and open">
    <p class="spot-label">Biggest gap between raw and open</p>
    <div class="spot-id">${portrait(best.champion, 120, 'hero')}<div><strong class="spot-name">${escapeHtml(best.champion)}</strong><p>${keepWhole(`Banned against ${escapeHtml(filters.team)} ${countOf(best.bannedAgainst, 'time')}, and by them ${countOf(best.bannedBy, 'time')}.`)}</p></div></div>
    <div class="spot-rates">
      <div class="rate raw"><small>Raw rate</small><b data-count="${barRaw}" data-suffix="%">${barRaw}%</b><span>${best.picks} of ${table.games} games</span></div>
      <div class="rate open"><small>When open</small><b data-count="${barOpen}" data-suffix="%">${barOpen}%</b><span>${best.picks} of ${best.open} chances</span></div>
    </div>
    <section class="finding" aria-live="polite">
      <h1 id="finding-headline">${keepWhole(escapeHtml(title))}</h1>
      ${note}
    </section>
    <h2 class="spot-sub">The ${chances.length} times ${escapeHtml(best.champion)} was open <span>✓ picked · ✕ passed</span></h2>
    <ol class="dots">${dots}</ol>
    <div class="spot-split">
      <div><small>Game 1</small><b>${best.picks1} of ${best.open1}</b></div>
      <div><small>Later games · Fearless</small><b>${best.picksL} of ${best.openL}</b></div>
    </div>
    ${tickets ? `<h2 class="spot-sub">Under-banned <span>Banned against them</span></h2><ol class="tickets">${tickets}</ol>` : ''}
  </aside>`
}

function screenMarkup(): string {
  const table = activeTable()
  const tableHeadline = headline(table) || `${filters.team} has too few open chances for a finding in this filter.`
  const title = view === 'table'
    ? tableHeadline
    : view === 'fearless'
      ? `What ${filters.team} takes in Game 1, and what they turn to later.`
      : view === 'banned'
        ? `Champions that ${filters.team} takes when open and rivals rarely ban.`
        : `Check a claim for ${filters.team}.`
  const note = view === 'table'
    ? `<p class="finding-note">${table.games} games of ${escapeHtml(filters.team)} in ${escapeHtml(filters.league)} ${filters.year} · the biggest gap of all champions with 10 or more open chances</p>`
    : ''
  const links: { view: View; label: string }[] = [
    { view: 'table', label: 'Table' },
    { view: 'fearless', label: 'Fearless' },
    { view: 'banned', label: 'Under-banned' },
    { view: 'claim', label: 'Check a claim' },
  ]
  const finding = view === 'table'
    ? ''
    : `<section class="finding" aria-live="polite">
      <h1 id="finding-headline">${escapeHtml(title)}</h1>
      ${note}
    </section>`
  const body = view === 'table'
    ? `<div class="desk">${spotlightMarkup(table, title, note)}${viewMarkup(table)}</div>`
    : `${finding}${viewMarkup(table)}`
  return `<div class="page-shell">
    <header class="site-header">
      <a class="brand" href="/" aria-label="Passed at Pick home"><svg viewBox="0 0 40 40" aria-hidden="true"><rect x="5" y="6" width="30" height="8" rx="2" fill="none" stroke="currentColor" stroke-width="3"/><rect x="5" y="17" width="30" height="8" rx="2" fill="none" stroke="currentColor" stroke-width="3"/><rect x="5" y="28" width="20" height="6" rx="2" fill="none" stroke="currentColor" stroke-width="3"/></svg><span>Passed at Pick</span></a>
      <p class="context"><strong>${escapeHtml(filters.team)}</strong><i aria-hidden="true">&#9656;</i><span>${escapeHtml(filters.league)} ${filters.year}</span><i aria-hidden="true">&#9656;</i><span>${table.games} games</span></p>
      <nav aria-label="Main navigation">${links.map((link) => `<a href="/?${queryForView(link.view)}"${view === link.view ? ' aria-current="page"' : ''}>${link.label}</a>`).join('')}<a href="/pairs.html?${queryForView(view)}">Pair study</a></nav>
    </header>
    ${controlMarkup()}
    ${body}
    <details class="method">
      <summary>How to read this</summary>
      <div class="method-copy">
        <p>An open chance means the champion was not banned or picked before this team's first pick turn. A champion picked earlier in the series is no longer open because of Fearless Draft. A game played with a missed ban is not in these counts, but its picks still close champions.</p>
        <p>Picks are counted by team and champion. A small number of open chances is a lead, not proof.</p>
        <p>Source: Cloud9 x JetBrains hackathon GRID starter data for League of Legends. Dates: 2025-01-15 to 2026-10-12. Games: 1,709 complete drafts.</p>
      </div>
    </details>
  </div>`
}

function score(row: Row, table: TeamTable, key: SortKey): number | string {
  if (key === 'gap') return gap(row, table.games)
  if (key === 'champion') return row.champion
  return row[key]
}

function metricButton(
  row: Pick<Row, 'champion'>,
  table: TeamTable,
  measure: Measure,
  text: string,
  label: string,
  ticket = false,
  bucket?: string,
): string {
  const bucketAttribute = bucket ? ` data-bucket="${escapeHtml(bucket)}"` : ''
  return `<button type="button" class="metric-button${ticket ? ' open-ticket' : ''}" data-ledger="${measure}" data-champion="${escapeHtml(row.champion)}"${bucketAttribute} aria-label="${escapeHtml(label)}">${escapeHtml(text)}</button>`
}

function tableMarkup(table: TeamTable): string {
  const query = search.trim().toLowerCase()
  const rows = table.rows
    .filter((row) => {
      const meetsShowMode = showMode === 'picked'
        ? row.picks >= 1
        : showMode === '5'
          ? row.open >= 5
          : showMode === '10'
            ? row.open >= 10
            : true
      return meetsShowMode && row.champion.toLowerCase().includes(query)
    })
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
    { key: 'bannedAgainst', label: 'Rival bans' },
    { key: 'bannedBy', label: 'Own bans' },
  ]
  // The roles keep this a table for a screen reader on a phone, where the style draws each champion as a block.
  const heading = columns.map(({ key, label }) => `<th role="columnheader" scope="col"${sortKey === key ? ` aria-sort="${sortDirection}"` : ' aria-sort="none"'}><button type="button" class="sort-button" data-sort="${key}">${label}</button></th>`).join('')
  const body = rows.map((row, index) => {
    const rawRate = rate(row.picks, table.games)
    const openRate = rate(row.picks, row.open)
    const gapPoints = Math.round(gap(row, table.games))
    const sign = gapPoints > 0 ? '+' : ''
    const chances = (picks: number, open: number, name: string, bucket: string): string => open
      ? metricButton(row, table, 'open', `${picks} of ${open}`, `${name}, ${row.champion}, picked ${picks} of ${countOf(open, 'time')} when open`, false, bucket)
      : '<span class="none">0 of 0</span>'
    return `<tr role="row"${index >= 15 ? ' class="extra"' : ''}>
      <th role="rowheader" scope="row"><span class="champ-cell">${portrait(row.champion, 44)}<span>${escapeHtml(row.champion)}</span></span></th>
      <td role="cell" data-label="Picked" class="bar-cell">${metricButton(row, table, 'picks', `${row.picks} of ${table.games} · ${rawRate}`, `Picked, ${row.champion}, ${row.picks} of ${countOf(table.games, 'game')}`)}<i class="bar raw" style="width:${Math.min(100, Math.round((row.picks * 100) / Math.max(table.games, 1)))}%"></i></td>
      <td role="cell" data-label="When open" class="bar-cell">${metricButton(row, table, 'open', `${row.picks} of ${row.open} · ${openRate}`, `When open, ${row.champion}, ${row.picks} of ${row.open}, ${openRate}`, true)}<i class="bar open" style="width:${Math.min(100, Math.round((row.picks * 100) / Math.max(row.open, 1)))}%"></i></td>
      <td role="cell" data-label="Gap" class="number gap-number">${metricButton(row, table, 'open', `${sign}${gapPoints}`, `Gap, ${row.champion}, ${gapPoints} points`)}</td>
      <td role="cell" data-label="Game 1" class="number">${chances(row.picks1, row.open1, 'Game 1', '1')}</td>
      <td role="cell" data-label="Later games" class="number">${chances(row.picksL, row.openL, 'Later games', '2,3,4,5')}</td>
      <td role="cell" data-label="Rival bans">${metricButton(row, table, 'bannedAgainst', `${row.bannedAgainst} of ${table.games}`, `Rival bans, ${row.champion}, ${countOf(row.bannedAgainst, 'game')}`)}</td>
      <td role="cell" data-label="Own bans">${metricButton(row, table, 'bannedBy', `${row.bannedBy} of ${table.games}`, `Own bans, ${row.champion}, ${countOf(row.bannedBy, 'game')}`)}</td>
    </tr>`
  }).join('')
  const team = escapeHtml(filters.team)
  const holds = showMode === 'picked'
    ? `Champions that ${team} picked at least once.`
    : showMode === 'all'
      ? 'Every champion that was open or banned.'
      : `Champions with ${showMode} or more open chances for ${team}.`
  return `<table role="table">
    <caption>${holds} Open: not banned or picked before the team's first pick turn. Gap: open percent minus picked percent, before rounding. Press a number to see its drafts.</caption>
    <thead role="rowgroup"><tr role="row">${heading}</tr></thead>
    <tbody role="rowgroup">${body || '<tr role="row"><td role="cell" class="empty-row" colspan="8">No champions match these filters.</td></tr>'}</tbody>
  </table>${rows.length > 15
    ? `<button type="button" id="toggle-all-rows" aria-expanded="${showAllRows}">${showAllRows ? 'Show the top 15' : `Show all ${rows.length}`}</button>`
    : ''}`
}

function renderTable(): void {
  const target = document.querySelector<HTMLElement>('#table-wrap')
  if (target) {
    target.classList.toggle('show-all', showAllRows)
    target.innerHTML = tableMarkup(activeTable())
    writeQuery()
  }
}

function fearlessMarkup(table: TeamTable): string {
  const viewData = fearless(drafts, filters)
  const buckets = viewData.buckets.map((bucket, index) => {
    if (bucket.games === 0) {
      return `<article class="fearless-column"><h2>${bucket.label}</h2><p>No games in this filter</p></article>`
    }
    const bucketKey = index === 0 ? '1' : index === 1 ? '2,3' : '4,5'
    const picks = bucket.top.map((pick) => `<li>
      <span class="champ-cell">${portrait(pick.champion, 36)}<span>${escapeHtml(pick.champion)}</span></span>
      ${metricButton({ champion: pick.champion }, table, 'picks', String(pick.picks), `${pick.champion}, ${pick.picks} picks in ${bucket.label}`, false, bucketKey)}
    </li>`).join('')
    return `<article class="fearless-column">
      <h2>${bucket.label}</h2>
      <p class="fearless-games">${bucket.games} ${bucket.games === 1 ? 'game' : 'games'}</p>
      <p class="fearless-key"><span>Champion</span><span>Picks</span></p>
      <ol>${picks}</ol>
      <p class="fearless-closed">On average, ${bucket.closedTopFive} of their five most picked champions were closed.</p>
    </article>`
  }).join('')
  const gameOne = table.byGame.filter((game) => game.number === 1)
  const lateGames = table.byGame.filter((game) => game.number === 4 || game.number === 5)
  const gameOneChampions = new Set(gameOne.flatMap((game) => game.picked)).size
  const lateChampions = new Set(lateGames.flatMap((game) => game.picked)).size
  return `<section class="fearless-view" aria-label="Fearless draft view">
    <div class="fearless-grid">${buckets}</div>
    <p class="fearless-summary">Game 1 uses ${gameOneChampions} different champions in ${gameOne.length} games. Games 4 and 5 use ${lateChampions} different champions in ${lateGames.length} games.</p>
  </section>`
}

/** An empty list is a dead end, so it names the teams that do have an entry. */
function teamsWithOneMarkup(): string {
  const scope = `${filters.league} ${filters.year}${filters.split || filters.patch || filters.side || filters.order ? ' with these filters' : ''}`
  const teams = underBannedTeams(drafts, filters, underBannedThresholds)
  if (teams.length === 0) return `<h2 class="under-banned-teams-title">No team in ${escapeHtml(scope)} has one.</h2>`
  const buttons = teams.map(({ team, champions }) => `<li><button type="button" data-open-team="${escapeHtml(team)}">
      ${portrait(champions[0], 44)}<span><strong>${escapeHtml(team)}</strong><span>${escapeHtml(champions.join(', '))}</span></span>
    </button></li>`).join('')
  return `<h2 class="under-banned-teams-title">${teams.length} of ${countOf(teamsIn(drafts, filters.league, filters.year).length, 'team')} in ${escapeHtml(scope)} ${teams.length === 1 ? 'has' : 'have'} one:</h2>
    <ul class="under-banned-teams">${buttons}</ul>`
}

function underBannedMarkup(table: TeamTable): string {
  const rows = underBanned(table, underBannedThresholds)
  if (rows.length === 0) {
    const minRate = Math.round(underBannedThresholds.minRate * 100)
    const maxBanShare = Math.round(underBannedThresholds.maxBanShare * 100)
    return `<section class="under-banned-view" aria-label="Under-banned champions">
      <p class="under-banned-empty">No champion passes the filter: at least ${underBannedThresholds.minOpen} open chances, picked in ${minRate}% of them, banned in at most ${maxBanShare}% of games.</p>
      ${teamsWithOneMarkup()}
    </section>`
  }
  const items = rows.map((row) => `<li class="under-banned-row">
    <strong class="under-banned-champion">${portrait(row.champion, 56, 'hero')}<span>${escapeHtml(row.champion)}</span></strong>
    <p>${keepWhole(`Picked ${row.picks} of ${countOf(row.open, 'time')} when open`)} · ${rate(row.picks, row.open)}</p>
    <p>${keepWhole(`Banned against them in ${row.bannedAgainst} of ${countOf(table.games, 'game')}`)}</p>
    ${metricButton(row, table, 'open', 'Show the drafts', `Show the drafts for ${row.champion}`, true)}
  </li>`).join('')
  return `<section class="under-banned-view" aria-label="Under-banned champions"><ol class="under-banned-list">${items}</ol></section>`
}

// One game of a list. On a phone each game is a block, and the names stand beside its values.
function gameRow(entry: GameEntry, last?: [name: string, value: string]): string {
  const values: [string, string][] = [
    ['Date', escapeHtml(entry.date)],
    ['Against', escapeHtml(entry.opponent)],
    ['Game', String(entry.number)],
    ['Side', entry.side === 'b' ? 'Blue' : 'Red'],
    ['Pick order', entry.order === 'first' ? 'First pick' : 'Second pick'],
    ['Result', entry.result === 'W' ? 'Win' : entry.result === 'L' ? 'Loss' : 'Not recorded'],
  ]
  if (last) values.push(last)
  return `<tr role="row">${values.map(([name, value]) => `<td role="cell" data-label="${name}">${value}</td>`).join('')}</tr>`
}

function claimLedgerMarkup(table: TeamTable, champion: string, measure: 'picks' | 'passed', title: string): string {
  const entries = draftsBehind(table, champion, measure)
  const headingId = measure === 'picks' ? 'picked-in-heading' : 'passed-in-heading'
  const rows = entries.map((entry) => gameRow(entry, measure === 'passed' ? ['What came next', whatNext(drafts, entry, champion)] : undefined)).join('')
  return `<section class="claim-ledger">
    <h2 id="${headingId}">${title}</h2>
    <div class="claim-table-wrap" role="region" aria-label="${title} games" tabindex="0"><table role="table" class="game-list" aria-labelledby="${headingId}">
      <caption class="visually-hidden">${title}</caption>
      <thead><tr><th scope="col">Date</th><th scope="col">Against</th><th scope="col">Game</th><th scope="col">Side</th><th scope="col">Pick order</th><th scope="col">Result</th>${measure === 'passed' ? '<th scope="col">What came next</th>' : ''}</tr></thead>
      <tbody>${rows || '<tr><td class="empty-row" colspan="7">No games in this filter.</td></tr>'}</tbody>
    </table></div>
  </section>`
}

function claimMarkup(table: TeamTable): string {
  if (!claimChampion) {
    const finding = headline(table)
    claimChampion = table.rows.find((row) => finding?.startsWith(`${table.team} picked ${row.champion} in `))?.champion || table.rows[0]?.champion || drafts.champions[0] || ''
  }
  const claimResult = claim(table, claimChampion)
  const resultMarkup = claimResult && claimResult.open > 0
    ? `<p class="claim-sentence">${keepWhole(escapeHtml(claimResult.sentence))}</p>
      <p class="claim-passed">Passed ${countOf(claimResult.passed, 'time')} when open</p>
      <div class="claim-ledgers">
        ${claimLedgerMarkup(table, claimChampion, 'picks', 'Picked in')}
        ${claimLedgerMarkup(table, claimChampion, 'passed', 'Passed in')}
      </div>`
    : `<p class="claim-sentence">${escapeHtml(table.team)} never had a chance to pick ${escapeHtml(claimChampion)} in this filter.</p>`
  return `<section class="claim-view" aria-label="Check a claim">
    <form class="claim-form">
      ${portrait(claimChampion, 72, 'hero')}
      <label>Champion<select id="claim-champion">${optionList(drafts.champions, claimChampion)}</select></label>
    </form>
    <section class="claim-output" id="claim-output" aria-live="polite">${resultMarkup}</section>
  </section>`
}

function viewMarkup(table: TeamTable): string {
  if (view === 'table') {
    return `<section class="table-section" aria-label="Champion table">
      <div class="table-tools">
        <label>Find a champion<input id="find-champion" type="search" value="${escapeHtml(search)}" /></label>
        <label>Show<select id="show-minimum">
          <option value="picked"${showMode === 'picked' ? ' selected' : ''}>Picked at least once</option>
          <option value="5"${showMode === '5' ? ' selected' : ''}>5 or more open chances</option>
          <option value="10"${showMode === '10' ? ' selected' : ''}>10 or more open chances</option>
          <option value="all"${showMode === 'all' ? ' selected' : ''}>Every row</option>
        </select></label>
      </div>
      <div class="table-wrap" id="table-wrap"></div>
    </section>`
  }
  if (view === 'fearless') return fearlessMarkup(table)
  if (view === 'banned') return underBannedMarkup(table)
  return claimMarkup(table)
}

function stateFor(entry: GameEntry, champion: string, measure: Measure): string {
  if (measure === 'open') return entry.picked.includes(champion) ? 'Picked' : `Passed. ${whatNext(drafts, entry, champion)}`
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
  const bucket = button.dataset.bucket
  const entries = draftsBehind(table, champion, measure).filter((entry) => !bucket || bucket.split(',').includes(String(entry.number)))
  const bucketLabel = bucket ? ` · ${bucket === '1' ? 'Game 1' : bucket === '2,3' ? 'Games 2 and 3' : bucket === '4,5' ? 'Games 4 and 5' : 'Games 2 to 5'}` : ''
  const label = measure === 'open'
    ? `Picked ${countOf(entries.filter((entry) => entry.picked.includes(champion)).length, 'time')} in ${countOf(entries.length, 'chance')}`
    : measure === 'picks'
      // A Fearless column opens one bucket of games, so count that bucket, not the season.
      ? `Picked in ${bucket ? entries.length : row.picks} of ${countOf(bucket ? table.byGame.filter((game) => bucket.split(',').includes(String(game.number))).length : table.games, 'game')}`
      : measure === 'bannedAgainst'
        ? `Banned against them in ${countOf(row.bannedAgainst, 'game')}`
        : `Banned by them in ${countOf(row.bannedBy, 'game')}`
  ledgerTitle.innerHTML = keepWhole(escapeHtml(`${filters.team} · ${champion} · ${label}${bucketLabel}`))
  ledgerBody.innerHTML = entries.map((entry) => gameRow(entry, ['This champion', stateFor(entry, champion, measure)])).join('')
  returnFocus = button
  ledger.showModal()
  ledgerClose.focus()
}

function preferredTeamInFilters(): string {
  const names = sortedTeams(filters.league, filters.year)
  return preferredTeam(names)
}

let counted = false
function countUp(): void {
  if (counted) return
  counted = true
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const targets = [...document.querySelectorAll<HTMLElement>('[data-count]')]
  const start = performance.now()
  const tick = (now: number) => {
    const k = Math.min(1, (now - start) / 900)
    for (const el of targets) el.textContent = `${Math.round(Number(el.dataset.count) * (1 - (1 - k) ** 3))}${el.dataset.suffix ?? ''}`
    if (k < 1) requestAnimationFrame(tick)
  }
  for (const el of targets) el.textContent = `0${el.dataset.suffix ?? ''}`
  requestAnimationFrame(tick)
}

function render(activeId?: string): void {
  const wasOpen = document.querySelector<HTMLDetailsElement>('#more-filters')?.open || false
  root.innerHTML = screenMarkup()
  const details = document.querySelector<HTMLDetailsElement>('#more-filters')
  if (details) details.open = wasOpen
  renderTable()
  countUp()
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
    showMode = (event.currentTarget as HTMLSelectElement).value as ShowMode
    renderTable()
  })
  document.querySelector<HTMLSelectElement>('#claim-champion')?.addEventListener('change', (event) => {
    claimChampion = (event.currentTarget as HTMLSelectElement).value
    writeQuery()
    render('claim-champion')
  })
  if (activeId) document.getElementById(activeId)?.focus({ preventScroll: true })
}

// Safari gives no focus to a button that a mouse or a finger presses. The part that gets the focus next then shows a frame, as if a key
// had moved there. So after such a press the frames wait for the next key.
for (const sign of ['pointerdown', 'keydown']) {
  addEventListener(sign, () => document.documentElement.toggleAttribute('data-hand', sign === 'pointerdown'), true)
}

root.addEventListener('click', (event) => {
  const target = event.target
  if (!(target instanceof Element)) return
  // A press on the champion opens the same drafts as its number "When open".
  const button = target.closest<HTMLButtonElement>('button') || target.closest('#table-wrap tbody tr')?.querySelector<HTMLButtonElement>('.open-ticket')
  if (!button) return
  if (button.id === 'toggle-all-rows') {
    showAllRows = !showAllRows
    renderTable()
  } else if (button.dataset.sort) {
    const key = button.dataset.sort as SortKey
    if (key === sortKey) sortDirection = sortDirection === 'ascending' ? 'descending' : 'ascending'
    else {
      sortKey = key
      sortDirection = 'ascending'
    }
    renderTable()
  } else if (button.dataset.openTeam) {
    filters.team = button.dataset.openTeam
    writeQuery()
    render('team')
  } else if (button.dataset.ledger) {
    showLedger(button)
  }
})

ledger.addEventListener('close', () => returnFocus?.focus({ preventScroll: true }))
ledgerClose.addEventListener('click', () => ledger.close())

function showLoadError(): void {
  root.innerHTML = `<section class="load-error" role="alert"><h1>Data could not load</h1><p>Check the local server, then try again.</p><button type="button" id="retry">Retry</button></section>`
  document.querySelector<HTMLButtonElement>('#retry')?.addEventListener('click', () => {
    if (!dataReady) void boot()
  })
}

async function boot(): Promise<void> {
  try {
    const [draftResponse, wideResponse] = await Promise.all([
      fetch('/data/drafts.json', { cache: 'no-store' }),
      fetch('/data/wide.json', { cache: 'no-store' }),
    ])
    if (!draftResponse.ok || !wideResponse.ok) {
      showLoadError()
      return
    }
    const [draftData] = await Promise.all([draftResponse.json(), wideResponse.json()])
    drafts = parseDrafts(draftData)
    filters = validQueryFilters()
    view = validQueryView()
    const requestedChampion = new URLSearchParams(location.search).get('champion')
    claimChampion = view === 'claim' && requestedChampion && drafts.champions.includes(requestedChampion)
      ? requestedChampion
      : ''
    showAllRows = validQueryShowAll(view)
    dataReady = true
    writeQuery()
    render()
  } catch {
    showLoadError()
  }
}

void boot()
