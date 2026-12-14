// Turns the in-memory studio object (the shape the screens already use)
// into database rows, and back. Signed URLs and blob: links are not stored.

const RECORDING_MAX = 20 * 1024 * 1024;
const ATTACHMENT_MAX = 8 * 1024 * 1024;
export { RECORDING_MAX, ATTACHMENT_MAX };

export function blankState(){
  return {
    users: [], assignments: [], sessions: [], lessons: [], posts: [],
    threads: {}, groups: [], announcements: [], library: [], challenges: [],
    rewards: [], redemptions: [], signoffs: {}, events: [],
    schedule: { open: false, term: '', slots: [] },
    invoices: [], payments: [], gemLog: [], charts: [], progress: {},
    medals: [], medalAwards: {}, expenses: [], recurring: [],
    settings: {
      studio: 'Cynthia’s Suzuki Studio', joinCode: '', ppm: 10, minPerGem: 5,
      defaultGoal: 120, defaultRate: 120, leaderboard: true, signoff: true,
      recordings: true, rates: { 30: 100, 45: 140, 60: 160 },
    },
    board: null,
  };
}

const num = n => (n == null || n === '' || Number.isNaN(Number(n)) ? null : Math.round(Number(n) * 100) / 100);
const int = n => (n == null || n === '' || Number.isNaN(Number(n)) ? null : Math.round(Number(n)));
const str = v => (v == null || v === '' ? null : String(v));
const text = v => (v == null ? '' : String(v));
const bool = v => !!v;
const arr = v => (Array.isArray(v) ? v : []);
const sorted = v => arr(v).map(x => String(x)).sort();
const iso = v => { if (!v) return null; const d = new Date(v); return Number.isNaN(d.getTime()) ? null : d.toISOString(); };
const day = v => { if (!v) return null; const s = String(v); return s.length >= 10 ? s.slice(0, 10) : s; };

function filesOut(list){
  return arr(list).filter(f => f && (f.path || f.name)).map(f => ({
    name: f.name || 'file',
    type: f.type || '',
    path: f.path || null,
  }));
}
function filesIn(list){
  return arr(list).map(f => ({ name: f.name || 'file', type: f.type || '', path: f.path || null, url: f.url || '' }));
}

let seq = 0;
function nid(){ seq += 1; return 'n' + Date.now().toString(36) + seq.toString(36); }

/** Fill ids the screens don't track (chat messages, comments) so rows can be updated. */
export function ensureIds(S){
  for (const p of arr(S.posts)) for (const c of arr(p.comments)) if (!c.id) c.id = nid();
  for (const list of Object.values(S.threads || {})) for (const m of arr(list)) if (!m.id) m.id = nid();
  for (const list of Object.values(S.medalAwards || {})) for (const a of arr(list)) if (!a.id) a.id = nid();
  for (const g of arr(S.gemLog)) if (!g.id) g.id = nid();
}

export function snapshot(S){
  ensureIds(S);
  const users = arr(S.users).map(u => ({
    id: u.id,
    auth_id: u.authId || null,
    role: u.role,
    name: u.name || '',
    email: u.email && u.email !== '—' ? String(u.email).trim() : null,
    status: u.role === 'parent' ? (u.status || 'Active') : null,
    pay_code: u.role === 'parent' ? str(u.payCode) : null,
    consent_at: u.consentAt ? iso(u.consentAt) : null,
    parent_id: u.parent || null,
    book: str(u.book),
    lesson_day: u.role === 'student' ? int(u.lessonDay) : null,
    goal: u.role === 'student' ? int(u.goal) : null,
    gems: u.role === 'student' ? int(u.gems) || 0 : 0,
    rate: u.role === 'student' ? num(u.rate) : null,
    len: u.role === 'student' ? int(u.len) : null,
    pin: u.role === 'student' ? str(u.pin) : null,
    chart: u.role === 'student' ? str(u.chart) : null,
    ring: u.role === 'student' ? (u.ring || 'ultramarine') : null,
    owned: u.role === 'student' ? sorted(u.owned && u.owned.length ? u.owned : ['ultramarine']) : [],
    freezes: u.role === 'student' ? int(u.freezes) || 0 : 0,
    archived: u.role === 'student' ? bool(u.archived) : false,
  })).sort((a, b) => (a.parent_id ? 1 : 0) - (b.parent_id ? 1 : 0) || a.id.localeCompare(b.id));

  const groups = arr(S.groups).map(g => ({ id: g.id, name: g.name || '' }));
  const group_members = arr(S.groups).flatMap(g => sorted(g.members).map(student_id => ({ group_id: g.id, student_id })));

  const assignments = arr(S.assignments).map(a => ({
    id: a.id, student_id: a.sid, cat: a.cat || '', title: a.title || '',
    goal: text(a.goal), notes: text(a.notes), html: a.html ? String(a.html) : null,
    done: sorted(a.done), lesson_id: a.lessonId || null, video: bool(a.video), files: filesOut(a.files),
  }));

  const sessions = arr(S.sessions).map(s => ({
    id: s.id, student_id: s.sid, occurred_on: day(s.date), minutes: int(s.min) || 0,
    item_id: s.item || null, item_title: str(s.itemTitle), logged_by: s.by || null,
  }));

  const lessons = arr(S.lessons).map(l => ({
    id: l.id, student_id: l.sid, occurred_on: day(l.date), notes: text(l.notes),
    items: arr(l.items).map(i => ({ cat: i.cat || '', title: i.title || '', goal: i.goal || '' })),
  }));

  const posts = arr(S.posts).map(p => ({
    id: p.id, student_id: p.sid, occurred_on: day(p.date), title: p.title || '',
    dur: p.dur || '', storage_path: p.storagePath || null, mime: p.mime || null,
  }));
  const post_comments = arr(S.posts).flatMap(p => arr(p.comments).map(c => {
    const row = { id: c.id, post_id: p.id, author_id: c.by, body: c.text || '' };
    if (c.at) row.created_at = iso(c.at);
    return row;
  }));
  const post_likes = arr(S.posts).flatMap(p => sorted(p.likes).map(user_id => ({ post_id: p.id, user_id })));

  const messages = [];
  for (const [parentId, list] of Object.entries(S.threads || {})) {
    for (const m of arr(list)) messages.push({ id: m.id, parent_id: parentId, author_id: m.by, body: m.text || '', created_at: iso(m.at) });
  }

  const announcements = arr(S.announcements).map(a => ({
    id: a.id, title: a.title || '', body: a.text || '', audience: a.audience || 'all',
    pinned: bool(a.pinned), created_at: iso(a.at),
  }));
  const announcement_reads = arr(S.announcements).flatMap(a => sorted(a.reads).map(user_id => ({ announcement_id: a.id, user_id })));

  const library = arr(S.library).map(l => ({
    id: l.id, book: l.book || '', cat: l.cat || '', title: l.title || '',
    goal: text(l.goal), notes: text(l.notes), html: l.html ? String(l.html) : null,
    video: bool(l.video), files: filesOut(l.files),
  }));

  const challenges = arr(S.challenges).map(c => ({
    id: c.id, title: c.title || '', description: c.desc || '', type: c.type, target: int(c.target) || 1,
    gems: int(c.gems) || 0, starts_on: day(c.start), ends_on: day(c.end), audience: c.audience || 'all',
  }));
  const challenge_claims = arr(S.challenges).flatMap(c => sorted(c.claimed).map(student_id => ({ challenge_id: c.id, student_id })));

  const rewards = arr(S.rewards).map(r => ({ id: r.id, name: r.name || '', cost: int(r.cost) || 0, description: r.desc || '', img: r.img || null }));
  const redemptions = arr(S.redemptions).map(r => ({ id: r.id, student_id: r.sid, reward_id: r.reward, occurred_on: day(r.date), status: r.status || 'pending' }));

  const signoffs = Object.entries(S.signoffs || {}).filter(([, v]) => v).map(([key]) => {
    const at = key.indexOf('@');
    return { student_id: key.slice(0, at), week: key.slice(at + 1) };
  });

  const events = arr(S.events).map(e => ({
    id: e.id, occurred_on: day(e.date), time_of_day: e.time || '', title: e.title || '',
    type: e.type || 'other', audience: e.audience || 'all', fee: num(e.fee) || 0, note: text(e.note), applied: bool(e.applied),
  }));

  const st = S.settings || {};
  const settings = {
    id: 1, studio: st.studio || 'Cynthia’s Suzuki Studio', join_code: st.joinCode || '',
    ppm: int(st.ppm) || 1, min_per_gem: int(st.minPerGem) || 1, default_goal: int(st.defaultGoal) || 120,
    default_rate: int(st.defaultRate) || 0, leaderboard: st.leaderboard !== false, signoff: st.signoff !== false,
    recordings: st.recordings !== false,
    rates: {
      30: num((st.rates || {})[30]) || 0,
      45: num((st.rates || {})[45]) || 0,
      60: num((st.rates || {})[60]) || 0,
    },
  };
  const sch = S.schedule || { open: false, term: '', slots: [] };
  const schedule = { id: 1, signups_open: bool(sch.open), term: sch.term || '' };
  const slots = arr(sch.slots).map(sl => ({
    id: sl.id, day: int(sl.day), start_time: sl.start, len: int(sl.len) || 30,
    student_id: sl.sid || null,
  }));

  const invoices = arr(S.invoices).map(i => ({
    id: i.id, parent_id: i.pid, month: i.month,
    lines: arr(i.lines).map(l => ({
      id: l.id, sid: l.sid || null, label: l.label || '', amount: num(l.amount) || 0, kind: l.kind || 'extra', ev: l.ev || null,
    })),
  }));
  const payments = arr(S.payments).map(p => ({
    id: p.id, parent_id: p.pid, occurred_on: day(p.date), amount: num(p.amount) || 0, method: p.method || '', note: text(p.note),
  }));
  const expenses = arr(S.expenses).map(e => ({ id: e.id, occurred_on: day(e.date), description: e.desc || '', cat: e.cat || '', amount: num(e.amount) || 0 }));
  const recurring = arr(S.recurring).map(r => ({
    id: r.id, description: r.desc || '', cat: r.cat || '', amount: num(r.amount) || 0,
    freq: r.freq || 'monthly', starts_on: day(r.start), ends_on: r.end ? day(r.end) : null,
  }));
  const gem_log = arr(S.gemLog).map(g => ({
    id: g.id, student_id: g.sid, amount: int(g.amount) || 0, reason: g.reason || '', occurred_on: day(g.date), author_id: g.by || null,
  }));
  const charts = arr(S.charts).map(c => ({ id: c.id, name: c.name || '', book: c.book || '', src: c.src || '', sections: c.sections || [] }));
  const progress = [];
  for (const [studentId, items] of Object.entries(S.progress || {})) {
    for (const [itemId, mark] of Object.entries(items || {})) {
      if (!mark || !mark.s) continue;
      progress.push({ student_id: studentId, item_id: itemId, status: int(mark.s), marked_on: day(mark.d) });
    }
  }
  const medals = arr(S.medals).map(m => ({
    id: m.id, name: m.name || '', description: m.desc || '', ch: m.ch || '', color: m.color || 'gold', rule: m.rule || 'manual', n: int(m.n) || 1,
  }));
  const medal_awards = [];
  for (const [studentId, list] of Object.entries(S.medalAwards || {})) {
    for (const a of arr(list)) medal_awards.push({ id: a.id, student_id: studentId, medal_id: a.mid, awarded_on: day(a.date) });
  }

  return {
    users, groups, group_members, assignments, sessions, lessons, posts, post_comments, post_likes,
    messages, announcements, announcement_reads, library, challenges, challenge_claims, rewards, redemptions,
    signoffs, events, settings: [settings], schedule: [schedule], slots, invoices, payments, expenses, recurring,
    gem_log, charts, progress, medals, medal_awards,
  };
}

function userIn(row){
  const u = {
    id: row.id, authId: row.auth_id || null, role: row.role, name: row.name || '',
    consentAt: row.consent_at || null,
  };
  if (row.role === 'parent') {
    u.email = row.email || '—';
    u.status = row.status || 'Active';
    u.payCode = row.pay_code || '';
    u.kids = [];
  }
  if (row.role === 'teacher') u.email = row.email || '';
  if (row.role === 'student') {
    u.parent = row.parent_id;
    u.book = row.book || '';
    u.lessonDay = row.lesson_day ?? 1;
    u.goal = row.goal ?? 0;
    u.gems = row.gems ?? 0;
    u.rate = row.rate == null ? 0 : Number(row.rate);
    u.len = row.len ?? 30;
    u.pin = row.pin || '';
    u.chart = row.chart || null;
    u.ring = row.ring || 'ultramarine';
    u.owned = arr(row.owned);
    u.freezes = row.freezes || 0;
    u.archived = !!row.archived;
  }
  return u;
}

export function hydrate(tables){
  const T = tables || {};
  const users = arr(T.users).map(userIn);
  const byParent = {};
  users.forEach(u => { if (u.parent) (byParent[u.parent] ||= []).push(u.id); });
  users.forEach(u => { if (u.role === 'parent') u.kids = byParent[u.id] || []; });

  const commentsBy = {};
  arr(T.post_comments).forEach(c => { (commentsBy[c.post_id] ||= []).push({ id: c.id, by: c.author_id, text: c.body || '', at: c.created_at || null }); });
  const likesBy = {};
  arr(T.post_likes).forEach(l => { (likesBy[l.post_id] ||= []).push(l.user_id); });
  const posts = arr(T.posts).map(p => ({
    id: p.id, sid: p.student_id, date: day(p.occurred_on), title: p.title || '', dur: p.dur || '',
    storagePath: p.storage_path || null, mime: p.mime || null,
    likes: likesBy[p.id] || [], comments: commentsBy[p.id] || [],
  }));

  const threads = {};
  arr(T.messages).forEach(m => {
    (threads[m.parent_id] ||= []).push({ id: m.id, by: m.author_id, text: m.body || '', at: m.created_at });
  });
  for (const list of Object.values(threads)) list.sort((a, b) => String(a.at).localeCompare(String(b.at)));

  const members = {};
  arr(T.group_members).forEach(m => { (members[m.group_id] ||= []).push(m.student_id); });
  const groups = arr(T.groups).map(g => ({ id: g.id, name: g.name, members: members[g.id] || [] }));

  const reads = {};
  arr(T.announcement_reads).forEach(r => { (reads[r.announcement_id] ||= []).push(r.user_id); });
  const announcements = arr(T.announcements).map(a => ({
    id: a.id, title: a.title || '', text: a.body || '', audience: a.audience || 'all',
    pinned: !!a.pinned, at: a.created_at, reads: reads[a.id] || [],
  }));

  const claims = {};
  arr(T.challenge_claims).forEach(c => { (claims[c.challenge_id] ||= []).push(c.student_id); });
  const challenges = arr(T.challenges).map(c => ({
    id: c.id, title: c.title || '', desc: c.description || '', type: c.type, target: c.target,
    gems: c.gems, start: day(c.starts_on), end: day(c.ends_on), audience: c.audience || 'all', claimed: claims[c.id] || [],
  }));

  const signoffs = {};
  arr(T.signoffs).forEach(s => { signoffs[s.student_id + '@' + day(s.week)] = true; });

  const progress = {};
  arr(T.progress).forEach(p => { (progress[p.student_id] ||= {})[p.item_id] = { s: p.status, d: day(p.marked_on) }; });
  const medalAwards = {};
  arr(T.medal_awards).forEach(a => { (medalAwards[a.student_id] ||= []).push({ id: a.id, mid: a.medal_id, date: day(a.awarded_on) }); });

  const settingsRow = arr(T.settings)[0] || {};
  const rates = settingsRow.rates || { 30: 100, 45: 140, 60: 160 };
  const settings = {
    studio: settingsRow.studio || 'Cynthia’s Suzuki Studio',
    joinCode: settingsRow.join_code || '',
    ppm: settingsRow.ppm ?? 10,
    minPerGem: settingsRow.min_per_gem ?? 5,
    defaultGoal: settingsRow.default_goal ?? 120,
    defaultRate: settingsRow.default_rate ?? 120,
    leaderboard: settingsRow.leaderboard !== false,
    signoff: settingsRow.signoff !== false,
    recordings: settingsRow.recordings !== false,
    rates: { 30: Number(rates[30] ?? rates['30'] ?? 0), 45: Number(rates[45] ?? rates['45'] ?? 0), 60: Number(rates[60] ?? rates['60'] ?? 0) },
  };
  const sch = arr(T.schedule)[0] || {};
  const schedule = {
    open: !!(sch.signups_open ?? sch.open),
    term: sch.term || '',
    slots: arr(T.slots).map(sl => ({
      id: sl.id, day: sl.day, start: sl.start || sl.start_time, len: sl.len,
      sid: sl.student_id || null,
      booked: !!(sl.taken && !sl.student_id),
    })),
  };

  return {
    users,
    assignments: arr(T.assignments).map(a => ({
      id: a.id, sid: a.student_id, cat: a.cat, title: a.title, goal: a.goal || '', notes: a.notes || '',
      html: a.html || '', done: arr(a.done), lessonId: a.lesson_id || null, video: !!a.video, files: filesIn(a.files),
    })),
    sessions: arr(T.sessions).map(s => ({
      id: s.id, sid: s.student_id, date: day(s.occurred_on), min: s.minutes, item: s.item_id || null,
      itemTitle: s.item_title || undefined, by: s.logged_by || undefined,
    })),
    lessons: arr(T.lessons).map(l => ({ id: l.id, sid: l.student_id, date: day(l.occurred_on), notes: l.notes || '', items: arr(l.items) })),
    posts, threads, groups, announcements,
    library: arr(T.library).map(l => ({
      id: l.id, book: l.book, cat: l.cat, title: l.title, goal: l.goal || '', notes: l.notes || '',
      html: l.html || '', video: !!l.video, files: filesIn(l.files),
    })),
    challenges,
    rewards: arr(T.rewards).map(r => ({ id: r.id, name: r.name, cost: r.cost, desc: r.description || '', img: r.img || '' })),
    redemptions: arr(T.redemptions).map(r => ({ id: r.id, sid: r.student_id, reward: r.reward_id, date: day(r.occurred_on), status: r.status })),
    signoffs,
    events: arr(T.events).map(e => ({
      id: e.id, date: day(e.occurred_on), time: e.time_of_day || '', title: e.title, type: e.type,
      audience: e.audience || 'all', fee: Number(e.fee) || 0, note: e.note || '', applied: !!e.applied,
    })),
    schedule, settings,
    invoices: arr(T.invoices).map(i => ({ id: i.id, pid: i.parent_id, month: i.month, lines: arr(i.lines) })),
    payments: arr(T.payments).map(p => ({ id: p.id, pid: p.parent_id, date: day(p.occurred_on), amount: Number(p.amount), method: p.method, note: p.note || '' })),
    gemLog: arr(T.gem_log).map(g => ({ id: g.id, sid: g.student_id, amount: g.amount, reason: g.reason || '', date: day(g.occurred_on), by: g.author_id })),
    charts: arr(T.charts).map(c => ({ id: c.id, name: c.name, book: c.book, src: c.src || '', sections: c.sections || [] })),
    progress, medals: arr(T.medals).map(m => ({ id: m.id, name: m.name, desc: m.description || '', ch: m.ch || '', color: m.color, rule: m.rule, n: m.n })),
    medalAwards, expenses: arr(T.expenses).map(e => ({ id: e.id, date: day(e.occurred_on), desc: e.description, cat: e.cat, amount: Number(e.amount) })),
    recurring: arr(T.recurring).map(r => ({ id: r.id, desc: r.description, cat: r.cat, amount: Number(r.amount), freq: r.freq, start: day(r.starts_on), end: r.ends_on ? day(r.ends_on) : null })),
    board: null,
  };
}

function sortVal(v){
  if (Array.isArray(v)) return v.map(sortVal);
  if (v && typeof v === 'object') {
    const o = {};
    for (const k of Object.keys(v).sort()) o[k] = sortVal(v[k]);
    return o;
  }
  return v;
}
export function stable(v){ return JSON.stringify(sortVal(v)); }

function keyOf(table, row){
  if (table === 'group_members') return row.group_id + '|' + row.student_id;
  if (table === 'post_likes') return row.post_id + '|' + row.user_id;
  if (table === 'announcement_reads') return row.announcement_id + '|' + row.user_id;
  if (table === 'challenge_claims') return row.challenge_id + '|' + row.student_id;
  if (table === 'signoffs') return row.student_id + '|' + row.week;
  if (table === 'progress') return row.student_id + '|' + row.item_id;
  if (table === 'settings' || table === 'schedule') return String(row.id);
  return row.id;
}

export function diffSnapshots(prev, next){
  const out = {};
  const tables = new Set([...Object.keys(prev || {}), ...Object.keys(next || {})]);
  for (const table of tables) {
    const a = new Map(arr(prev?.[table]).map(r => [keyOf(table, r), r]));
    const b = new Map(arr(next?.[table]).map(r => [keyOf(table, r), r]));
    const upserts = [];
    const deletes = [];
    for (const [k, row] of b) if (!a.has(k) || stable(a.get(k)) !== stable(row)) upserts.push(row);
    for (const [k, row] of a) if (!b.has(k)) deletes.push(row);
    if (upserts.length || deletes.length) out[table] = { upserts, deletes };
  }
  return out;
}

/** JSON backup. Drops playback links; keeps storage paths so files can be matched later. */
export function backupPayload(S){
  const copy = JSON.parse(JSON.stringify(S));
  delete copy.board;
  for (const p of copy.posts || []) { delete p.blob; delete p.kind; }
  for (const list of [copy.assignments, copy.library]) for (const item of list || []) for (const f of item.files || []) delete f.url;
  return { exportedAt: new Date().toISOString(), studio: copy.settings?.studio || '', data: copy };
}
