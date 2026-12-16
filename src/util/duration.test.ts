import { formatDuration, parseDuration } from './duration';

test('parseDuration accepts m:ss, m.ss and seconds', () => {
  expect(parseDuration('3:45')).toBe(225);
  expect(parseDuration('3.45')).toBe(225);
  expect(parseDuration('225')).toBe(225);
});

test('parseDuration: empty is null, garbage is invalid', () => {
  expect(parseDuration(' ')).toBeNull();
  expect(parseDuration('3:75')).toBe('invalid');
  expect(parseDuration('abc')).toBe('invalid');
  expect(parseDuration('0')).toBe('invalid');
});

test('formatDuration', () => {
  expect(formatDuration(225)).toBe('3:45');
  expect(formatDuration(65)).toBe('1:05');
  expect(formatDuration(3750)).toBe('1:02:30');
});
