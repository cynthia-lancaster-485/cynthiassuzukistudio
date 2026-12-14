// Deletes recordings older than 30 days, including the private file.
// Schedule this once a day (see SETUP.md). It does not use pg_cron with a key in SQL:
// the storage API is called here, where Supabase already provides the service role.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.86.0';

const cors = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' };

Deno.serve(async (req) => {
  const secret = Deno.env.get('CRON_SECRET') ?? '';
  const header = req.headers.get('x-cron-secret') ?? '';
  const auth = req.headers.get('Authorization') ?? '';
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const allowed = (secret && header === secret) || (service && auth === `Bearer ${service}`);
  if (!allowed) return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401, headers: cors });

  const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', service, { auth: { persistSession: false, autoRefreshToken: false } });
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const { data: oldRows, error } = await admin.from('posts').select('id, storage_path').lt('created_at', cutoff);
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: cors });
  const rows = oldRows ?? [];
  const paths = rows.map((row) => row.storage_path).filter((path): path is string => !!path);
  if (paths.length) {
    const { error: storageErr } = await admin.storage.from('recordings').remove(paths);
    if (storageErr) return new Response(JSON.stringify({ error: storageErr.message }), { status: 500, headers: cors });
  }
  const ids = rows.map((row) => row.id);
  if (ids.length) {
    const { error: delErr } = await admin.from('posts').delete().in('id', ids);
    if (delErr) return new Response(JSON.stringify({ error: delErr.message }), { status: 500, headers: cors });
  }
  return new Response(JSON.stringify({ deleted: ids.length }), { headers: cors });
});
