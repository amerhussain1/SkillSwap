import React, { useState } from 'react';
import { View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { resetPasswordSchema } from '@skillswap/shared';
import type { z } from 'zod';
import { authRedirectUrl } from '../../config/env';
import { getSupabase } from '../../lib/supabase';
import { toUserMessage } from '../../lib/errors';
import type { AuthStackParamList } from '../../navigation/types';
import { Screen } from '../../components/Screen';
import { ScreenHeader } from '../../components/ScreenHeader';
import { Button } from '../../components/Button';
import { Notice } from '../../components/Notice';
import { TextField } from '../../components/TextField';
import { useTheme } from '../../theme/ThemeProvider';

type Props = NativeStackScreenProps<AuthStackParamList, 'ResetPassword'>;
type FormValues = z.infer<typeof resetPasswordSchema>;

export function ResetPasswordScreen({ navigation }: Props) {
  const { spacing } = useTheme();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(resetPasswordSchema) });

  const onSubmit = async (values: FormValues) => {
    setError(null);
    setSubmitting(true);
    try {
      const { error: resetError } =
        await getSupabase().auth.resetPasswordForEmail(values.email, {
          redirectTo: authRedirectUrl,
        });
      if (resetError) throw resetError;
      setSent(true);
    } catch (err) {
      setError(toUserMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader
        title="Reset password"
        subtitle="We will email you a link to choose a new password."
        onBack={() => navigation.goBack()}
        large
      />
      <View style={{ gap: spacing.md }}>
        {sent ? (
          <Notice
            variant="success"
            title="Email sent"
            message="Check your inbox for the reset link. Opening it returns you to SkillSwap to finish signing in."
          />
        ) : null}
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
        {error ? <Notice variant="error" message={error} /> : null}
        <Button
          title="Send reset link"
          onPress={handleSubmit(onSubmit)}
          loading={submitting}
          fullWidth
          size="lg"
        />
        <Button
          title="Back to sign in"
          variant="ghost"
          onPress={() => navigation.navigate('SignIn')}
          fullWidth
        />
      </View>
    </Screen>
  );
}
