import { getSupabase } from './supabase.js';
import { snapshot, hydrate, diffSnapshots, blankState, RECORDING_MAX, ATTACHMENT_MAX } from './snapshot.js';

let baseline = null;
let authRole = null;
let myId = null;
let inflight = 0;
let queue = Promise.resolve();

const ORDER = [
  'users','groups','group_members','charts','medals','rewards','challenges','announcements','library',
  'lessons','assignments','sessions','posts','post_comments','post_likes','messages','announcement_reads',
  'challenge_claims','redemptions','signoffs','events','settings','schedule','slots','invoices','payments',
  'expenses','recurring','gem_log','progress','medal_awards',
];
const CONFLICT = {
  group_members: 'group_id,student_id',
  post_likes: 'post_id,user_id',
  announcement_reads: 'announcement_id,user_id',
  challenge_claims: 'challenge_id,student_id',
  signoffs: 'student_id,week',
  progress: 'student_id,item_id',
};
const PARENT_UPSERT = new Set(['users','assignments','sessions','posts','post_comments','post_likes','messages','announcement_reads','challenge_claims','redemptions','signoffs','gem_log']);
const PARENT_DELETE = new Set(['post_likes','signoffs']);

function fail(error, what){
  const err = new Error(error?.message || String(error));
  err.detail = what;
  throw err;
}

async function fetchAll(table){
  const sb = getSupabase();
  const page = 1000;
  const all = [];
  for (let from = 0; ; from += page) {
    const { data, error } = await sb.from(table).select('*').range(from, from + page - 1);
    if (error) fail(error, table);
    all.push(...(data || []));
    if (!data || data.length < page) break;
  }
  return all;
}

function localDay(offset){
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

async function loadBoard(){
  const sb = getSupabase();
  const today = localDay(0);
  const board = {};
  for (const [key, from] of [['7', localDay(-6)], ['30', localDay(-29)], ['0', null]]) {
    const { data, error } = await sb.rpc('leaderboard', { from_date: from, today });
    if (error) fail(error, 'leaderboard');
    board[key] = (data || []).map(r => ({ id: r.student_id, name: r.name, book: r.book, pts: r.points, streak: r.streak }));
  }
  return board;
}

async function signPaths(bucket, paths){
  const sb = getSupabase();
  const map = new Map();
  for (let i = 0; i < paths.length; i += 100) {
    const chunk = paths.slice(i, i + 100);
    const { data, error } = await sb.storage.from(bucket).createSignedUrls(chunk, 60 * 60);
    if (error) fail(error, bucket);
    for (const row of data || []) if (row.signedUrl && !row.error) map.set(row.path, row.signedUrl);
  }
  return map;
}

async function attachSigned(S){
  const rec = [...new Set((S.posts || []).map(p => p.storagePath).filter(Boolean))];
  if (rec.length) {
    const map = await signPaths('recordings', rec);
    for (const p of S.posts) if (p.storagePath && map.get(p.storagePath)) {
      p.blob = map.get(p.storagePath);
      p.kind = (p.mime || '').startsWith('audio') ? 'audio' : 'video';
    }
  }
  const files = [];
  for (const item of [...(S.assignments || []), ...(S.library || [])]) for (const f of item.files || []) if (f.path) files.push(f);
  const paths = [...new Set(files.map(f => f.path))];
  if (paths.length) {
    const map = await signPaths('attachments', paths);
    for (const f of files) if (map.get(f.path)) f.url = map.get(f.path);
  }
}

const LOAD_TABLES = [
  'users','groups','group_members','assignments','sessions','lessons','posts','post_comments','post_likes',
  'messages','announcements','announcement_reads','library','challenges','challenge_claims','rewards','redemptions',
  'signoffs','events','schedule','invoices','payments','expenses','recurring','gem_log','charts','progress','medals','medal_awards',
];

export async function loadStudio(){
  const sb = getSupabase();
  const { data: profile, error } = await sb.rpc('claim_profile');
  if (error) fail(error, 'claim_profile');
  if (!profile || !profile.id) return { profile: null, S: null };
  authRole = profile.role;
  myId = profile.id;
  const pairs = await Promise.all(LOAD_TABLES.map(async t => [t, await fetchAll(t)]));
  const bag = Object.fromEntries(pairs);
  bag.slots = await fetchAll('slots_visible');
  if (profile.role === 'teacher') bag.settings = await fetchAll('settings');
  else {
    const { data, error: cfgErr } = await sb.rpc('studio_config');
    if (cfgErr) fail(cfgErr, 'studio_config');
    bag.settings = [data || {}];
  }
  const S = hydrate(bag);
  await attachSigned(S);
  if (profile.role !== 'teacher') S.board = await loadBoard();
  baseline = snapshot(S);
  return {
    profile: { id: profile.id, role: profile.role, consentAt: profile.consent_at, email: profile.email, name: profile.name },
    S,
  };
}

function safeName(name){
  const base = String(name || 'file').split(/[/\\]/).pop();
  return base.replace(/[^\w.\-]+/g, '_').slice(0, 80) || 'file';
}

async function uploadBlob(bucket, path, blobUrl, mime, max, label){
  const sb = getSupabase();
  const blob = await (await fetch(blobUrl)).blob();
  if (blob.size > max) throw new Error(`${label} is over ${Math.round(max / 1024 / 1024)} MB`);
  const { error } = await sb.storage.from(bucket).upload(path, blob, { contentType: mime || blob.type || 'application/octet-stream', upsert: true });
  if (error) fail(error, bucket);
}

export async function flushMedia(S){
  for (const p of S.posts || []) {
    if (!p.blob || !String(p.blob).startsWith('blob:')) continue;
    const path = `${p.sid}/${p.id}/${safeName(p.fileName || 'recording')}`;
    await uploadBlob('recordings', path, p.blob, p.mime, RECORDING_MAX, 'Recording');
    p.storagePath = path;
  }
  const putFiles = async (kind, id, files) => {
    for (const f of files || []) {
      if (f.path || !f.url || !String(f.url).startsWith('blob:')) continue;
      const path = `${kind}/${id}/${safeName(f.name)}`;
      await uploadBlob('attachments', path, f.url, f.type, ATTACHMENT_MAX, 'Attachment');
      f.path = path;
    }
  };
  for (const a of S.assignments || []) await putFiles('assignments', a.id, a.files);
  for (const item of S.library || []) await putFiles('library', item.id, item.files);
}

async function deleteRows(table, rows){
  const sb = getSupabase();
  const eqDelete = async (cols) => {
    for (const row of rows) {
      let q = sb.from(table).delete();
      for (const [k, v] of Object.entries(cols(row))) q = q.eq(k, v);
      const { error } = await q;
      if (error) fail(error, 'delete ' + table);
    }
  };
  if (table === 'group_members') return eqDelete(r => ({ group_id: r.group_id, student_id: r.student_id }));
  if (table === 'post_likes') return eqDelete(r => ({ post_id: r.post_id, user_id: r.user_id }));
  if (table === 'announcement_reads') return eqDelete(r => ({ announcement_id: r.announcement_id, user_id: r.user_id }));
  if (table === 'challenge_claims') return eqDelete(r => ({ challenge_id: r.challenge_id, student_id: r.student_id }));
  if (table === 'signoffs') return eqDelete(r => ({ student_id: r.student_id, week: r.week }));
  if (table === 'progress') return eqDelete(r => ({ student_id: r.student_id, item_id: r.item_id }));
  const ids = rows.map(r => r.id).filter(Boolean);
  for (let i = 0; i < ids.length; i += 200) {
    const { error } = await sb.from(table).delete().in('id', ids.slice(i, i + 200));
    if (error) fail(error, 'delete ' + table);
  }
}

async function upsertRows(table, rows){
  const sb = getSupabase();
  const onConflict = CONFLICT[table] || 'id';
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await sb.from(table).upsert(rows.slice(i, i + 200), { onConflict });
    if (error) fail(error, 'save ' + table);
  }
}

async function syncParentSlots(prevRows, nextRows){
  const sb = getSupabase();
  const prev = new Map((prevRows || []).map(r => [r.id, r.student_id || null]));
  const next = new Map((nextRows || []).map(r => [r.id, r.student_id || null]));
  const ids = new Set([...prev.keys(), ...next.keys()]);
  for (const id of ids) {
    const before = prev.get(id) || null;
    const after = next.get(id) || null;
    if (before === after) continue;
    if (after) {
      const { error } = await sb.rpc('book_slot', { p_slot: id, p_student: after });
      if (error) fail(error, 'book_slot');
    } else if (before) {
      const { error } = await sb.rpc('release_slot', { p_slot: id });
      if (error) fail(error, 'release_slot');
    }
  }
}

async function applyDiff(diff, next){
  if (authRole !== 'teacher') {
    if (diff.slots) await syncParentSlots(baseline?.slots, next.slots);
    for (const table of Object.keys(diff)) {
      if (table === 'slots') { delete diff[table]; continue; }
      if (!PARENT_UPSERT.has(table)) { delete diff[table]; continue; }
      if (table === 'users') {
        diff.users.upserts = diff.users.upserts.filter(u => u.id === myId || u.parent_id === myId);
        diff.users.deletes = [];
      }
      if (!PARENT_DELETE.has(table)) diff[table].deletes = [];
      if (!diff[table].upserts.length && !diff[table].deletes.length) delete diff[table];
    }
  }
  for (const table of [...ORDER].reverse()) {
    if (diff[table]?.deletes?.length) await deleteRows(table, diff[table].deletes);
  }
  for (const table of ORDER) {
    if (diff[table]?.upserts?.length) await upsertRows(table, diff[table].upserts);
  }
}

async function persistNow(S){
  if (!baseline) throw new Error('Studio data is not loaded yet');
  inflight++;
  try {
    await flushMedia(S);
    const next = snapshot(S);
    const diff = diffSnapshots(baseline, next);
    if (Object.keys(diff).length) await applyDiff(diff, next);
    baseline = next;
  } finally {
    inflight--;
  }
}

export function persistStudio(S){
  const run = queue.then(() => persistNow(S));
  queue = run.then(() => {}, () => {});
  return run;
}

export function studioBusy(){ return inflight > 0; }

export async function sendInvite(parentId, email){
  const sb = getSupabase();
  const { data, error } = await sb.functions.invoke('invite-parent', {
    body: { parentId, email, redirectTo: location.origin + '/' },
  });
  if (error) {
    let message = error.message;
    try {
      const body = await error.context?.json?.();
      if (body?.error) message = body.error;
    } catch (e) { /* response was not JSON */ }
    return { ok: false, message };
  }
  if (data?.error) return { ok: false, message: data.error };
  return { ok: true };
}

export async function removeFamily(parentId, S){
  await persistStudio(S);
  const sb = getSupabase();
  const kids = new Set((S.users || []).filter(u => u.parent === parentId).map(u => u.id));
  const recordings = (S.posts || []).filter(p => kids.has(p.sid) && p.storagePath).map(p => p.storagePath);
  const attachments = [];
  for (const a of S.assignments || []) if (kids.has(a.sid)) for (const f of a.files || []) if (f.path) attachments.push(f.path);
  if (recordings.length) {
    const { error } = await sb.storage.from('recordings').remove(recordings);
    if (error) fail(error, 'recordings');
  }
  if (attachments.length) {
    const { error } = await sb.storage.from('attachments').remove(attachments);
    if (error) fail(error, 'attachments');
  }
  const { error } = await sb.rpc('delete_family', { p_parent: parentId });
  if (error) fail(error, 'delete_family');
}

export { blankState };
