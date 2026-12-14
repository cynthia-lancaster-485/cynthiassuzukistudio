// Loads the original sample families into Supabase. For testing only.
// Usage: npm run seed -- --sample
// Requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the environment.
import { createClient } from '@supabase/supabase-js';
import { seed, prepareDemo } from '../src/seed.js';
import { snapshot } from '../src/snapshot.js';

const SAMPLE = [
  { id: 't1', email: 'teacher@example.com' },
  { id: 'p1', email: 'hannah@example.com' },
  { id: 'p2', email: 'marco@example.com' },
  { id: 'p3', email: 'jess@example.com' },
  { id: 'p4', email: 'priya@example.com' },
  { id: 'p5', email: 'carmen@example.com' },
];
const PASSWORD = 'ViolinStudio-demo';

if (!process.argv.includes('--sample')) {
  console.log('This loads sample families (Hannah, Marco, and the others) into the database.');
  console.log('Do not run it on the real studio once Cynthia’s families are in there.');
  console.log('Usage: npm run seed -- --sample');
  process.exit(1);
}

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. The service role key stays on this computer.');
  process.exit(1);
}

const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

async function ensureAuth(email) {
  const created = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
  if (!created.error && created.data.user) return created.data.user.id;
  const listed = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
  if (listed.error) throw created.error || listed.error;
  const found = (listed.data.users || []).find((user) => (user.email || '').toLowerCase() === email);
  if (!found) throw created.error;
  return found.id;
}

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

const S = prepareDemo(seed());
for (const person of SAMPLE) {
  const authId = await ensureAuth(person.email);
  const row = S.users.find((user) => user.id === person.id);
  if (!row) throw new Error('Missing sample user ' + person.id);
  row.authId = authId;
  if (row.role === 'parent' && row.id !== 'p4') row.consentAt = new Date().toISOString();
}
const tables = snapshot(S);
for (const name of ORDER) {
  const rows = tables[name] || [];
  if (!rows.length) continue;
  const { error } = await admin.from(name).upsert(rows, { onConflict: CONFLICT[name] || 'id' });
  if (error) {
    console.error('Failed on', name, error.message);
    process.exit(1);
  }
  console.log(name, rows.length);
}
console.log('Sample families loaded. Password for every sample login: ' + PASSWORD);
console.log('Priya (priya@example.com) still needs to accept the privacy policy on first sign-in.');
