// HOT MIX: the play book. Writes down every job: what each machine cost and wrecked, which wave took the lives, the score.
// It stays on this phone until the player sends it. No drawing in here; tools/plays.cjs reads what players send with this same file.
(function (root) {
'use strict';
const VERSION = '2.1', KEEP = 80, TOP = 5, BAG = 40, KEY = 'hotmix-log', SIM = root.SIM || require('./sim.js'), { round, floor, ceil, max, min } = Math;
const LEVEL = ['Laborer', 'Operator', 'Foreman', 'Superintendent'], TIMES = [1, 1.5, 2, 3], SIDES = ['drop', 'roll', 'crane', 'blast'], ENDS = ['running', 'stopped', 'lost', 'won'], FUN = ['', 'too easy', 'just right', 'too hard'];
// One job as a row of values. Phones out there hold these rows: new values go at the END, nothing ever moves.
// own = garage (cash lives dmg reach fix fuel sell flamer saw, since 2.1 also load pass works, one digit each). end = see ENDS. held = waves held, ot = overtime waves held. fast = seconds at 2x or 3x, fast3 = at 3x (since 1.6). calm = waves with the hands-off bonus, calmPay = what it paid (since 1.7). used = dollars for machines and upgrades, budget = what the job allows, credit = cones for staying under it, most = machines parked at the same time, got = achievements reached on this job, eff = crew efficiency in percent (since 1.8), again = every lost wave that was tried once more [wave, seconds, cash left, who got through, the vote], the rest of the page went back to before it (since 2.0). used, most and eff stand still after the win, overtime does not change them. from = taken over from an older version after this wave
// w = every wave [lives lost, seconds, cash when it started]. leak = who got through. m = every machine kind [bought, sold, dollars, damage, wrecked, 2nd, 3rd, 4th build, jams, share of the damage x100, share of the money x100, % of the time at work, % of its fire that did anything (both since 1.8)]. x = the big moves, the crane, exploding tankers [damage, wrecked]
const FIELDS = ['id', 'no', 'v', 'who', 'at', 'to', 'li', 'd', 'own', 'end', 'st', 'lives', 'full', 'wave', 'held', 'ot', 'kills', 'score', 'sec', 'fast', 'drops', 'rolls', 'marks', 'fixes', 'rides', 'early', 'cash', 'from', 'fps', 'slow', 'gfx', 'fun', 'w', 'leak', 'm', 'x', 'fast3', 'calm', 'calmPay', 'used', 'budget', 'credit', 'most', 'got', 'eff', 'again'];

// ---- achievements: [key, name, what to do, the three steps, all = everything together or best = the best of one job]. # = the number, |s and |(text) = only when it is more than one. A step pays as many cones as its place: 1, 2, 3
const GOALS = [
  ['cash', 'Money in the bank', 'Have $# in the bank on one job', [2000, 5000, 10000], 'best'], ['calm', 'Hands off', '# waves in a row without buying or upgrading while they run', [5, 10, 20], 'best'],
  ['kills', 'Wrecking crew', 'Wreck # trucks, all jobs together', [500, 1000, 5000], 'all'], ['boss', 'Boss hunter', 'Wreck # bosses, all jobs together', [10, 50, 150], 'all'],
  ['thrift', 'Under budget', 'Win a job #% under its machine budget', [10, 25, 40], 'best'], ['waste', 'No waste', 'Win a job with #% crew efficiency, as Operator or harder', [35, 45, 55], 'best'], ['crew', 'Small crew', 'Win a job with only # machines, as Operator or harder', [5, 3, 2], 'best'],
  ['top', 'Top of the line', 'Have # big upgrade|s|( at the same time) on one job', [1, 3, 6], 'best'], ['ot', 'Overtime', 'Hold # overtime waves in one go', [5, 10, 15], 'best'],
  ['drop', 'Direct hit', 'Wreck # trucks with one Hot Drop', [3, 5, 7], 'best'], ['roll', 'Flattened', 'Wreck # trucks with one Steamroller', [10, 20, 30], 'best'],
  ['clean', 'Not a scratch', 'Win # job|s without losing a life', [1, 5, 15], 'all'], ['fix', 'Quick wrench', 'Fix # machines by tapping them', [50, 250, 1000], 'all'],
  ['fleet', 'Know the fleet', 'Wreck 100 trucks with each of # machines', [4, 7, 10], 'all'], ['jobs', 'Every job', 'Win every job as #', ['Operator or harder', 'Foreman or harder', 'Superintendent'], 'all'],
];

const book = { who: '', known: [], pid: '', no: 0, games: [], top: [], err: [] };
try { Object.assign(book, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* private window: this visit only */ }
const id = (n) => Math.random().toString(36).slice(2, 2 + n), now = () => round(Date.now() / 1000), copy = (o) => JSON.parse(JSON.stringify(o)); if (!book.pid) book.pid = id(5);
const put = () => { try { localStorage.setItem(KEY, JSON.stringify(book)); } catch (e) { /* no room or not allowed: keep playing */ } };

// ---- writing: R = the job being written down, g = its game, W = the wave that is running, hot and flat = wrecked by the latest Hot Drop and Steamroller
let R = null, g = null, W = null, hot = 0, flat = 0;
// T = what the achievements count. It lives in the book, next to the steps already reached (goals)
const have = (k, i) => { const T = book.tally; return k === 'fleet' ? Object.values(T.by).filter((n) => n >= 100).length : k === 'jobs' ? SIM.LEVELS.filter((L, l) => (T.jobs[l] || 0) > i + 1).length : T[k] || 0; }, need = (k, i) => k === 'jobs' ? SIM.LEVELS.length : GOALS.find((o) => o[0] === k)[3][i];
const met = (k, i) => k === 'crew' ? have(k) > 0 && have(k) <= need(k, i) : have(k, i) >= need(k, i), best = (k, v) => { if (v > (book.tally[k] || 0)) book.tally[k] = v; };
function deed(k, i) { const [, name, what, s] = GOALS.find((o) => o[0] === k), n = s[i]; return { key: k, name, step: i + 1, pay: i + 1, text: what.replace('#', () => n.toLocaleString('en-US')).replace(/\|(?:\(([^)]*)\)|(\w+))/g, (m, a, b) => n === 1 ? '' : a || b) }; }
function check(quiet) {                                                // which steps are new? Each one is paid once, for good
  const l = []; for (const [k] of GOALS) { let n = book.goals[k] || 0; while (n < 3 && met(k, n)) { l.push(deed(k, n)); book.goals[k] = ++n; } } if (!l.length) return l;
  put(); if (!quiet) for (const a of l) { if (R) R.got.push(a.key + a.step); if (LOG.cheer) LOG.cheer(a); } return l;
}
const row = (k) => R.m[k] || (R.m[k] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), worth = () => g.towers.reduce((o, t) => (o[t.kind] = (o[t.kind] || 0) + t.spent, o), {});
const points = (r) => round((r.kills * 10 + r.held * 100 + (r.end === 3 ? r.st * 500 + r.lives * 25 : 0) + r.ot * 300 + r.early * 2) * TIMES[r.d]);
function take(t) { const b = t.bk || (t.bk = [0, 0]), m = row(t.kind), d = t.dealt - b[0]; m[3] += d; m[4] += t.kills - b[1]; if (W) W.pot[t.kind] = (W.pot[t.kind] || 0) + d; t.bk = [t.dealt, t.kills]; }
function shut() {                                                      // a wave is over: who did how much of the work with how much of the money
  if (!W) return; for (const t of g.towers) take(t); const end = worth(), kinds = new Set([...Object.keys(W.had), ...Object.keys(end), ...Object.keys(W.pot)]), val = (k) => ((W.had[k] || 0) + (end[k] || 0)) / 2; let D = 0, M = 0; for (const k of kinds) { D += W.pot[k] || 0; M += val(k); }
  if (D > 0 && M > 0) for (const k of kinds) { const m = row(k); m[9] += 100 * (W.pot[k] || 0) / D; m[10] += 100 * val(k) / M; } R.w.push([max(0, W.lives - max(0, g.lives)), round(g.t - W.t), floor(W.cash)]); W = null;
}
function clean() {
  const c = copy(R); for (const k in c.m) c.m[k] = c.m[k].map(round); c.sec = round(c.sec); c.fast = round(c.fast); c.fast3 = round(c.fast3); return c;
}
function note() {
  if (!R.no) R.no = ++book.no; R.to = now(); R.kills = g.kills; R.cash = floor(g.cash); if (!g.extra) { R.used = g.used; R.most = g.most; R.eff = round(100 * g.work()); } const E = {}; for (const t of g.towers) { const o = E[t.kind] || (E[t.kind] = [0, 0, 0, 0]); o[0] += t.busy; o[1] += t.shift; o[2] += t.hit; o[3] += t.shot; } for (const k in E) { const [a, b, c, d] = E[k], m = row(k); m[11] = b ? 100 * a / b : 0; m[12] = d ? 100 * min(1, c / d) : 0; } for (const k of SIDES) if (g.side[k].dealt) R.x[k] = [round(g.side[k].dealt), g.side[k].kills]; if (R.n) { R.fps = round(1000 * R.n / R.ms); R.slow = round(100 * R.late / R.n); } R.score = points(R);
  const c = clean(), i = book.games.findIndex((o) => o.id === R.id); if (i < 0) book.games.push(c); else book.games[i] = c;
  while (book.games.length > KEEP) { const old = book.games.findIndex((o) => o.sent); book.games.splice(max(0, old), 1); } put();      // the oldest page that was sent goes first
}
function rank() { const l = (book.top[R.li] || []).filter((o) => o.id !== R.id), was = (book.top[R.li] || []).find((o) => o.id === R.id); l.push({ id: R.id, who: R.who, s: max(R.score, was ? was.s : 0), d: R.d, ot: R.ot, at: R.at }); l.sort((a, b) => b.s - a.s); book.top[R.li] = l.slice(0, TOP); for (let i = 0; i < SIM.LEVELS.length; i++) book.top[i] = book.top[i] || []; put(); }
const ON = {
  dead({ e, by }) { const T = book.tally; T.kills++; if (e.D.boss) T.boss++; if (by && by.kind) T.by[by.kind] = (T.by[by.kind] || 0) + 1; if (by === g.side.drop) best('drop', ++hot); if (by === g.side.roll) best('roll', ++flat); },
  placed(t) { const m = row(t.kind); m[0]++; m[2] += t.spent; }, upgraded(t) { const m = row(t.kind); m[2] += SIM.TOWERS[t.kind].up[t.lv - 1]; m[4 + t.lv]++; best('top', g.towers.filter((o) => o.lv > 2).length); }, sold(t) { take(t); row(t.kind)[1]++; }, jam(t) { row(t.kind)[8]++; },
  fixed(o) { if (o.tap) { R.fixes++; book.tally.fix++; } }, marked(e) { if (e) R.marks++; }, dropCalled() { R.drops++; hot = 0; }, crusher() { R.rolls++; flat = 0; }, early(b) { R.early += b; }, calm(o) { R.calm++; R.calmPay += o.pay; best('calm', o.row); }, breach(e) { R.leak[e.kind] = (R.leak[e.kind] || 0) + 1; },
  wave() { W = { lives: g.lives, t: g.t, cash: g.cash, had: worth(), pot: {} }; R.wave = g.wave; },
  cleared() { shut(); if (g.extra) { R.ot = g.wave - g.L.waves.length; best('ot', R.ot); } else { R.held = g.wave; R.lives = g.lives; } note(); if (g.extra) rank(); },
  won(st) { shut(); R.held = g.L.waves.length; R.end = 3; R.st = st; R.lives = g.lives; R.credit = g.credit(); const T = book.tally, d = R.d; if (g.lives >= g.full && !R.again.length) T.clean++; if (d && (!T.crew || g.most < T.crew)) T.crew = g.most; best('thrift', floor(100 * g.thrift() + 1e-6)); if (d) best('waste', floor(100 * g.work() + 1e-6)); T.jobs[R.li] = max(T.jobs[R.li] || 0, d + 1); note(); rank(); },
  lost() { shut(); if (R.end !== 3) { R.end = 2; R.lives = 0; } note(); rank(); },
};
const MOVES = { dead: 1, calm: 1, cleared: 1, early: 1, sold: 1, upgraded: 1, fixed: 1, won: 1 };      // after these a step may be reached
const LOG = {
  VERSION, BAG, FIELDS, LEVEL, SIDES, ENDS, FUN, GOALS, book, gpu: '', have, need, met, deed, cheer: null,
  hear(n, d) { if (!R) return; if (ON[n]) ON[n](d); if (MOVES[n]) { best('cash', floor(g.cash)); check(); } },
  steps: () => GOALS.reduce((a, [k]) => a + (book.goals[k] || 0), 0),
  // the first start with achievements: the jobs in the book count too. Where it only knows a sum, the least that must have happened
  catchUp(save) {
    if (book.tally) return null; const T = book.tally = { cash: 0, calm: 0, kills: 0, boss: 0, thrift: 0, waste: 0, crew: 0, top: 0, ot: 0, drop: 0, roll: 0, clean: 0, fix: 0, by: {}, jobs: [] }; book.goals = {};
    for (const r of book.games) {
      const L = SIM.LEVELS[r.li], M = Object.entries(r.m || {}), sum = (i) => M.reduce((a, [, m]) => a + (m[i] || 0), 0), x = r.x || {}, w = r.w || [], isBoss = (k) => SIM.FOES[k] && SIM.FOES[k].boss, each = (l, n) => n ? ceil(l / n) : 0; if (!L) continue;
      T.kills += r.kills; T.fix += r.fixes || 0; best('cash', max(r.cash || 0, ...w.map((o) => o[2] || 0))); best('top', sum(7)); best('ot', r.ot || 0); for (const [k, m] of M) T.by[k] = (T.by[k] || 0) + m[4]; if (r.calm) best('calm', ceil(r.calm / (w.length - r.calm + 1))); if (x.drop) best('drop', each(x.drop[1], r.drops)); if (x.roll) best('roll', each(x.roll[1], r.rolls));
      let n = floor((r.ot || 0) / 3); for (const q of L.waves.slice(0, r.held)) for (const o of q) if (isBoss(o[0])) n += o[1]; for (const k in r.leak || {}) if (isBoss(k)) n -= r.leak[k]; T.boss += max(0, n);
      if (r.end !== 3) continue; if (r.lives >= r.full) T.clean++; if (r.d && (!T.crew || sum(0) < T.crew)) T.crew = sum(0); if (!r.ot && L.budget) best('thrift', floor(100 - 100 * sum(2) / L.budget[r.d])); T.jobs[r.li] = max(T.jobs[r.li] || 0, r.d + 1);
    }
    for (const k in save.done || {}) { const [l, d] = k.split('-').map(Number); T.jobs[l] = max(T.jobs[l] || 0, d + 1); } for (const n of save.best || []) best('ot', n || 0); const l = check(true); put(); return { n: l.length, pay: l.reduce((a, o) => a + o.pay, 0) };
  },
  // a job opens. state = the page as it was when a half-finished job was saved
  begin(game, li, d, own, state) {
    g = game; W = null; hot = flat = 0; if (!book.tally) LOG.catchUp({}); R = Object.assign({ id: Date.now().toString(36) + id(3), no: 0, v: VERSION, who: book.who, at: now(), to: 0, li, d, own, end: 0, st: 0, lives: g.lives, full: g.full, wave: 0, held: 0, ot: 0, kills: 0, score: 0, sec: 0, fast: 0, drops: 0, rolls: 0, marks: 0, fixes: 0, rides: 0, early: 0, cash: 0, from: 0, fps: 0, slow: 0, gfx: '', fun: 0, w: [], leak: {}, m: {}, x: {}, fast3: 0, calm: 0, calmPay: 0, used: 0, budget: g.budget, credit: 0, most: 0, got: [], eff: 0, again: [], n: 0, ms: 0, late: 0 }, state ? copy(state) : {});      // a page saved by an older version gets what it lacks
    if (state) { const p = book.games.find((o) => o.id === R.id); R.who = p ? p.who : R.who || book.who; R.own = own; R.full = g.full; }      // signed, or something bought in the garage, while it was waiting
    for (const t of g.towers) { t.bk = [t.dealt, t.kills]; if (!state) { const m = row(t.kind); m[0]++; m[2] += t.spent; m[4] += t.kills; for (let l = 1; l <= t.lv; l++) m[4 + l]++; } }
    if (state) { for (const k of SIDES) if (R.x[k]) { g.side[k].dealt = R.x[k][0]; g.side[k].kills = R.x[k][1]; } } else if (g.wave) { R.from = R.wave = g.wave; R.held = min(g.wave, g.L.waves.length); if (g.extra) { R.end = 3; R.st = 1; R.ot = g.wave - g.L.waves.length; } }
  },
  state: () => R && clean(),
  // the wave is lost and may be tried once more: the page as it was before it, plus the try that failed
  retry(state) {
    if (!R || !state) return state; const had = state.leak || {}, out = {}; for (const k in R.leak) if (R.leak[k] > (had[k] || 0)) out[k] = R.leak[k] - (had[k] || 0);
    return Object.assign(copy(state), { got: R.got.slice(), again: [...R.again, [R.wave, max(0, round(R.sec - state.sec)), R.cash, out]] });
  },
  // the player leaves: a job that is still going is written down as stopped
  stop() { if (R && g && (g.wave > R.from || R.end === 3) && g.state !== 'lost') { const open = !!W; shut(); if (R.end < 2) R.end = 1; note(); if (R.end === 3 && open) rank(); } R = g = W = null; },
  time(dt, speed) { if (R) { R.sec += dt; if (speed > 1) R.fast += dt; if (speed > 2) R.fast3 += dt; } },
  frame(ms, gfx) { if (R) { R.n++; R.ms += min(250, ms); if (ms > 50) R.late++; R.gfx = gfx; } },
  add(k) { if (R) R[k]++; },
  now: () => R, place: () => R ? (book.top[R.li] || []).findIndex((o) => o.id === R.id) : -1, best: (li) => book.top[li] || [], unsent: () => book.games.filter((r) => !r.sent),
  fun(n) { if (R) { R.fun = R.fun === n ? 0 : n; note(); } return R ? R.fun : 0; },
  sign(who) {                                                          // three letters. Pages nobody signed yet go to the first one who does
    book.who = who; if (who) book.known = [who, ...book.known.filter((k) => k !== who)].slice(0, 6); if (R) R.who = who; for (const o of [...book.games, ...book.top.flatMap((l) => l || [])]) if (!o.who || (R && o.id === R.id)) o.who = who; put();
  },
  fault(m) { m = String(m).slice(0, 160); const e = book.err.find((o) => o[0] === m); if (e) e[1]++; else book.err = [...book.err, [m, 1, VERSION]].slice(-6); put(); },
  // what a dollar bought: 100 = a machine does exactly the share of the wrecking that it is of the money
  rating(list) {
    const o = {}; for (const r of list) for (const k in r.m) { const m = r.m[k], s = o[k] || (o[k] = { kind: k, jobs: 0, n: 0, sold: 0, spent: 0, dealt: 0, kills: 0, up: [0, 0, 0], jams: 0, a: 0, b: 0 }); s.jobs++; s.n += m[0]; s.sold += m[1]; s.spent += m[2]; s.dealt += m[3]; s.kills += m[4]; for (let i = 0; i < 3; i++) s.up[i] += m[5 + i]; s.jams += m[8]; s.a += m[9]; s.b += m[10]; }
    return Object.values(o).filter((s) => s.b >= 20).map((s) => Object.assign(s, { worth: round(100 * s.a / s.b) })).sort((x, y) => y.worth - x.worth);
  },
  say(r) { const L = SIM.LEVELS[r.li], n = (v, t) => v + ' ' + t + (v === 1 ? '' : 's'), a = (r.again || []).length, more = a ? ` after ${a === 1 ? '1 retry' : a + ' retries'}` : ''; return `${L ? L.name : 'Job ' + (r.li + 1)}, ${LEVEL[r.d]}: ${r.end === 3 ? `won with ${r.lives} of ${r.full} lives${r.ot ? ', ' + n(r.ot, 'overtime wave') : ''}` : `${ENDS[r.end]} in wave ${r.wave}`}${more}, ${r.score.toLocaleString('en-US')} points`; },
  // ---- the letter: a few lines anyone can read, then everything in one squeezed block. 40 jobs at most, about 15,000 letters: a chat takes no more. The rest goes with the next one
  async letter(save) {
    const some = LOG.unsent(), list = some.length ? some.slice(0, BAG) : book.games.slice(-BAG); if (!list.length) return null; const u = navigator.userAgent, m = (u.match(/\(([^)]*)\)/) || [0, ''])[1].slice(0, 70), c = (u.match(/(Chrome|Version)\/\d+/g) || []).pop() || '';
    const all = { f: 1, v: VERSION, pid: book.pid, who: book.who, made: now(), no: book.no, phone: [m, c, root.SHELL ? 'app' : root.WEB && root.WEB.icon ? 'icon' : location.protocol.replace(':', ''), innerWidth + 'x' + innerHeight + '@' + (devicePixelRatio || 1), LOG.gpu, navigator.deviceMemory || 0, navigator.hardwareConcurrency || 0], old: save, err: book.err, goals: book.goals, tally: book.tally, g: list.map((r) => FIELDS.map((k) => r[k])) };
    const raw = new TextEncoder().encode(JSON.stringify(all)); let how = 'p', out = raw; if (root.CompressionStream) try { out = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()); how = 'z'; } catch (e) { out = raw; }
    let s = ''; for (let i = 0; i < out.length; i += 8192) s += String.fromCharCode(...out.subarray(i, i + 8192)); const code = `[HM1${how}:${btoa(s)}]`, rate = LOG.rating(list), name = (o) => `${SIM.TOWERS[o.kind].name} ${o.worth}`, last = list.slice(-12), half = min(3, floor(rate.length / 2)), jobs = list.length + (list.length === 1 ? ' job' : ' jobs');
    const text = [`Hot Mix play data from ${book.who || 'a player'}: ${jobs}, version ${VERSION}`, '', ...last.map((r) => '- ' + LOG.say(r)), ...(list.length > last.length ? [`- and ${list.length - last.length} before that`] : []), '', ...(half ? [`Best for the money: ${rate.slice(0, half).map(name).join(', ')}`, `Worst for the money: ${rate.slice(-half).reverse().map(name).join(', ')}`, '(100 = wrecks its fair share)', ''] : []), ...(LOG.steps() ? [`Achievements: ${LOG.steps()} of ${GOALS.length * 3}`, ''] : []), 'The rest is for the workshop. Please leave it as it is:', code].join('\n');
    return { text, jobs, ids: list.map((r) => r.id), fresh: some.length, code };
  },
  handed(l) { for (const r of book.games) if (l.ids.includes(r.id)) r.sent = 1; put(); },
};
if (root.addEventListener && root.document) { root.addEventListener('error', (e) => LOG.fault((e.message || 'error') + ' @' + String(e.filename || '').split('/').pop() + ':' + (e.lineno || 0))); root.addEventListener('unhandledrejection', (e) => LOG.fault('promise: ' + ((e.reason && e.reason.message) || e.reason))); }
root.LOG = LOG; if (typeof module !== 'undefined') module.exports = LOG;
})(typeof window !== 'undefined' ? window : globalThis);
