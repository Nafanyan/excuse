import { act, renderHook } from '@testing-library/react';
import { pickPart, usePartPreference } from './usePartPreference';

const part = (id: string, instrument_id: string | null) => ({ id, instrument_id }) as never;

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
