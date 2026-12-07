import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@skillswap/shared';
import { env, hasSupabaseConfig } from '../config/env';

export class MissingConfigError extends Error {
  constructor() {
    super(
      'Supabase is not configured. Add SUPABASE_URL and SUPABASE_ANON_KEY to the root .env then restart Metro.',
    );
    this.name = 'MissingConfigError';
  }
}

let client: SupabaseClient<Database> | null = null;

export function getSupabase(): SupabaseClient<Database> {
  if (!hasSupabaseConfig) throw new MissingConfigError();
  if (!client) {
    client = createClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
        flowType: 'pkce',
      },
      db: { schema: 'public' },
      global: {
        headers: { 'x-client-info': 'skillswap-mobile/1.0.0' },
      },
    });
  }
  return client;
}

export function isSupabaseConfigured(): boolean {
  return hasSupabaseConfig;
}
