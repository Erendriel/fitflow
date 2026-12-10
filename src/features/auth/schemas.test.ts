import { resetPasswordSchema, signInSchema, signUpSchema } from './schemas';
import { authErrorMessage } from './services/auth-errors';

describe('auth schemas', () => {
  test('normalizes email', () => {
    const r = signInSchema.parse({ email: '  Ana@Example.COM ', password: 'x' });
    expect(r.email).toBe('ana@example.com');
  });

  test.each([
    [{ name: '', email: 'a@b.co', password: 'longenough' }, 'name'],
    [{ name: 'Ana', email: 'not-an-email', password: 'longenough' }, 'email'],
    [{ name: 'Ana', email: 'a@b.co', password: 'short' }, 'password'],
    [{ name: 'Ana', email: 'a@b.co', password: 'x'.repeat(73) }, 'password'],
  ])('sign-up rejects %o on %s', (input, field) => {
    const r = signUpSchema.safeParse(input);
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].path).toEqual([field]);
  });

  test('reset requires matching passwords', () => {
    const r = resetPasswordSchema.safeParse({ password: 'longenough', confirm: 'different1' });
    expect(r.error?.issues[0].path).toEqual(['confirm']);
    expect(resetPasswordSchema.safeParse({ password: 'longenough', confirm: 'longenough' }).success).toBe(true);
  });
});

describe('authErrorMessage', () => {
  test('maps known codes', () => {
    expect(authErrorMessage({ code: 'invalid_credentials' })).toBe('Email or password is incorrect.');
  });
  test('network failures', () => {
    expect(authErrorMessage({ name: 'AuthRetryableFetchError' })).toMatch(/connection/);
  });
  test('unknown errors fall back to generic copy', () => {
    expect(authErrorMessage(new Error('boom'))).toBe('Something went wrong. Please try again.');
    expect(authErrorMessage(undefined)).toBe('Something went wrong. Please try again.');
  });
});
