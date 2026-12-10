/**
 * Live realtime test: does a DB change reach a subscribed client instantly?
 * Signs in as Maya, subscribes exactly like the app's useRealtimeSync
 * (connection_requests INSERT filtered by requester_id), then inserts a
 * request from a second session and waits for the event. Cleans up after.
 * Prints no secrets.
 */
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';

const envText = readFileSync('../../.env', 'utf8');
const url = envText.match(/SUPABASE_URL\s*=\s*(\S+)/)?.[1];
const key = envText.match(/SUPABASE_ANON_KEY\s*=\s*(\S+)/)?.[1];
if (!url || !key) {
  console.error('Could not read SUPABASE_URL / SUPABASE_ANON_KEY from ../../.env');
  process.exit(1);
}

const maya = createClient(url, key);
const { data: auth, error } = await maya.auth.signInWithPassword({
  email: 'maya.dummy@skillswap.test',
  password: 'SkillSwap!2026',
});
if (error) {
  console.error('Sign-in failed:', error.message);
  process.exit(1);
}
console.log('1. signed in as maya, id =', auth.user.id);

// Pick onboarded users to try (RLS blocks pairs already connected/requested).
const { data: others } = await maya
  .from('public_profiles')
  .select('id, display_name')
  .neq('id', auth.user.id);
if (!others?.length) {
  console.error('No other onboarded user found to test with.');
  process.exit(1);
}
const { data: existing } = await maya
  .from('connection_requests')
  .select('requester_id, recipient_id');
const busy = new Set(
  (existing ?? []).flatMap(r => [r.requester_id, r.recipient_id]),
);
const candidates = others.filter(o => !busy.has(o.id));

// Subscribe exactly like the app does.
const events = [];
const channel = maya
  .channel(`live-test-${auth.user.id}`)
  .on(
    'postgres_changes',
    {
      event: '*',
      schema: 'public',
      table: 'connection_requests',
      filter: `requester_id=eq.${auth.user.id}`,
    },
    payload => events.push({ op: payload.eventType ?? payload.type, id: payload.new?.id }),
  );

const subOk = await new Promise(resolve => {
  const t = setTimeout(() => resolve(false), 15000);
  channel.subscribe(status => {
    if (status === 'SUBSCRIBED') {
      clearTimeout(t);
      resolve(true);
    }
  });
});
if (!subOk) {
  console.error('FAILED: realtime subscription never became SUBSCRIBED');
  process.exit(1);
}
console.log('4. subscribed — now inserting a connection request…');

const t0 = Date.now();
let inserted = null;
let insertError = null;
for (const other of candidates) {
  console.log(`   trying recipient: ${other.display_name}`);
  const attempt = await maya
    .from('connection_requests')
    .insert({
      requester_id: auth.user.id,
      recipient_id: other.id,
      message: 'REALTIME LIVE TEST — safe to delete',
      status: 'pending',
    })
    .select('id')
    .single();
  if (!attempt.error) {
    inserted = attempt.data;
    break;
  }
  console.log(`   skipped: ${attempt.error.message.slice(0, 90)}`);
  insertError = attempt.error;
}
if (!inserted) {
  console.error('Insert failed:', insertError?.message);
  process.exit(1);
}

// Wait for the realtime event.
const gotEvent = await new Promise(resolve => {
  const t = setTimeout(() => resolve(false), 10000);
  const check = () => {
    if (events.some(e => e.id === inserted.id)) {
      clearTimeout(t);
      resolve(true);
    } else {
      setTimeout(check, 200);
    }
  };
  check();
});

console.log(
  gotEvent
    ? `5. SUCCESS: realtime event arrived in ${Date.now() - t0}ms (${events.length} event(s))`
    : '5. FAILED: no realtime event within 10s',
);

// Cleanup: remove the test request.
const { error: delErr } = await maya
  .from('connection_requests')
  .delete()
  .eq('id', inserted.id);
console.log(
  delErr ? `cleanup failed: ${delErr.message}` : '6. cleaned up test row',
);
await maya.removeChannel(channel);
process.exit(gotEvent ? 0 : 1);
