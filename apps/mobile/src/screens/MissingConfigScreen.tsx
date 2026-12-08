import React from 'react';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Notice } from '../components/Notice';
import { ScreenHeader } from '../components/ScreenHeader';

/**
 * Shown when SUPABASE_URL / SUPABASE_ANON_KEY are missing from the root
 * .env. The app never crashes on a missing config; it explains the fix.
 */
export function MissingConfigScreen() {
  return (
    <Screen>
      <ScreenHeader title="Setup needed" large />
      <Notice
        variant="warning"
        title="Supabase is not configured"
        message="Add SUPABASE_URL and SUPABASE_ANON_KEY to the .env file in the SkillSwap repo root, then restart Metro (npm start). The values are safe to ship in the client because Row Level Security enforces access — never put a service-role key in the app."
      />
      <AppText variant="small" tone="muted">
        Copy .env.example to .env and fill in the two values. If you use the
        newer publishable key instead of the legacy anon key, set
        SUPABASE_PUBLISHABLE_KEY.
      </AppText>
    </Screen>
  );
}
