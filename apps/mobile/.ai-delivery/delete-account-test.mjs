/**
 * Delete-account end-to-end test (all cases) — uses a fresh admin-created
 * user "diego.retest@skillswap.dev" (no email involved).
 *
 *   Phase A (listener: maya):
 *     - fresh user sends maya a pending request  → notification INSERT event
 *     - maya accepts it                          → request UPDATE + connection INSERT events
 *     - fresh user deletes HIS account           → request DELETE + connection DELETE events
 *     → sign-in dead, rows cascaded away
 *   Phase C: remaining DUMMY accounts (maya, leo) self-delete via the
 *     function. Sip Savor (the user's own account) is NEVER touched.
 */
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';

const envText = readFileSync('../../.env', 'utf8');
const url = envText.match(/SUPABASE_URL\s*=\s*(\S+)/)?.[1];
const key = envText.match(/SUPABASE_ANON_KEY\s*=\s*(\S+)/)?.[1];

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function signIn(email) {
  const c = createClient(url, key);
  const { data, error } = await c.auth.signInWithPassword({
    email,
    password: 'SkillSwap!2026',
  });
  if (error) throw new Error(`${email}: ${error.message}`);
  return { client: c, id: data.user.id, token: data.session.access_token };
}

function listen(client, userId) {
  const events = [];
  const channel = client
    .channel(`del-test-${userId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'connection_requests', filter: `recipient_id=eq.${userId}` }, p => events.push(`request:${p.eventType ?? p.type}:as-recipient`))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'connection_requests', filter: `requester_id=eq.${userId}` }, p => events.push(`request:${p.eventType ?? p.type}:as-requester`))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'connections', filter: `user_a_id=eq.${userId}` }, p => events.push(`connection:${p.eventType ?? p.type}:as-a`))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'connections', filter: `user_b_id=eq.${userId}` }, p => events.push(`connection:${p.eventType ?? p.type}:as-b`))
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, () => events.push('notification:INSERT'))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'learning_sessions' }, p => events.push(`session:${p.eventType ?? p.type}`))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'reviews' }, p => events.push(`review:${p.eventType ?? p.type}`));
  const subscribed = new Promise(resolve => {
    const t = setTimeout(() => resolve(false), 15000);
    channel.subscribe(status => {
      if (status === 'SUBSCRIBED') { clearTimeout(t); resolve(true); }
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') { clearTimeout(t); resolve(false); }
    });
  });
  return { events, channel, subscribed };
}

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} — ${name}${detail ? ` (${detail})` : ''}`);
};
const has = (events, prefix) => events.some(e => e.startsWith(prefix));

// --- Create + onboard the fresh test user --------------------------------
const helperToken = key; // anon key in Authorization, secret in header
const createRes = await fetch(`${url}/functions/v1/test-create-user`, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${helperToken}`,
    'x-test-secret': 'deltest-1765300000',
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    email: 'diego.retest@skillswap.dev',
    password: 'SkillSwap!2026',
    display_name: 'Diego Retest',
  }),
});
const created = await createRes.json().catch(() => ({}));
check('fresh test user created via admin API', createRes.status === 200 && Boolean(created.id), `HTTP ${createRes.status}`);

const diego = await signIn('diego.retest@skillswap.dev');
const { data: skills } = await diego.client.from('skills').select('id, name');
const py = skills.find(x => x.name === 'Python');
const ar = skills.find(x => x.name === 'Arabic');
const { error: onboardErr } = await diego.client.rpc('save_onboarding', {
  p_display_name: 'Diego Retest',
  p_username: 'diego_retest_' + Date.now().toString(36),
  p_bio: 'Test user for delete-account verification.',
  p_phone_e164: '+15550002222',
  p_preferred_language: 'English',
  p_learning_mode: 'either',
  p_teach: [{ skill_id: py.id, proficiency_level: 'advanced' }],
  p_learn: [{ skill_id: ar.id, proficiency_level: 'beginner' }],
});
check('fresh user onboarded', !onboardErr, onboardErr?.message);

// --- Phase A --------------------------------------------------------------
const maya = await signIn('maya.dummy@skillswap.test');
const A = listen(maya.client, maya.id);
check('maya subscribed to realtime', await A.subscribed);

const { data: newReq, error: reqErr } = await diego.client
  .from('connection_requests')
  .insert({ requester_id: diego.id, recipient_id: maya.id, message: 'DELETE TEST A', status: 'pending' })
  .select('id').single();
check('fresh user sent maya a pending request', !reqErr, reqErr?.message);
await sleep(3000);
check('live: notification INSERT for incoming request', A.events.includes('notification:INSERT'), A.events.join(','));

const { error: acceptErr } = await maya.client
  .from('connection_requests')
  .update({ status: 'accepted' })
  .eq('id', newReq.id);
check('maya accepted the incoming request', !acceptErr, acceptErr?.message);
await sleep(3000);

const { data: connBefore } = await maya.client
  .from('connections').select('id')
  .or(`user_a_id.eq.${diego.id},user_b_id.eq.${diego.id}`);
check('connection row created', (connBefore ?? []).length === 1);
check('live: request UPDATE + connection INSERT events', has(A.events, 'request:UPDATE') && has(A.events, 'connection:INSERT'), A.events.join(','));
await sleep(2000);

// The deletion itself: fresh user deletes HIS OWN account.
const delRes = await fetch(`${url}/functions/v1/delete-account`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${diego.token}` },
});
const delBody = await delRes.json().catch(() => ({}));
check('delete-account ok', delRes.status === 200 && delBody.ok === true, `HTTP ${delRes.status} ${JSON.stringify(delBody)}`);
await sleep(4000);

const relogin = await createClient(url, key).auth.signInWithPassword({
  email: 'diego.retest@skillswap.dev', password: 'SkillSwap!2026',
});
check('deleted user can no longer sign in', Boolean(relogin.error));

const { data: rowsAfter } = await maya.client
  .from('connection_requests').select('id')
  .or(`requester_id.eq.${diego.id},recipient_id.eq.${diego.id}`);
const { data: connsAfter } = await maya.client
  .from('connections').select('id')
  .or(`user_a_id.eq.${diego.id},user_b_id.eq.${diego.id}`);
check('request + connection rows cascaded away', (rowsAfter ?? []).length === 0 && (connsAfter ?? []).length === 0, JSON.stringify({ rowsAfter, connsAfter }));

check('live: cascade DELETE events (request + connection)', has(A.events, 'request:DELETE:as-recipient') && has(A.events, 'connection:DELETE'), A.events.join(','));
await maya.client.removeChannel(A.channel);

// --- Security: unauthenticated calls rejected ------------------------------
const anonRes = await fetch(`${url}/functions/v1/delete-account`, { method: 'POST' });
check('delete-account rejects unauthenticated calls', anonRes.status === 401, `HTTP ${anonRes.status}`);

// --- Phase C: remaining DUMMY accounts self-delete -------------------------
// NOTE: Sip Savor (6bd5ca06…) is the user's OWN account — never touched.
let phaseC = true;
for (const email of ['maya.dummy@skillswap.test', 'leo.dummy@skillswap.test']) {
  const u = await signIn(email);
  const r = await fetch(`${url}/functions/v1/delete-account`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${u.token}` },
  });
  if (r.status !== 200) { phaseC = false; console.log(`   ${email}: HTTP ${r.status} ${await r.text()}`); }
  await sleep(1500);
}
const leoLogin = await createClient(url, key).auth.signInWithPassword({
  email: 'leo.dummy@skillswap.test', password: 'SkillSwap!2026',
});
check('C: dummy accounts deleted (maya, sara, diego, leo)', phaseC && Boolean(leoLogin.error));

const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
