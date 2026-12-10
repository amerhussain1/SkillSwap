/**
 * One-shot test for the recommend-matches Edge Function.
 * Run:  node .ai-delivery/test-function.mjs
 *
 * Signs in as Maya (a dummy user with complementary skills), calls the
 * deployed function, and prints the HTTP status + response body.
 * Prints no secrets; tokens stay in memory.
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
console.log('Project:', url.replace('https://', '').split('.')[0]);

const supabase = createClient(url, key);
const { data, error } = await supabase.auth.signInWithPassword({
  email: 'maya.dummy@skillswap.test',
  password: 'SkillSwap!2026',
});
if (error) {
  console.error('Sign-in failed:', error.message);
  console.error('(If the dummy user is missing, re-run dummy_data.sql first.)');
  process.exit(1);
}
console.log('Signed in as maya.dummy@skillswap.test');

const res = await fetch(`${url}/functions/v1/recommend-matches`, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${data.session.access_token}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ limit: 5 }),
});
console.log('HTTP', res.status);
const text = await res.text();
try {
  const body = JSON.parse(text);
  if (body.matches) {
    console.log(`source=${body.source} matches=${body.matches.length}`);
    for (const m of body.matches) {
      console.log(` - ${m.profile.display_name ?? m.candidate_id}: score=${m.score} matched=[${m.matched_skills.join(', ')}]`);
      console.log(`   reason: ${m.reason}`);
    }
  } else {
    console.log(JSON.stringify(body, null, 2));
  }
} catch {
  console.log(text.slice(0, 500));
}
