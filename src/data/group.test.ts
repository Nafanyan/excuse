import { vi } from 'vitest';

const rows = vi.hoisted(() => ({ data: [] as unknown[] }));
vi.mock('./supabase', () => ({
  supabase: { from: () => ({ select: () => ({ order: async () => ({ data: rows.data, error: null }) }) }) },
}));

import { listInstruments, toCheckInstrument, validateInstrument } from './group';
import type { Instrument } from './types';

const base: Instrument = {
  id: 'i1', member_id: 'm1', kind: 'guitar', label: 'Гитара Пети', string_count: 6,
  low_tuning: [60, 55, 51, 46, 41, 36], high_tuning: [64, 59, 55, 50, 45, 40],
};

test('instrument with both limits becomes a ranged check instrument', () => {
  expect(toCheckInstrument(base)).toEqual({
    id: 'i1', label: 'Гитара Пети', stringCount: 6,
    range: { low: [60, 55, 51, 46, 41, 36], high: [64, 59, 55, 50, 45, 40] },
  });
});

test('missing upper limit means no range', () => {
  expect(toCheckInstrument({ ...base, high_tuning: null }).range).toBeNull();
});

test('low limit above high limit is rejected', () => {
  expect(validateInstrument({ ...base, low_tuning: base.high_tuning, high_tuning: base.low_tuning })).toBe('Нижний предел выше верхнего');
});

test('valid instrument passes validation', () => {
  expect(validateInstrument(base)).toBeNull();
});

test('instruments of removed members are left out', async () => {
  rows.data = [
    { ...base, id: 'kept', member: { active: true } },
    { ...base, id: 'gone', member: { active: false } },
  ];
  const list = await listInstruments();
  expect(list.map((i) => i.id)).toEqual(['kept']);
  expect(list[0]).not.toHaveProperty('member');
});
