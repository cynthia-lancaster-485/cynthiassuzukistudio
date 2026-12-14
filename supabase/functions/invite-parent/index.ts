// Sends the parent invite email. Runs with the service role, which never ships to the browser.
// The caller must be the signed-in teacher.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.86.0';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'POST only' });
  try {
    const url = Deno.env.get('SUPABASE_URL') ?? '';
    const anon = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const authHeader = req.headers.get('Authorization') ?? '';
    const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) return json(401, { error: 'Sign in first' });

    const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: teacher } = await admin.from('users').select('id, role').eq('auth_id', userData.user.id).maybeSingle();
    if (!teacher || teacher.role !== 'teacher') return json(403, { error: 'Only the teacher can send invites' });

    const body = await req.json().catch(() => ({}));
    const parentId = String(body.parentId || '');
    const email = String(body.email || '').trim().toLowerCase();
    const redirectTo = String(body.redirectTo || Deno.env.get('SITE_URL') || '');
    if (!parentId || !email.includes('@')) return json(400, { error: 'Need a parent and an email address' });

    const { data: parent } = await admin.from('users').select('id, role').eq('id', parentId).eq('role', 'parent').maybeSingle();
    if (!parent) return json(404, { error: 'That family was not found' });

    const { error: inviteErr } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo: redirectTo || undefined,
      data: { app_user_id: parentId },
    });
    if (inviteErr) {
      const already = /already|registered|exists/i.test(inviteErr.message);
      if (!already) return json(400, { error: inviteErr.message });
      const { error: resetErr } = await admin.auth.resetPasswordForEmail(email, { redirectTo: redirectTo || undefined });
      if (resetErr) return json(400, { error: inviteErr.message });
    }

    await admin.from('users').update({ email, status: 'Invite sent' }).eq('id', parentId).is('auth_id', null);
    return json(200, { ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invite failed';
    return json(500, { error: message });
  }
});
