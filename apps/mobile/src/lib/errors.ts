import { MissingConfigError } from './supabase';

interface ErrorLike {
  message?: string;
  code?: string;
  status?: number;
  error_description?: string;
}

function asErrorLike(error: unknown): ErrorLike {
  if (typeof error === 'object' && error !== null) return error as ErrorLike;
  return { message: typeof error === 'string' ? error : undefined };
}

export function isNetworkError(error: unknown): boolean {
  const { message } = asErrorLike(error);
  return Boolean(message && /network request failed|failed to fetch|timeout|timed out/i.test(message));
}

export function isUniqueViolation(error: unknown): boolean {
  const { code } = asErrorLike(error);
  return code === '23505';
}

export function isRlsViolation(error: unknown): boolean {
  const { code } = asErrorLike(error);
  return code === '42501' || code === 'PGRST301';
}

/** Maps low-level errors to safe, human-friendly messages (never leaks internals). */
export function toUserMessage(error: unknown): string {
  if (error instanceof MissingConfigError) return error.message;
  const { message = '', code, status, error_description } = asErrorLike(error);
  const text = `${error_description ?? ''} ${message}`.toLowerCase();

  if (isNetworkError(error)) {
    return 'No connection. Check your internet and try again.';
  }
  if (text.includes('invalid login credentials')) {
    return 'Incorrect email or password.';
  }
  if (text.includes('email not confirmed')) {
    return 'Please confirm your email address, then sign in again.';
  }
  if (text.includes('user already registered') || text.includes('already registered')) {
    return 'An account with this email already exists. Try signing in.';
  }
  if (text.includes('password should be at least')) {
    return 'Password is too weak. Use at least 8 characters.';
  }
  if (text.includes('rate limit') || status === 429) {
    return 'Too many attempts. Please wait a minute and try again.';
  }
  if (text.includes('jwt expired') || text.includes('invalid claim') || code === 'PGRST303') {
    return 'Your session expired. Please sign in again.';
  }
  if (isUniqueViolation(error)) {
    return 'That action conflicts with an existing record.';
  }
  if (isRlsViolation(error) || text.includes('permission denied')) {
    return 'You are not allowed to do that.';
  }
  if (text.includes('duplicate key') && text.includes('username')) {
    return 'That username is already taken.';
  }
  if (text.includes('connection_requests_unique_pending_pair')) {
    return 'There is already a pending request between you two.';
  }
  if (text.includes('cannot self')) {
    return 'You cannot connect with yourself.';
  }
  if (text.includes('not authorized') || text.includes('not a participant')) {
    return 'You are not allowed to do that.';
  }
  if (text.includes('both participants must confirm')) {
    return 'Ratings unlock after both people confirm completion.';
  }
  if (text.includes('already reviewed')) {
    return 'You already reviewed this exchange.';
  }
  if (text.includes('inactive')) {
    return 'This account is inactive.';
  }
  if (message) {
    return 'Something went wrong. Please try again.';
  }
  return 'Something went wrong. Please try again.';
}
