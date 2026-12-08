import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../features/auth/AuthContext';
import { useSkillsCatalogue, useUserSkills } from '../hooks/useSkills';
import { getSupabase } from '../lib/supabase';
import { toUserMessage } from '../lib/errors';
import type { MainStackParamList } from '../navigation/types';
import type { SelectedSkill } from '../components/SkillPicker';
import { Screen } from '../components/Screen';
import { ScreenHeader } from '../components/ScreenHeader';
import { Button } from '../components/Button';
import { Notice } from '../components/Notice';
import { SectionHeader } from '../components/SectionHeader';
import { SkillPicker } from '../components/SkillPicker';
import { ErrorState, LoadingState } from '../components/States';
import { useTheme } from '../theme/ThemeProvider';

type Props = NativeStackScreenProps<MainStackParamList, 'ManageSkills'>;
type SkillType = 'teach' | 'learn';

function toSelected(
  items: {
    skill_id: string;
    skill: { name: string; category: string } | null;
    proficiency_level: SelectedSkill['proficiency_level'];
  }[],
): SelectedSkill[] {
  return items
    .filter(item => item.skill)
    .map(item => ({
      skill_id: item.skill_id,
      name: item.skill!.name,
      category: item.skill!.category,
      proficiency_level: item.proficiency_level,
    }));
}

export function ManageSkillsScreen({ navigation }: Props) {
  const { spacing } = useTheme();
  const { userId } = useAuth();
  const catalogue = useSkillsCatalogue();
  const mySkills = useUserSkills(userId);
  const [teach, setTeach] = useState<SelectedSkill[]>([]);
  const [learn, setLearn] = useState<SelectedSkill[]>([]);
  const [initialised, setInitialised] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [saving, setSaving] = useState<SkillType | null>(null);

  useEffect(() => {
    if (mySkills.data && !initialised) {
      setTeach(
        toSelected(mySkills.data.filter(item => item.skill_type === 'teach')),
      );
      setLearn(
        toSelected(mySkills.data.filter(item => item.skill_type === 'learn')),
      );
      setInitialised(true);
    }
  }, [mySkills.data, initialised]);

  const save = async (type: SkillType) => {
    setError(null);
    setSaved(null);
    const items = type === 'teach' ? teach : learn;
    if (items.length === 0) {
      setError(
        `Add at least one skill to ${
          type === 'teach' ? 'teach' : 'learn'
        } — the list cannot be empty.`,
      );
      return;
    }
    setSaving(type);
    try {
      const { error: rpcError } = await getSupabase().rpc(
        'replace_user_skills',
        {
          p_skill_type: type,
          p_items: items.map(item => ({
            skill_id: item.skill_id,
            proficiency_level: item.proficiency_level,
            description: null,
          })),
        },
      );
      if (rpcError) throw rpcError;
      await mySkills.refetch();
      setSaved(
        type === 'teach' ? 'Teach skills saved.' : 'Learn skills saved.',
      );
    } catch (err) {
      setError(toUserMessage(err));
    } finally {
      setSaving(null);
    }
  };

  if (catalogue.isLoading || mySkills.isLoading) {
    return (
      <Screen>
        <LoadingState message="Loading your skills…" />
      </Screen>
    );
  }
  if (catalogue.isError || mySkills.isError) {
    return (
      <Screen>
        <ErrorState
          message={toUserMessage(catalogue.error ?? mySkills.error)}
          onRetry={() => {
            catalogue.refetch();
            mySkills.refetch();
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader
        title="Manage skills"
        subtitle="Your teach and learn lists decide who you match with."
        onBack={() => navigation.goBack()}
        large
      />
      {saved ? <Notice variant="success" message={saved} /> : null}
      {error ? <Notice variant="error" message={error} /> : null}
      <View style={{ gap: spacing.md }}>
        <SectionHeader title="Skills you teach" />
        <SkillPicker
          label="Teach"
          catalogue={catalogue.data ?? []}
          selected={teach}
          onChange={setTeach}
        />
        <Button
          title="Save teach skills"
          onPress={() => {
            save('teach');
          }}
          loading={saving === 'teach'}
          fullWidth
        />
      </View>
      <View style={{ gap: spacing.md }}>
        <SectionHeader title="Skills you want to learn" />
        <SkillPicker
          label="Learn"
          catalogue={catalogue.data ?? []}
          selected={learn}
          onChange={setLearn}
        />
        <Button
          title="Save learn skills"
          onPress={() => {
            save('learn');
          }}
          loading={saving === 'learn'}
          fullWidth
        />
      </View>
    </Screen>
  );
}
