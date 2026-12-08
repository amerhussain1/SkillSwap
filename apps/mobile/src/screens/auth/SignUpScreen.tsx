import React, { useState } from 'react';
import { View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { signUpSchema } from '@skillswap/shared';
import type { z } from 'zod';
import { getSupabase } from '../../lib/supabase';
import { toUserMessage } from '../../lib/errors';
import type { AuthStackParamList } from '../../navigation/types';
import { Screen } from '../../components/Screen';
import { ScreenHeader } from '../../components/ScreenHeader';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Notice } from '../../components/Notice';
import { TextField } from '../../components/TextField';
import { useTheme } from '../../theme/ThemeProvider';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignUp'>;
type FormValues = z.infer<typeof signUpSchema>;

export function SignUpScreen({ navigation }: Props) {
  const { spacing } = useTheme();
  const [error, setError] = useState<string | null>(null);
  const [emailSent, setEmailSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(signUpSchema) });

  const onSubmit = async (values: FormValues) => {
    setError(null);
    setSubmitting(true);
    try {
      const { data, error: authError } = await getSupabase().auth.signUp({
        email: values.email,
        password: values.password,
        options: {
          data: values.display_name
            ? { display_name: values.display_name }
            : undefined,
        },
      });
      if (authError) throw authError;
      if (!data.session) {
        // Email confirmation is on: no session until the user confirms.
        setEmailSent(true);
      }
      // With a session, AuthContext routes to onboarding automatically.
    } catch (err) {
      setError(toUserMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader
        title="Create your account"
        subtitle="It takes a minute — then tell us what you teach and want to learn."
        onBack={() => navigation.goBack()}
        large
      />
      <View style={{ gap: spacing.md }}>
        {emailSent ? (
          <Notice
            variant="success"
            title="Check your email"
            message="We sent a confirmation link. Open it, then come back and sign in."
          />
        ) : null}
        <Controller
          control={control}
          name="display_name"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Display name"
              placeholder="e.g. Ayesha Khan"
              value={value ?? ''}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.display_name?.message}
              optional
              leftIcon="user"
            />
          )}
        />
        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Email"
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.email?.message}
              leftIcon="mail"
            />
          )}
        />
        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Password"
              placeholder="At least 8 characters"
              secureTextEntry
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.password?.message}
              leftIcon="lock"
            />
          )}
        />
        {error ? <Notice variant="error" message={error} /> : null}
        <Button
          title="Create account"
          onPress={handleSubmit(onSubmit)}
          loading={submitting}
          fullWidth
          size="lg"
        />
        {emailSent ? (
          <Button
            title="Go to sign in"
            variant="outline"
            onPress={() => navigation.navigate('SignIn')}
            fullWidth
          />
        ) : null}
        <AppText variant="small" tone="muted" center>
          Already have an account?{' '}
          <AppText
            variant="small"
            tone="primary"
            weight="semibold"
            onPress={() => navigation.navigate('SignIn')}
          >
            Sign in
          </AppText>
        </AppText>
      </View>
    </Screen>
  );
}
