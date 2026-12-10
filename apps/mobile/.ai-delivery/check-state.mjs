/**
 * Diagnostic: check the DB state through Maya's session (RLS applies).
 * Run:  node .ai-delivery/check-state.mjs
 * Prints sign-in state and a few row counts. No secrets are printed.
 */
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';

const envText = readFileSync('../../.env', 'utf8');
const url = envText.match(/SUPABASE_URL\s*=\s*(\S+)/)?.[1];
const key = envText.match(/SUPABASE_ANON_KEY\s*=\s*(\S+)/)?.[1];

const supabase = createClient(url, key);
const { data, error } = await supabase.auth.signInWithPassword({
  email: 'maya.dummy@skillswap.test',
  password: 'SkillSwap!2026',
});
if (error) {
  console.log('SIGNIN FAILED:', error.message, '(dummy users not in DB → re-run dummy_data.sql)');
  process.exit(0);
}
console.log('maya id:', data.user.id);

const p = await supabase
  .from('profiles')
  .select('id, username, display_name, onboarded')
  .eq('id', data.user.id)
  .single();
console.log('profile:', p.error ? `ERR ${p.error.message}` : JSON.stringify(p.data));

const s = await supabase
  .from('user_skills')
  .select('skill_type, skill:skills(name)')
  .eq('user_id', data.user.id);
console.log('skills:', s.error ? `ERR ${s.error.message}` : JSON.stringify(s.data?.map(x => `${x.skill_type}:${x.skill?.name}`)));

const req = await supabase.from('connection_requests').select('status, requester_id, recipient_id');
console.log('requests:', req.error ? `ERR ${req.error.message}` : JSON.stringify(req.data?.length) + ' rows');

const view = await supabase.from('public_profiles').select('id, display_name');
console.log('public_profiles visible to maya:', view.error ? `ERR ${view.error.message}` : JSON.stringify(view.data?.map(x => x.display_name)));
