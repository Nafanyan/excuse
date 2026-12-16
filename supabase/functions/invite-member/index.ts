// Supabase Edge Function (Deno). Admin-only member management:
//   { op: 'invite', email, displayName, redirectTo }  → invite by email
//   { op: 'remove', userId }                          → block sign-in, keep profile and songs
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders, json } from '../_shared/cors.ts';
import { handleInvite, handleRemove } from './logic.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const url = Deno.env.get('SUPABASE_URL')!;
  const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const body = await req.json().catch(() => ({}));
  const callerIsAdmin = async () => (await caller.rpc('is_admin')).data === true;

  try {
    if (body.op === 'remove') {
      const { data: me } = await caller.auth.getUser();
      const res = await handleRemove(body, {
        callerIsAdmin,
        callerId: me.user?.id ?? '',
        disableUser: async (userId) => {
          const { error } = await admin.auth.admin.updateUserById(userId, { ban_duration: '876000h' });
          if (error) throw error;
          await admin.from('profiles').update({ active: false }).eq('id', userId);
        },
      });
      return json(res.status, res.body);
    }
    const res = await handleInvite(body, {
      redirectTo: String(body.redirectTo ?? ''),
      callerIsAdmin,
      invite: async (email, displayName, redirectTo) => {
        const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
          redirectTo,
          data: { display_name: displayName },
        });
        if (error) throw error;
        return { userId: data.user.id };
      },
    });
    return json(res.status, res.body);
  } catch (e) {
    return json(500, { error: e instanceof Error ? e.message : 'Ошибка' });
  }
});
