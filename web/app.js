"use strict";
const root = document.querySelector('#app');
const feedback = document.querySelector('#feedback');
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pct = (n, d) => d ? String(Math.round((n * 1000) / d) / 10) + '%' : 'No opportunity';
const el = (selector) => document.querySelector(selector);
const option = (id, text, current) => '<option value="' +
    esc(id) +
    '" ' +
    (id === current ? 'selected' : '') +
    '>' +
    esc(text) +
    '</option>';
let cards = [], historyMode = false, publicMode = false, report = {}, ix = 0;
function redraw(source) {
    const oldId = source?.id || document.activeElement?.id;
    const x = window.scrollX, y = window.scrollY;
    const tableX = source?.dataset.save ? source.closest('.tableWrap')?.scrollLeft : undefined;
    const open = ['reset', 'study'].includes(oldId || '')
        ? []
        : Array.from(root.querySelectorAll('details'), (d) => d.open);
    render();
    if (oldId === 'change')
        el('.tickets')?.classList.add('basis-changed');
    root.querySelectorAll('details').forEach((d, i) => {
        d.open = open[i] || false;
    });
    if (tableX !== undefined) {
        const table = el('.tableWrap');
        if (table)
            table.scrollLeft = tableX;
    }
    if (oldId)
        document.getElementById(oldId)?.focus({ preventScroll: true });
    window.scrollTo(x, y);
}
function notice() {
    return ('<span class="source' + (publicMode ? ' real-drafts' : '') + '">' +
        (historyMode
            ? 'Historical study · Local use'
            : publicMode
                ? 'Real drafts · ' + esc(eventName(cards[ix]?.event || ''))
                : 'Fixture study · Test data') +
        '</span>');
}
function method(text) {
    return ('<details class="method"><summary>How to read this study</summary><p>' +
        text +
        '</p>' +
        (historyMode
            ? '<h3>Import checks</h3><ul>' +
                Object.entries(report)
                    .map(([k, n]) => '<li>' + esc(k) + ' · ' + esc(n) + '</li>')
                    .join('') +
                '</ul>'
            : publicMode
                ? '<p>Open means the champion was still present in the recorded draft when the opening turn began. Only observed removals count. These are a few champion pairs from real drafts.</p>'
                : '<p>This fixture is test data. It shows the calculation and describes no real match.</p>') +
        '</details>');
}
function showRecovery(message = 'Check the local server and case file, then retry.') {
    cards = [];
    historyMode = false;
    publicMode = false;
    report = {};
    pinned.clear();
    root.innerHTML =
        '<section role="alert"><h2>Study unavailable</h2><p>' + esc(message) + '</p><button id="retry">Retry</button></section>';
    feedback.textContent = '';
    el('#retry')?.focus();
    el('#retry')?.addEventListener('click', (event) => {
        event.stopPropagation();
        location.reload();
    });
}
// Do not leave a previous brief printable if a later selection or redraw fails.
function onStudy(type, handle) {
    root.addEventListener(type, (event) => {
        if (!cards[ix])
            return;
        try {
            handle(event);
        }
        catch {
            showRecovery();
        }
    });
}
async function boot() {
    try {
        const r = await fetch('/cases', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
        if (!r.ok)
            return showRecovery();
        const d = await r.json();
        if (d?.kind !== 'practice' && d?.kind !== 'historical' && d?.kind !== 'public')
            return showRecovery();
        if (d.kind !== 'practice' && (!d.report || typeof d.report !== 'object' || Array.isArray(d.report) ||
            !Object.values(d.report).every(count)))
            return showRecovery();
        if (!Array.isArray(d.cards) || !d.cards.length ||
            !d.cards.every((c) => usableStudy(c, d.kind === 'historical', d.kind === 'public')))
            return showRecovery(d.kind === 'historical'
                ? 'Rebuild this local study with --prepare to include match references, then retry.'
                : undefined);
        historyMode = d.kind === 'historical';
        publicMode = d.kind === 'public';
        cards = d.cards;
        report = d.report ?? {};
        const query = new URLSearchParams(location.search);
        const param = Number(query.get('case'));
        // The table links here with its team and its filters. A team with no study gets the first one, and the page says so.
        const team = query.get('team');
        const found = cards.findIndex((card) => card.team === team);
        const ofTeam = Math.max(0, found);
        if (team && found < 0 && !query.has('case'))
            withoutStudy = team;
        ix = query.has('case') ? Number.isInteger(param) && param >= 0 && param < cards.length ? param : 0 : ofTeam;
        query.delete('case');
        const back = document.querySelector('.pair-back a');
        if (back && team) {
            back.href = '/?' + query.toString().replace(/\+/g, '%20');
            const view = { fearless: 'Fearless', banned: 'Under-banned', claim: 'the claim' }[query.get('view') ?? ''];
            if (view)
                back.textContent = `← Back to ${view}`;
        }
        render();
    }
    catch {
        showRecovery();
    }
}
function saveRoute() {
    const u = new URL(location.href);
    u.hash = '';
    u.searchParams.delete('case');
    if (ix || u.search)
        u.searchParams.set('case', String(ix));
    history.replaceState({}, '', u);
}
let withoutStudy = '';
function noStudyNote() {
    if (!withoutStudy)
        return '';
    const teams = [...new Set(cards.map((card) => card.team))];
    const list = teams.length > 1 ? teams.slice(0, -1).join(', ') + ' and ' + teams.at(-1) : teams[0] || '';
    return `<p class="warning screen-only" id="no-study">There is no pair study of ${esc(withoutStudy)}. The studies cover ${esc(list)}.</p>`;
}
let verifying = false;
async function refreshPermission() {
    if (!historyMode || verifying)
        return;
    verifying = true;
    try {
        const r = await fetch('/status', { cache: 'no-store', signal: AbortSignal.timeout(5000) });
        if (!r.ok || (await r.json()).kind !== 'historical') {
            showRecovery('Study access ended. Retry to open an available study.');
        }
    }
    catch {
        showRecovery('Offline. Reload to check study access.');
    }
    finally {
        verifying = false;
    }
}
// Safari gives no focus to a button that a mouse or a finger presses. The part that gets the focus next then shows a frame, as if a key
// had moved there. So after such a press the frames wait for the next key.
for (const sign of ['pointerdown', 'keydown']) {
    addEventListener(sign, () => document.documentElement.toggleAttribute('data-hand', sign === 'pointerdown'), true);
}
window.addEventListener('pageshow', () => {
    if (historyMode)
        void refreshPermission();
});
document.addEventListener('visibilitychange', () => {
    if (!document.hidden)
        void refreshPermission();
});
window.setInterval(() => {
    if (historyMode)
        void refreshPermission();
}, 15000);
const keys = ['prior', 'own', 'rival', 'taken', 'selected', 'passed'];
const names = {
    prior: 'Used earlier',
    own: 'Own ban',
    rival: 'Rival ban',
    taken: 'Rival opener',
    selected: 'Picked this turn',
    passed: 'Passed this turn',
};
// The study file says "Selected later". Everywhere else the word for it is "picked".
const detailText = (detail) => detail === 'Selected later' ? 'Picked later' : detail;
const gamesText = (n) => n + (n === 1 ? ' game' : ' games');
// The feed joins the league and the split with a dash, and writes a patch as a bare number.
const eventName = (event) => event.replace(/ [-—–] /g, ' ');
const patchName = (patch) => /^\d/.test(patch) ? 'Patch ' + patch : patch;
function leftOut(n) {
    if (!n)
        return 'Every game of this study is in the count.';
    return `${gamesText(n)} ${n === 1 ? 'is' : 'are'} left out: one of the two champions never appears in ${n === 1 ? 'its draft' : 'their drafts'}, so nothing shows that it was available.`;
}
const count = (v) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const label = (v) => typeof v === 'string' && v.trim().length > 0;
const nameKey = (name) => name.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
function calendarDay(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value))
        return false;
    const date = new Date(value + 'T00:00:00Z');
    return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}
function usableScope(s) {
    return (!!s && count(s.games) && count(s.series) && typeof s.robust === 'boolean' &&
        !!s.common && [s.common.left, s.common.right, s.common.both, s.common.neither].every(count) &&
        Array.isArray(s.counts) && s.counts.length === 2 &&
        s.counts.every((c) => c && count(c.open) && count(c.series) && keys.every((k) => count(c[k]))));
}
const isOpen = (key) => key === 'selected' || key === 'passed';
const inScope = (group, game) => group === 0 || (group === 1 ? game === 1 : game > 1);
// Independently audit the printable summaries, including cards the user has yet to open.
function tally(rows) {
    const counts = [0, 1].map((i) => {
        const v = { prior: 0, own: 0, rival: 0, taken: 0, selected: 0, passed: 0, open: 0, series: 0 };
        const series = new Set();
        for (const row of rows) {
            const key = row.outcomes[i][0];
            v[key]++;
            if (isOpen(key))
                series.add(row.s);
        }
        v.open = v.selected + v.passed;
        v.series = series.size;
        return v;
    });
    const common = { left: 0, right: 0, both: 0, neither: 0 };
    const decisive = new Set();
    for (const row of rows) {
        const [a, b] = row.outcomes.map(([key]) => key);
        if (!isOpen(a) || !isOpen(b))
            continue;
        if (a === b)
            common[a === 'selected' ? 'both' : 'neither']++;
        else {
            common[a === 'selected' ? 'left' : 'right']++;
            decisive.add(row.s);
        }
    }
    const [a, b] = counts;
    const difference = Math.sign(a.selected * b.open - b.selected * a.open);
    const direction = difference === Math.sign(common.left - common.right) ? difference : 0;
    return { counts, common, decisive, direction };
}
function reconciles(rows, summary) {
    const series = new Set(rows.map((r) => r.s));
    if (rows.length !== summary.games || series.size !== summary.series)
        return false;
    const { counts, common, decisive, direction } = tally(rows);
    if (counts.some((v, i) => keys.some((k) => v[k] !== summary.counts[i][k]) ||
        v.open !== summary.counts[i].open || v.series !== summary.counts[i].series))
        return false;
    if (common.left !== summary.common.left || common.right !== summary.common.right ||
        common.both !== summary.common.both || common.neither !== summary.common.neither)
        return false;
    // Both a missing warning and an unwarranted warning misstate the ledger.
    const robust = rows.every((r) => r.independent) && direction !== 0 &&
        counts.every((v) => v.open >= 10 && v.series >= 3) && decisive.size >= 3 &&
        common.left + common.right >= 10 &&
        [...series].every((s) => tally(rows.filter((r) => r.s !== s)).direction === direction);
    return summary.robust === robust;
}
// A study number identifies a source series only within this card. Missing
// ordinals are valid when every game for that series was unresolved.
function uniqueGames(c, historical) {
    const byOrdinal = new Map();
    const bySeries = new Map();
    const pins = new Set();
    for (const row of c.rows) {
        if (pins.has(pinKey(row)))
            return false;
        pins.add(pinKey(row));
        if (!historical) {
            if (row.match !== undefined)
                return false;
            continue;
        }
        // Historical preparation does not supply a separate eligibility list.
        if (!row.match || row.independent)
            return false;
        const { seriesId, gameId, date } = row.match;
        if (!label(seriesId) || !label(gameId) || seriesId !== seriesId.trim() || gameId !== gameId.trim() ||
            !calendarDay(date) || date < c.dates[0] || date > c.dates[1])
            return false;
        if (byOrdinal.has(row.s) && byOrdinal.get(row.s) !== seriesId)
            return false;
        byOrdinal.set(row.s, seriesId);
        const series = bySeries.get(seriesId) ?? { ordinal: row.s, games: new Set(), numbers: new Set() };
        if (series.ordinal !== row.s || series.games.has(gameId) || series.numbers.has(row.n))
            return false;
        series.games.add(gameId);
        series.numbers.add(row.n);
        bySeries.set(seriesId, series);
    }
    return true;
}
const earlierPick = /^Game ([1-4])(?: · (Own team|Rival))?$/;
function validTurn(row, first, observedOnly) {
    const slots = new Set();
    for (const [key, detail] of row.outcomes) {
        // analysis.audit.classify names the first applicable step of the draft.
        if (key === 'prior') {
            const earlier = earlierPick.exec(detail);
            if (!earlier || Number(earlier[1]) >= row.n)
                return false;
        }
        else if (key === 'passed') {
            if (detail === 'Unused') {
                if (observedOnly)
                    return false;
            }
            else if (!['Banned later', 'Selected later', 'Rival took later'].includes(detail))
                return false;
        }
        else {
            // The two champions cannot occupy the same ban, opener or selection slot.
            if (slots.has(detail))
                return false;
            slots.add(detail);
            if (key === 'taken') {
                if (first || detail !== 'Rival first pick')
                    return false;
            }
            else if (key === 'selected') {
                if (detail !== 'Opening slot 1' && (first || detail !== 'Opening slot 2'))
                    return false;
            }
            else {
                if (!/^Ban [1-6]$/.test(detail))
                    return false;
                const firstTeamBan = Number(detail.at(-1)) % 2 === 1;
                if ((key === 'own') !== (first === firstTeamBan))
                    return false;
            }
        }
    }
    return true;
}
// Full Fearless carries picks, never bans, through later games in a series.
// A referenced game may itself be absent from this role, patch or date range.
function consistentPriors(rows) {
    const bySeries = new Map();
    for (const row of rows) {
        const series = bySeries.get(row.s) ?? [];
        series.push(row);
        bySeries.set(row.s, series);
    }
    for (const series of bySeries.values()) {
        series.sort((a, b) => a.n - b.n);
        for (const index of [0, 1]) {
            let picked = 0;
            let actor = '';
            for (const row of series) {
                const [key, detail] = row.outcomes[index];
                if (key === 'prior') {
                    const prior = earlierPick.exec(detail);
                    const game = Number(prior[1]);
                    if (picked ? game !== picked : series.some(r => r.n >= game && r.n < row.n))
                        return false;
                    if (actor && prior[2] && prior[2] !== actor)
                        return false;
                    picked = game;
                    actor ||= prior[2] ?? '';
                }
                else {
                    if (picked)
                        return false;
                    if (key === 'selected' || detail === 'Selected later')
                        actor = 'Own team';
                    if (key === 'taken' || detail === 'Rival took later')
                        actor = 'Rival';
                    if (actor)
                        picked = row.n;
                }
            }
        }
    }
    return true;
}
function usableStudy(c, historical, publicStudy = false) {
    return (!!c && [c.team, c.event, c.patch].every(label) && c.roster === 5 &&
        (c.role === 'First pick' || c.role === 'Second pick') &&
        [c.dates, c.pair].every((pair) => Array.isArray(pair) && pair.length === 2 && pair.every(label)) &&
        c.dates.every(calendarDay) && c.dates[0] <= c.dates[1] && nameKey(c.pair[0]) !== nameKey(c.pair[1]) &&
        Array.isArray(c.unresolved) && c.unresolved.every((n) => count(n) && n >= 1 && n <= 5) &&
        Array.isArray(c.scopes) && c.scopes.length === 3 && c.scopes.every(usableScope) &&
        Array.isArray(c.rows) && c.rows.length > 0 && c.rows.length + c.unresolved.length >= 3 &&
        c.rows.every((row) => row && count(row.s) && row.s > 0 && count(row.n) && row.n >= 1 && row.n <= 5 &&
            typeof row.independent === 'boolean' && (row.side === 'blue' || row.side === 'red') &&
            Array.isArray(row.outcomes) && row.outcomes.length === 2 &&
            row.outcomes.every((o) => Array.isArray(o) && o.length === 2 && keys.includes(o[0]) && label(o[1])) &&
            validTurn(row, c.role === 'First pick', historical || publicStudy)) &&
        uniqueGames(c, historical) && consistentPriors(c.rows) &&
        c.scopes.every((summary, i) => summary.counts.every(v => v.open > 0) &&
            reconciles(c.rows.filter((r) => inScope(i, r.n)), summary)) &&
        c.scopes[0].counts.some(v => v.selected > 0) && c.scopes[0].counts.some(v => v.passed > 0) &&
        c.scopes[0].counts.some(v => v.open < c.rows.length));
}
let conditional = false, scope = 0, active = 'all', pinned = new Set();
const pinKey = (r) => r.s + '-' + r.n;
const stamp = (r) => historyMode && r.match
    ? `Series ${r.match.seriesId} · G${r.n} · ${r.match.date} · Game ID ${r.match.gameId}`
    : 'S' + r.s + ' · G' + r.n;
function studyLabel(c, i) {
    const title = [c.team, c.pair.join(' + '), patchName(c.patch), c.role];
    if (historyMode) {
        title.unshift('Study ' + (i + 1));
        title.push(c.event, c.dates.join(' to '));
    }
    return title.join('  /  ');
}
const ticketFilter = (i, key) => i + '-' + key;
function ledgerFilters(c) {
    // Keep the original pair index even when the displayed tickets change places.
    return [
        { id: 'all', label: 'All outcomes', matches: () => true },
        {
            id: 'both', label: 'Both open',
            matches: (r) => r.outcomes.every(([k]) => k === 'selected' || k === 'passed'),
        },
        ...keys.map((key) => ({
            id: key, label: 'Either champion · ' + names[key],
            matches: (r) => r.outcomes.some(([k]) => k === key),
        })),
        ...c.pair.flatMap((champion, i) => keys.map((key) => ({
            id: ticketFilter(i, key), label: champion + ' · ' + names[key],
            matches: (r) => r.outcomes[i][0] === key,
        }))),
    ];
}
function render() {
    const c = cards[ix], summary = c.scopes[scope], co = summary.common;
    const match = (n) => inScope(scope, n);
    const games = c.rows.filter((r) => match(r.n));
    const commonCount = co.left + co.right + co.both + co.neither;
    const filters = ledgerFilters(c).filter(f => f.id !== 'both' || commonCount > 0);
    const filter = filters.find((f) => f.id === active) ?? filters[0];
    const filtered = games.filter(filter.matches);
    const question = commonCount
        ? `When ${esc(c.pair.join(' and '))} were both open, what did ${esc(c.team)} choose on the opening turn?`
        : `No shared openings here. What kept ${esc(c.pair.join(' and '))} from being available together?`;
    const exposure = commonCount
        ? `Review ${commonCount} shared opening${commonCount === 1 ? '' : 's'} separately.`
        : 'At most one of the two was available on each opening turn.';
    const removed = summary.counts.some(v => v.open < summary.games);
    const passed = summary.counts.some(v => v.passed > 0);
    const selected = summary.counts.some(v => v.selected > 0);
    const laterPick = games.some(row => row.outcomes.some(([, detail]) => detail === 'Selected later' || detail === 'Rival took later'));
    const prompt = removed
        ? passed ? 'Compare a removal with a pass.' : 'Check what removed each unavailable champion.'
        : passed
            ? selected ? 'Compare a pick with a pass.' : 'Check why each opening counts as a pass.'
            : 'Check which opening slot each champion filled.';
    const sharedButton = commonCount
        ? `<button id="both-open" data-type="both" aria-pressed="${active === 'both'}">Show shared draft${commonCount === 1 ? '' : 's'}</button>`
        : '';
    const pinnedRows = games.filter((r) => pinned.has(pinKey(r)));
    const denominator = (i) => (conditional ? summary.counts[i].open : summary.games);
    const order = [0, 1].sort((a, b) => summary.counts[b].selected * denominator(a) - summary.counts[a].selected * denominator(b));
    const compare = order
        .map((i) => {
        const v = summary.counts[i];
        const denom = conditional ? v.open : summary.games;
        return `<article class="ticket"><div class="stub"><span>0${i + 1} / ${esc(c.role)}</span><span>open in ${v.series} series</span></div>
   <div class="content"><h2>${esc(c.pair[i])}</h2><div class="ratio"><b class="basis">${v.selected} / ${denom}<small>${conditional ? 'open turn' : 'game'}${denom === 1 ? '' : 's'} with this pick</small></b><strong>${pct(v.selected, denom)}</strong></div>
   <div class="meter" aria-hidden="true">${games.map((r) => `<span class="${conditional || r.outcomes[i][0] === 'selected' ? r.outcomes[i][0] : 'neutral'}"></span>`).join('')}</div>
   <div class="key"><span class="selected">${names.selected}</span>${conditional ? '<span class="passed">' + names.passed + '</span><span class="removed">Removed</span>' : '<span>Other games</span>'}</div>
   <p>${v.open} open · ${summary.games - v.open} removed before the turn</p>
   <div class="tear"></div>
   <div class="fates">${keys.map((k) => `<button id="k${i}-${k}" data-type="${ticketFilter(i, k)}" aria-pressed="${active === ticketFilter(i, k)}" aria-label="${names[k]} ${v[k]} for ${esc(c.pair[i])}" title="Show ${esc(c.pair[i])} · ${names[k]}"><span>${names[k]}</span><b>${v[k]}</b></button>`).join('')}</div></div></article>`;
    })
        .join('');
    const scopeName = scope === 2 && games.length && games.every((r) => r.n === 2)
        ? `Game 2 only in this ${publicMode ? 'study' : 'fixture'}` : ['All games', 'Game 1', 'Games 2–5'][scope];
    feedback.textContent = [c.team, scopeName, conditional ? 'Open turns' : 'All games of this study',
        filter.label, filtered.length + ' of ' + gamesText(summary.games), pinnedRows.length + ' saved in scope'].join('. ');
    root.innerHTML = `<header><div class="brand"><img src="/mark.svg" alt="">Passed at Pick</div>${notice()}<button id="reset">Start again</button></header>${noStudyNote()}
 <div class="toolbar"><label><small>Opponent and champion pair</small><select id="study">${cards.map((c, i) => option(i, studyLabel(c, i), ix)).join('')}</select></label><div class="row">${['All games', 'Game 1', 'Games 2–5'].map((v, i) => `<button class="switch" id="s${i}" data-scope="${i}" aria-pressed="${scope === i}">${v}</button>`).join('')}</div></div>
 <div class="hero"><div><div class="eyebrow">${esc(eventName(c.event))} · ${esc(c.role)} · ${esc(patchName(c.patch))}</div><h1>Did they pass or lose access?</h1>${historyMode ? `<b>Study ${ix + 1} · Observed removals only</b>` : ''}
 <p>${esc(c.team)} · Same ${c.roster}-player roster · ${esc(c.dates.join(' to '))}</p></div><span aria-hidden="true" class="dispenser"></span><button id="change" aria-pressed="${conditional}">${conditional ? 'Count all games of this study' : 'Count open turns only'}</button></div>
 <div class="layout"><div class="tickets">${compare}</div>
 <aside class="panel"><span class="eyebrow">${conditional ? 'Share of open turns' : 'Share of all games of this study'}</span>
  <h2>${gamesText(summary.games)} in ${summary.series} series</h2>
 <b class="scope">${scopeName}</b>
  <p>${conditional ? 'The cards are sorted by share of open turns.' : 'Each share uses all games of this study.'} ${removed ? 'Look at how often each champion was open before you compare them.' : 'Both champions were open in every game in this group.'}</p>
  <div class="box"><h3>Both were open in ${commonCount} of ${gamesText(summary.games)}.${commonCount ? ' At this turn they picked:' : ''}</h3>${!commonCount ? '' : [co.left, co.right, co.both, co.neither].map((v, i) => `<div class="row"><span>${esc(['Only ' + c.pair[0], 'Only ' + c.pair[1], 'Both', 'Neither'][i])}</span><b class="push">${v}</b></div>`).join('')}${sharedButton}</div>
 <p class="warning">In ${gamesText(co.left + co.right)} they picked only one of the two. ${summary.robust ? 'The result is consistent under the stated checks.' : 'The evidence is limited or unstable. Review the drafts before you make a tactical choice.'}</p>
  <p class="muted">${leftOut(c.unresolved.filter(match).length)} ${historyMode || publicMode ? 'A champion is open when no recorded pick or ban took it before this turn, and a later pick or ban shows that it was available. The study does not rank what the team prefers.' : 'Eligibility is defined by the fixture.'}</p></aside></div>
  <section class="ledger"><div class="row"><h2>Turn ledger</h2><small id="result-count">${filtered.length} of ${gamesText(summary.games)}</small><label class="push screen-only">Show <select id="filter" aria-label="Show drafts" aria-describedby="result-count">${filters.map((f) => option(f.id, f.label, active)).join('')}</select></label></div>
 <p class="muted">${historyMode ? 'Use the series, game ID and date to find the source draft.' : 'A study holds games of one event, one patch, the same five players and one pick order, so game numbers can be missing.'} Tick Save to put a draft on the coach brief below, which you can print. Press a count on a card to see only its drafts.</p>
 <div class="tableWrap"><table><thead><tr><th>Game</th><th>Side</th><th>${esc(c.pair[0])}</th><th>${esc(c.pair[1])}</th><th>Save</th></tr></thead><tbody>${filtered.map((r) => `<tr><th scope="row" class="match-ref">${esc(stamp(r))}</th><td>${esc(r.side)}</td>${r.outcomes.map(([k, why]) => `<td><strong class="label ${k}">${names[k]}</strong><small>${esc(detailText(why))}</small></td>`).join('')}<td><label class="pin"><input id="pick-${r.s}-${r.n}" type="checkbox" aria-label="Save ${esc(stamp(r))}" data-save="${pinKey(r)}" ${pinned.has(pinKey(r)) ? 'checked' : ''}></label></td></tr>`).join('')}</tbody></table></div>${!filtered.length ? `<div class="empty"><p>No drafts match ${esc(filter.label)} in ${scopeName}.</p><button id="clear-filter" data-type="all">Show all outcomes</button></div>` : ''}
 </section>
 <div class="ledger-end"><button id="back-to-tickets">Return to comparison</button><span>${pinnedRows.length} saved in ${scopeName}</span></div>
 <section class="brief"><div class="row"><span class="eyebrow">Coach brief · ${scopeName}</span><button id="print" class="push primary">Print brief</button></div><p class="print-only">Begin with the same question for both champions. How often did they appear in the opening turn?</p>
 <h2>${question}</h2>
  <p>${laterPick ? 'A later pick still counts as an opening pass. ' : ''}${exposure} ${c.role === 'Second pick' ? 'Both slots in the opening pair count as one turn.' : 'Only the first pick counts as the opening turn.'}</p>
 <p>${summary.counts.map((v, i) => `${esc(c.pair[i])} · ${v.selected}/${summary.games} overall · ${v.selected}/${v.open} when open · ${summary.games - v.open} removed`).join('<br>')}</p>
  <p><b>${pinnedRows.length} of ${summary.games} draft${summary.games === 1 ? '' : 's'} saved.</b> ${pinnedRows.length < pinned.size ? `Other saved drafts are outside ${scopeName}. Return to All games to include them.` : prompt}</p>
  <div>${pinnedRows.map((r) => `<p class="pinned-draft">${esc(stamp(r))} · ${r.outcomes.map(([k, v], i) => esc(c.pair[i]) + ' ' + names[k].toLowerCase() + ' (' + esc(detailText(v)) + ')').join(' · ')}</p>`).join('') || '<span class="muted">No draft is saved in this group of games. Tick Save beside a draft and it stands here.</span>'}</div></section>
 ${method('Full Fearless removes earlier picks on both sides. Earlier bans expire. This comparison then counts six opening bans and the rival opener when applicable. The second team’s first pair is one turn. A later pick still counts as an opening pass. A game is in a study when the drafts show what happened to both champions. A study needs open turns for both champions, in Game 1 and in the later games. A strong preference also needs ten opportunities per champion and ten decisive common choices, each across at least three series, and stability without each series.')}`;
}
function reset(i) {
    ix = i;
    withoutStudy = '';
    scope = 0;
    conditional = false;
    active = 'all';
    pinned.clear();
    saveRoute();
}
onStudy('change', (e) => {
    const t = e.target;
    if (t.id === 'study')
        reset(+t.value);
    if (t.id === 'filter')
        active = t.value;
    if (t.dataset.save) {
        if (t.checked)
            pinned.add(t.dataset.save);
        else
            pinned.delete(t.dataset.save);
    }
    redraw(t);
});
onStudy('click', (e) => {
    const t = e.target.closest('button');
    if (!t)
        return;
    if (t.id === 'back-to-tickets') {
        el('.hero')?.scrollIntoView({ block: 'start' });
        el('#change')?.focus({ preventScroll: true });
        return;
    }
    if (t.id === 'reset')
        reset(0);
    if (t.id === 'change')
        conditional = !conditional;
    if (t.id === 'print') {
        window.print();
        return;
    }
    if (t.dataset.scope) {
        scope = Number(t.dataset.scope);
        active = 'all';
    }
    if (t.dataset.type)
        active = active === t.dataset.type ? 'all' : t.dataset.type;
    redraw(t);
    if (t.dataset.type) {
        el('.ledger')?.scrollIntoView({ block: 'start' });
        if (e.detail === 0)
            el('#filter')?.focus({ preventScroll: true });
    }
});
void boot();
