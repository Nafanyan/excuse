import { shouldApplyUpdateNow } from './updatePolicy';

test('an app update never reloads the page during a concert', () => {
  expect(shouldApplyUpdateNow('#/concert/s1/3')).toBe(false);
});

test('an app update applies right away elsewhere', () => {
  expect(shouldApplyUpdateNow('#/songs')).toBe(true);
  expect(shouldApplyUpdateNow('')).toBe(true);
});
