import { createClient } from '@supabase/supabase-js';
import { supabase } from '../data/supabase';
import { createSong, listSongs, setTags, getSong, markViewed } from '../data/songs';
import { importScoreFile, listParts, loadPartScore, uploadNewVersion, listVersions } from '../data/parts';
import { makeFixtureGp, BAND_TEX } from '../score/fixtures';

const URL = 'http://127.0.0.1:54321';
const SERVICE = process.env.SB_SERVICE!;

test.skipIf(!process.env.SB_SERVICE)('data layer against local supabase', async () => {
  const admin = createClient(URL, SERVICE, { auth: { persistSession: false } });
  const email = `smoke${Date.now()}@test.local`;
  await admin.from('allowed_emails').insert({ email });
  const { data: created } = await admin.auth.admin.createUser({ email, password: 'password123', email_confirm: true });
  await admin.from('profiles').update({ active: true }).eq('id', created.user!.id);
  const { error } = await supabase.auth.signInWithPassword({ email, password: 'password123' });
  expect(error).toBeNull();
  const song = await createSong({ title: 'Smoke' });
  await setTags(song.id, ['Кавер', 'медляк', 'кавер']);
  const parts = await importScoreFile(song.id, makeFixtureGp(BAND_TEX), 'file', [], 'x.gp');
  expect(parts).toHaveLength(3);
  const listed = await listParts(song.id);
  expect(listed.map((p) => p.label)).toEqual(['Guitar 1', 'Guitar 2', 'Bass']);
  const score = await loadPartScore(listed[0].file, 2);
  expect(score.tracks[0].staves[0].stringTuning.tunings[0]).toBe(64);
  let items = await listSongs({ status: 'proposed' });
  expect(items.find((s) => s.id === song.id)?.isNew).toBe(true);
  expect(items.find((s) => s.id === song.id)?.tags.map((t) => t.name).sort()).toEqual(['кавер', 'медляк']);
  await markViewed(song.id);
  expect((await getSong(song.id)).isNew).toBe(false);
  await uploadNewVersion(listed[2], makeFixtureGp(BAND_TEX), 'y.gp');
  expect(await listVersions(listed[2].id)).toHaveLength(2);
  expect((await getSong(song.id)).isNew).toBe(true);
});

import { createSetlist, getSetlist, setSetlistSongs } from '../data/setlists';

test.skipIf(!process.env.SB_SERVICE)('setlist reorder keeps positions unique', async () => {
  const a = await createSong({ title: 'A' });
  const b = await createSong({ title: 'B' });
  const set = await createSetlist({ name: 'Клуб', date: '2026-12-20' });
  await setSetlistSongs(set.id, [a.id, b.id]);
  await setSetlistSongs(set.id, [b.id, a.id]);
  expect((await getSetlist(set.id)).songs.map((s) => s.title)).toEqual(['B', 'A']);
});

import { listInstruments } from '../data/group';

test.skipIf(!process.env.SB_SERVICE)('instruments load with the member join', async () => {
  const list = await listInstruments();
  expect(Array.isArray(list)).toBe(true);
  expect(list.every((i) => !('member' in i))).toBe(true);
});
