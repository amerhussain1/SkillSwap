import React, { useState } from 'react';
import { View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { env } from '../../config/env';
import { getSupabase } from '../../lib/supabase';
import { toUserMessage } from '../../lib/errors';
import {
  GoogleSignInNativeMissingError,
  googleErrorToMessage,
  signInWithGoogle,
  signInWithGoogleViaBrowser,
} from '../../lib/googleSignIn';
import type { AuthStackParamList } from '../../navigation/types';
import { Screen } from '../../components/Screen';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { Notice } from '../../components/Notice';
import { useTheme } from '../../theme/ThemeProvider';

type Props = NativeStackScreenProps<AuthStackParamList, 'Welcome'>;

export function WelcomeScreen({ navigation }: Props) {
  const { colors, spacing } = useTheme();
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const googleConfigured = Boolean(env.googleWebClientId);

  const handleGoogle = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      const idToken = await signInWithGoogle();
      const { error: authError } = await getSupabase().auth.signInWithIdToken({
        provider: 'google',
        token: idToken,
      });
      if (authError) throw authError;
      // AuthContext picks up the new session and routes to onboarding/main.
    } catch (err) {
      // The installed APK was built before the native Google module was
      // linked: fall back to Google in the browser instead of crashing.
      // AuthContext handles the deep-link return from Supabase.
      if (err instanceof GoogleSignInNativeMissingError) {
        try {
          await signInWithGoogleViaBrowser();
          return;
        } catch (fallbackErr) {
          setError(
            'The native Google sign-in module is not in this app build yet. Rebuild with npx react-native run-android after npm install. Browser sign-in also failed: ' +
              (googleErrorToMessage(fallbackErr) ??
                toUserMessage(fallbackErr)),
          );
          return;
        }
      }
      setError(googleErrorToMessage(err) ?? toUserMessage(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: 'center', gap: spacing.xl }}>
        <View style={{ alignItems: 'center', gap: spacing.md }}>
          <Icon name="logo" size={72} color={colors.primary} />
          <AppText variant="display" center>
            SkillSwap
          </AppText>
          <AppText variant="bodyLarge" tone="secondary" center>
            Teach what you know. Learn what you love.
          </AppText>
          <AppText
            variant="small"
            tone="muted"
            center
            style={{ maxWidth: 300 }}
          >
            Find a partner who teaches the skill you want to learn — and wants
            to learn a skill you teach. You connect on WhatsApp after you both
            agree.
          </AppText>
        </View>

        <View style={{ gap: spacing.md }}>
          <Button
            title="Continue with Google"
            onPress={handleGoogle}
            loading={googleLoading}
            disabled={!googleConfigured}
            fullWidth
            size="lg"
          />
          {!googleConfigured ? (
            <Notice
              variant="warning"
              message="Google sign-in is not configured yet (GOOGLE_WEB_CLIENT_ID is missing). Use email sign-in, or finish the Google setup in GOOGLE_SIGNIN_SETUP.md."
            />
          ) : null}
          {error ? <Notice variant="error" message={error} /> : null}
          <Button
            title="Sign in with email"
            variant="outline"
            onPress={() => navigation.navigate('SignIn')}
            fullWidth
            size="lg"
          />
          <Button
            title="Create an account"
            variant="ghost"
            onPress={() => navigation.navigate('SignUp')}
            fullWidth
          />
        </View>

        <AppText variant="caption" tone="muted" center>
          Your phone number is never shown publicly. It is shared only after a
          connection is accepted.
        </AppText>
      </View>
    </Screen>
  );
}
