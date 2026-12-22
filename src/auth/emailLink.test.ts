import { captureEmailLink, clearMustSetPassword, linkFailed, mustSetPassword } from './emailLink';

beforeEach(() => localStorage.clear());

test.each(['invite', 'signup', 'magiclink', 'recovery'])('a %s link requires choosing a password, also after a reload', (type) => {
  captureEmailLink(`#access_token=x&refresh_token=y&type=${type}`);
  captureEmailLink('#/songs');
  expect(mustSetPassword()).toBe(true);
  clearMustSetPassword();
  expect(mustSetPassword()).toBe(false);
});

test('Google sign-in and ordinary pages do not', () => {
  captureEmailLink('#access_token=x&provider_token=y');
  captureEmailLink('#/songs');
  expect(mustSetPassword()).toBe(false);
  expect(linkFailed()).toBe(false);
});

test('an expired link is reported', () => {
  captureEmailLink('#error=access_denied&error_code=otp_expired');
  expect(mustSetPassword()).toBe(false);
  expect(linkFailed()).toBe(true);
});
