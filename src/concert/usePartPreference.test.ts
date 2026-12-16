import { act, renderHook } from '@testing-library/react';
import { pickPart, usePartPreference } from './usePartPreference';

const part = (id: string, instrument_id: string | null, label = id) => ({ id, instrument_id, label }) as never;

test('preferred instrument part is picked', () => {
  expect(pickPart([part('g', 'guitar1'), part('b', 'bass1')], { instrumentId: 'bass1' })).toEqual({ kind: 'part', part: part('b', 'bass1') });
});

test('song without the preferred instrument falls back to the first part', () => {
  expect(pickPart([part('g', 'guitar1')], { instrumentId: 'bass1' })).toEqual({ kind: 'part', part: part('g', 'guitar1') });
});

test('lyrics preference picks lyrics', () => {
  expect(pickPart([part('g', 'guitar1')], { lyrics: true })).toEqual({ kind: 'lyrics' });
});

test('song without parts shows lyrics', () => {
  expect(pickPart([], { instrumentId: 'bass1' })).toEqual({ kind: 'lyrics' });
});

test('preference persists across songs and reloads', () => {
  const first = renderHook(() => usePartPreference());
  act(() => first.result.current.set({ instrumentId: 'bass1' }));
  const second = renderHook(() => usePartPreference());
  expect(second.result.current.preferred).toEqual({ instrumentId: 'bass1' });
});

test('a part without instrument is picked by its label', () => {
  const keys = part('k', null, 'Keys');
  expect(pickPart([part('g', 'guitar1', 'Guitar'), keys], { label: 'Keys' })).toEqual({ kind: 'part', part: keys });
});

test('of two parts for the same instrument the tapped label wins', () => {
  const second = part('g2', 'guitar1', 'Solo');
  expect(pickPart([part('g1', 'guitar1', 'Rhythm'), second], { instrumentId: 'guitar1', label: 'Solo' })).toEqual({ kind: 'part', part: second });
});
