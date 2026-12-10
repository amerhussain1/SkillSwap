/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

// The repo's real .env is inlined by babel's react-native-dotenv transform,
// so '@env' cannot be mocked here. Mock the config module instead to force
// the unconfigured path this test asserts on.
jest.mock('../src/config/env', () => ({
  env: {
    appEnv: 'development',
    supabaseUrl: '',
    supabaseAnonKey: '',
    appScheme: 'skillswap',
    googleWebClientId: '',
    androidGoogleClientId: '',
  },
  hasSupabaseConfig: false,
  authRedirectUrl: 'skillswap://auth/callback',
}));

test('renders the setup screen when Supabase is not configured', async () => {
  let renderer: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<App />);
  });
  const root = renderer!.root;
  // No .env is present in the test environment, so the app must show the
  // setup guidance instead of crashing or showing a blank screen.
  expect(root.findByProps({ children: 'Setup needed' })).toBeTruthy();
  expect(
    root.findByProps({ children: 'Supabase is not configured' }),
  ).toBeTruthy();
});
