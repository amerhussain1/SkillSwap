import React, { useState } from 'react';
import { View } from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  LEARNING_MODE_LABELS,
  formatRelativeTime,
  type ConnectionContact,
} from '@skillswap/shared';
import { useAuth } from '../features/auth/AuthContext';
import { useUserSkills } from '../hooks/useSkills';
import {
  useConfirmSessionCompletion,
  useConnectionContact,
  useConnectionDetail,
  useSessionReviews,
  useSubmitReview,
} from '../hooks/useConnections';
import { toUserMessage } from '../lib/errors';
import { formatPhone } from '../lib/phone';
import { openWhatsApp } from '../lib/whatsapp';
import type { MainStackParamList } from '../navigation/types';
import { Screen } from '../components/Screen';
import { ScreenHeader } from '../components/ScreenHeader';
import { AppText } from '../components/AppText';
import { Avatar } from '../components/Avatar';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Icon } from '../components/Icon';
import { InfoRow } from '../components/InfoRow';
import { Notice } from '../components/Notice';
import { RatingStars } from '../components/RatingStars';
import { SectionHeader } from '../components/SectionHeader';
import { SkillTag } from '../components/SkillTag';
import { TextField } from '../components/TextField';
import { EmptyState, ErrorState, LoadingState } from '../components/States';
import { useTheme } from '../theme/ThemeProvider';
import { useResponsive } from '../theme/responsive';

type Props = NativeStackScreenProps<MainStackParamList, 'ConnectionDetail'>;

export function ConnectionDetailScreen({ route, navigation }: Props) {
  const { spacing, colors } = useTheme();
  const { profileAvatar } = useResponsive();
  const { userId: myId } = useAuth();
  const { connectionId } = route.params;

  const [contact, setContact] = useState<ConnectionContact | null>(null);
  const [contactError, setContactError] = useState<string | null>(null);
  const [whatsAppError, setWhatsAppError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewDone, setReviewDone] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const detail = useConnectionDetail(connectionId, myId);
  const otherId = detail.data?.other?.id ?? null;
  const theirSkills = useUserSkills(otherId);
  const sessionId = detail.data?.session?.id ?? null;
  const reviews = useSessionReviews(sessionId, myId);

  const fetchContact = useConnectionContact();
  const confirmCompletion = useConfirmSessionCompletion();
  const submitReview = useSubmitReview();

  const session = detail.data?.session;
  const other = detail.data?.other;
  const iAmRequester = session?.requester_id === myId;
  const iConfirmed = iAmRequester
    ? Boolean(session?.requester_confirmed_at)
    : Boolean(session?.recipient_confirmed_at);
  const partnerConfirmed = iAmRequester
    ? Boolean(session?.recipient_confirmed_at)
    : Boolean(session?.requester_confirmed_at);
  const bothConfirmed = Boolean(
    session?.requester_confirmed_at && session?.recipient_confirmed_at,
  );
  const myReview = (reviews.data ?? []).find(
    review => review.reviewer_id === myId,
  );
  const partnerReviewOfMe = (reviews.data ?? []).find(
    review => review.reviewee_id === myId,
  );

  const handleShowContact = async () => {
    setContactError(null);
    setWhatsAppError(null);
    try {
      const result = await fetchContact.mutateAsync(connectionId);
      setContact(result);
    } catch (err) {
      setContactError(toUserMessage(err));
    }
  };

  const handleWhatsApp = async () => {
    if (!contact) return;
    setWhatsAppError(null);
    try {
      const opened = await openWhatsApp(
        contact.phone_e164,
        `Hi ${contact.display_name ?? ''}! We connected on SkillSwap.`.trim(),
      );
      if (!opened) {
        setWhatsAppError(
          'WhatsApp could not be opened on this device. Copy the number below instead.',
        );
      }
    } catch (err) {
      setWhatsAppError(toUserMessage(err));
    }
  };

  const handleCopy = () => {
    if (!contact) return;
    Clipboard.setString(contact.phone_e164);
    setCopied(true);
  };

  const handleConfirm = async () => {
    if (!session) return;
    setActionError(null);
    try {
      await confirmCompletion.mutateAsync(session.id);
      await detail.refetch();
    } catch (err) {
      setActionError(toUserMessage(err));
    }
  };

  const handleReview = async () => {
    if (!session) return;
    setReviewError(null);
    if (rating < 1 || rating > 5) {
      setReviewError('Choose 1 to 5 stars.');
      return;
    }
    if (comment.trim().length > 1000) {
      setReviewError('Your review must be at most 1000 characters.');
      return;
    }
    try {
      await submitReview.mutateAsync({
        sessionId: session.id,
        rating,
        comment: comment.trim() ? comment.trim() : null,
      });
      setReviewDone(true);
      await reviews.refetch();
    } catch (err) {
      setReviewError(toUserMessage(err));
    }
  };

  if (detail.isLoading) {
    return (
      <Screen>
        <LoadingState message="Loading connection…" />
      </Screen>
    );
  }
  if (detail.isError) {
    return (
      <Screen>
        <ErrorState
          message={toUserMessage(detail.error)}
          onRetry={() => {
            detail.refetch();
          }}
        />
      </Screen>
    );
  }
  if (!detail.data || !other) {
    return (
      <Screen>
        <EmptyState
          icon="users"
          title="Connection not found"
          message="This connection may have been removed."
          actionLabel="Go back"
          onAction={() => navigation.goBack()}
        />
      </Screen>
    );
  }

  const displayName = other.display_name ?? 'SkillSwap member';

  return (
    <Screen>
      <ScreenHeader
        title={displayName}
        onBack={() => navigation.goBack()}
        large
      />
      <View style={{ gap: spacing.lg }}>
        <View
          style={{
            flexDirection: 'row',
            gap: spacing.md,
            alignItems: 'center',
          }}
        >
          <Avatar name={displayName} uri={other.avatar_url} size={profileAvatar} />
          <View style={{ flex: 1, flexShrink: 1, minWidth: 0, gap: 2 }}>
            {other.username ? (
              <AppText variant="small" tone="muted">
                @{other.username}
              </AppText>
            ) : null}
            {other.preferred_language ? (
              <AppText variant="caption" tone="muted">
                {other.preferred_language}
              </AppText>
            ) : null}
            {other.learning_mode ? (
              <AppText variant="caption" tone="muted">
                {LEARNING_MODE_LABELS[other.learning_mode]}
              </AppText>
            ) : null}
            <AppText variant="caption" tone="muted">
              Connected {formatRelativeTime(detail.data.connection.created_at)}
            </AppText>
          </View>
        </View>
        {other.bio ? <AppText variant="body">{other.bio}</AppText> : null}

        {/* ---- Contact: only ever revealed through the RPC ---- */}
        <Card>
          <View style={{ gap: spacing.md }}>
            <SectionHeader
              title="Contact"
              subtitle="Shared only because this connection was accepted."
            />
            {contact ? (
              <View style={{ gap: spacing.sm }}>
                <InfoRow
                  icon="phone"
                  label="WhatsApp / phone"
                  value={formatPhone(contact.phone_e164)}
                />
                <Button
                  title="Open WhatsApp"
                  leftIcon="whatsapp"
                  onPress={handleWhatsApp}
                  fullWidth
                />
                <Button
                  title={copied ? 'Number copied' : 'Copy number'}
                  variant="outline"
                  leftIcon="copy"
                  onPress={handleCopy}
                  fullWidth
                />
                {whatsAppError ? (
                  <Notice variant="warning" message={whatsAppError} />
                ) : null}
                <AppText variant="caption" tone="muted">
                  Arrange your learning exchange directly on WhatsApp or by
                  phone. SkillSwap has no in-app chat.
                </AppText>
              </View>
            ) : (
              <View style={{ gap: spacing.sm }}>
                <AppText variant="small" tone="secondary">
                  Their number is hidden until you ask for it. It is fetched
                  from the server only for accepted connections.
                </AppText>
                {contactError ? (
                  <Notice variant="error" message={contactError} />
                ) : null}
                <Button
                  title="Show WhatsApp number"
                  leftIcon="eye"
                  onPress={handleShowContact}
                  loading={fetchContact.isPending}
                  fullWidth
                />
              </View>
            )}
          </View>
        </Card>

        {/* ---- Learning exchange ---- */}
        <Card>
          <View style={{ gap: spacing.md }}>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <SectionHeader title="Learning exchange" />
              <Badge status={session?.status ?? 'in_progress'} />
            </View>
            {session ? (
              <View style={{ gap: spacing.sm }}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: spacing.sm,
                  }}
                >
                  <Icon
                    name={iConfirmed ? 'check-circle' : 'clock'}
                    size={18}
                    color={iConfirmed ? colors.success : colors.textMuted}
                  />
                  <AppText variant="small">
                    {iConfirmed
                      ? `You confirmed completion ${formatRelativeTime(
                          iAmRequester
                            ? session.requester_confirmed_at!
                            : session.recipient_confirmed_at!,
                        )}.`
                      : 'You have not confirmed completion yet.'}
                  </AppText>
                </View>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: spacing.sm,
                  }}
                >
                  <Icon
                    name={partnerConfirmed ? 'check-circle' : 'clock'}
                    size={18}
                    color={partnerConfirmed ? colors.success : colors.textMuted}
                  />
                  <AppText variant="small">
                    {partnerConfirmed
                      ? 'Your partner confirmed completion.'
                      : 'Your partner has not confirmed completion yet.'}
                  </AppText>
                </View>
                {actionError ? (
                  <Notice variant="error" message={actionError} />
                ) : null}
                {!bothConfirmed ? (
                  <Button
                    title={
                      iConfirmed
                        ? 'You already confirmed'
                        : 'Mark exchange as complete'
                    }
                    onPress={handleConfirm}
                    loading={confirmCompletion.isPending}
                    disabled={iConfirmed}
                    fullWidth
                  />
                ) : (
                  <Notice
                    variant="success"
                    message="Exchange complete — you both confirmed. You can now leave a review."
                  />
                )}
              </View>
            ) : (
              <AppText variant="small" tone="muted">
                No learning exchange record exists for this connection yet.
              </AppText>
            )}
          </View>
        </Card>

        {/* ---- Review (gated on both confirmations) ---- */}
        <Card>
          <View style={{ gap: spacing.md }}>
            <SectionHeader title="Review" />
            {!session || !bothConfirmed ? (
              <Notice
                variant="info"
                message="Ratings unlock after both of you confirm the exchange is complete."
              />
            ) : myReview || reviewDone ? (
              <View style={{ gap: spacing.sm }}>
                <RatingStars rating={myReview?.rating ?? rating} size={20} />
                {myReview?.comment ? (
                  <AppText variant="small" tone="secondary">
                    “{myReview.comment}”
                  </AppText>
                ) : null}
                <AppText variant="caption" tone="muted">
                  You already reviewed this exchange. One review per person, per
                  exchange.
                </AppText>
              </View>
            ) : (
              <View style={{ gap: spacing.md }}>
                <AppText variant="small" tone="secondary">
                  How was learning with {displayName}?
                </AppText>
                <RatingStars
                  rating={rating}
                  interactive
                  onChange={setRating}
                  size={26}
                />
                <TextField
                  label="Comment (optional)"
                  placeholder="What went well?"
                  multiline
                  value={comment}
                  onChangeText={setComment}
                  hint={`${comment.length}/1000 characters`}
                />
                {reviewError ? (
                  <Notice variant="error" message={reviewError} />
                ) : null}
                <Button
                  title="Submit review"
                  onPress={handleReview}
                  loading={submitReview.isPending}
                  fullWidth
                />
              </View>
            )}
            {partnerReviewOfMe ? (
              <View style={{ gap: spacing.xs }}>
                <AppText variant="caption" tone="muted">
                  {displayName} rated you:
                </AppText>
                <RatingStars rating={partnerReviewOfMe.rating} size={16} />
                {partnerReviewOfMe.comment ? (
                  <AppText variant="small" tone="secondary">
                    “{partnerReviewOfMe.comment}”
                  </AppText>
                ) : null}
              </View>
            ) : null}
          </View>
        </Card>

        {/* ---- Their skills ---- */}
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={`${displayName} teaches`} />
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}
          >
            {(theirSkills.data ?? [])
              .filter(item => item.skill_type === 'teach')
              .map(item => (
                <SkillTag
                  key={item.id}
                  name={item.skill?.name ?? ''}
                  type="teach"
                  proficiency={item.proficiency_level}
                />
              ))}
          </View>
          <SectionHeader title={`${displayName} wants to learn`} />
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}
          >
            {(theirSkills.data ?? [])
              .filter(item => item.skill_type === 'learn')
              .map(item => (
                <SkillTag
                  key={item.id}
                  name={item.skill?.name ?? ''}
                  type="learn"
                  proficiency={item.proficiency_level}
                />
              ))}
          </View>
        </View>
      </View>
    </Screen>
  );
}
