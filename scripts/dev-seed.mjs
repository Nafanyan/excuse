// Local development only: creates a test admin with instruments on the local Supabase stack.
// Usage: npx supabase start && node scripts/dev-seed.mjs
import { execSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';

export const DEV_ADMIN = { email: 'admin@excuse.test', password: 'excuse-dev-password' };

const raw = execSync('npx supabase status -o json', { encoding: 'utf8' });
const status = JSON.parse(raw.slice(raw.indexOf('{')));
const admin = createClient(status.API_URL, status.SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const { data: list } = await admin.auth.admin.listUsers();
let user = list.users.find((u) => u.email === DEV_ADMIN.email);
if (!user) {
  await admin.from('allowed_emails').upsert({ email: DEV_ADMIN.email });
  const { data, error } = await admin.auth.admin.createUser({ ...DEV_ADMIN, email_confirm: true, user_metadata: { display_name: 'Админ' } });
  if (error) throw error;
  user = data.user;
}
await admin.from('profiles').update({ role: 'admin', display_name: 'Админ', active: true }).eq('id', user.id);
const { data: existing } = await admin.from('instruments').select('id').eq('member_id', user.id);
if (!existing?.length) {
  await admin.from('instruments').insert([
    { member_id: user.id, kind: 'guitar', label: 'Гитара', string_count: 6, low_tuning: [60, 55, 51, 46, 41, 36], high_tuning: [64, 59, 55, 50, 45, 40] },
    { member_id: user.id, kind: 'bass', label: 'Бас', string_count: 4, low_tuning: [41, 36, 31, 26], high_tuning: [43, 38, 33, 28] },
  ]);
}
console.log(`VITE_SUPABASE_URL=${status.API_URL}\nVITE_SUPABASE_ANON_KEY=${status.ANON_KEY}`);
console.error(`Dev admin ready: ${DEV_ADMIN.email} (password in scripts/dev-seed.mjs)`);
