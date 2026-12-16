import { networkFirst } from '../offline/idb';
import type { CheckInstrument } from '../tuning/check';
import { highest, lowest } from '../tuning/tunings';
import { supabase } from './supabase';
import type { Instrument, Profile } from './types';

export type InstrumentInput = Omit<Instrument, 'id'> & { id?: string };

export const TUNED_KINDS = ['guitar', 'bass'] as const;

export function toCheckInstrument(i: Instrument): CheckInstrument {
  const range = i.low_tuning && i.high_tuning ? { low: i.low_tuning, high: i.high_tuning } : null;
  return { id: i.id, label: i.label, stringCount: i.string_count, range };
}

export function validateInstrument(i: InstrumentInput): string | null {
  if (!i.label.trim()) return 'Укажите название инструмента';
  const { low_tuning: low, high_tuning: high } = i;
  if (low && high && (lowest(low) > lowest(high) || highest(low) > highest(high))) return 'Нижний предел выше верхнего';
  return null;
}

export const listInstruments = () => networkFirst('instruments', fetchInstruments);

/** Instruments of current members only: removed members' instruments stay in the DB but are not checked. */
async function fetchInstruments(): Promise<Instrument[]> {
  const { data, error } = await supabase.from('instruments').select('*, member:profiles!inner(active)').order('created_at');
  if (error) throw error;
  return (data as (Instrument & { member: { active: boolean } | null })[])
    .filter((i) => i.member?.active)
    .map(({ member: _member, ...i }) => i);
}

export const listMembers = () => networkFirst('members', fetchMembers);

async function fetchMembers(): Promise<Profile[]> {
  const { data, error } = await supabase.from('profiles').select('*').eq('active', true).order('created_at');
  if (error) throw error;
  return data as Profile[];
}

export async function saveInstrument(i: InstrumentInput): Promise<Instrument> {
  const problem = validateInstrument(i);
  if (problem) throw new Error(problem);
  const { data, error } = await supabase.from('instruments').upsert(i).select().single();
  if (error) throw error;
  return data as Instrument;
}

export async function deleteInstrument(id: string): Promise<void> {
  const { error } = await supabase.from('instruments').delete().eq('id', id);
  if (error) throw error;
}

export async function renameMember(id: string, displayName: string): Promise<void> {
  const { error } = await supabase.from('profiles').update({ display_name: displayName }).eq('id', id);
  if (error) throw error;
}
