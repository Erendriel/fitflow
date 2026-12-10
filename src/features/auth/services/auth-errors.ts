// Maps Supabase Auth error codes to copy a user can act on.
// Codes: https://supabase.com/docs/guides/auth/debugging/error-codes
const MESSAGES: Record<string, string> = {
  invalid_credentials: 'Email or password is incorrect.',
  email_not_confirmed: 'Confirm your email first. Check your inbox for the link.',
  user_already_exists: 'An account with this email already exists. Try signing in.',
  email_exists: 'An account with this email already exists. Try signing in.',
  weak_password: 'Choose a stronger password.',
  over_email_send_rate_limit: 'Too many emails sent. Wait a minute and try again.',
  over_request_rate_limit: 'Too many attempts. Wait a minute and try again.',
  same_password: 'Your new password must be different from the old one.',
  otp_expired: 'This link has expired. Request a new one.',
  flow_state_expired: 'This link has expired. Request a new one.',
};

export function authErrorMessage(error: unknown): string {
  if (error && typeof error === 'object') {
    const code = 'code' in error ? error.code : undefined;
    if (typeof code === 'string' && MESSAGES[code]) return MESSAGES[code];
    const name = 'name' in error ? error.name : undefined;
    if (name === 'AuthRetryableFetchError' || (error instanceof TypeError && /network/i.test(error.message))) {
      return "Can't reach the server. Check your connection and try again.";
    }
  }
  return 'Something went wrong. Please try again.';
}
