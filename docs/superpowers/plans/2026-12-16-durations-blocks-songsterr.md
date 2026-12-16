# Durations, Setlist Blocks, Songsterr Parts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Songs get a duration, setlists get named blocks with time totals, and parts can be imported from a Songsterr link.

**Architecture:** One additive migration (`songs.duration_sec`, block rows in `setlist_songs`, `set_setlist_items` RPC). Setlist page works on one ordered list of song and block items. A `songsterr` Edge Function proxies only Songsterr's meta API (no CORS); the browser fetches track JSON from Songsterr's CDN itself, converts it to an alphaTab `Score`, exports GP7, and reuses `importScoreFile`.

**Tech Stack:** React 19, TypeScript, Vite, Vitest + Testing Library, Supabase (Postgres, Edge Functions on Deno), `@coderline/alphatab`, `@dnd-kit/sortable`.

**Spec:** `docs/superpowers/specs/2026-12-16-durations-blocks-songsterr-design.md`

## Global Constraints

- UI copy is Russian. Exact strings:
  - `Ссылка не похожа на песню с Songsterr`
  - `Песня не найдена на Songsterr`
  - `Songsterr не ответил, попробуйте позже`
  - `Часть приёмов игры не перенесена`
  - `Партии не удалось перенести из Songsterr, загрузите файл` (song page)
  - `Партии не удалось перенести, загрузите файл` (check page)
- Duration display: `3:45`; an hour or more is shown as `1:02:30`. Duration input accepts `3:45`, `3.45`, or a bare number of seconds such as `225`.
- A missing duration is never summed silently as 0. The total gets the suffix `(+N без длительности)`.
- Block delete removes the header only. A new block is titled `Блок N`, where N is the current number of blocks + 1.
- Song numbering is continuous across the whole setlist. Concert URLs `/concert/:id/:pos` count songs only.
- Songsterr import offers only tracks with `isVocal == false` and `isEmpty == false`. All offered tracks are imported; unmapped tracks become parts with no instrument.
- Do not bypass any Songsterr protection. Only plain GETs to `www.songsterr.com/api/meta/{id}` (server) and `dqsljvtekg760.cloudfront.net/...` (browser).
- No new npm dependencies. The service_role key is not used by the `songsterr` function.
- The migration is additive. `set_setlist_songs` stays. The owner runs `npx supabase db push --remote` and `npx supabase functions deploy songsterr`.
- Rollout order: migration → site → Бульдог blocks.

## Review Focus

1. **A setlist with no block headers** (every existing setlist). It must render exactly as before, show the total, and keep drag working. Test in Task 3.
2. **A cached offline setlist in the old shape** (`{ setlist, songs }`, no `items`). The concert and setlist pages must still render it. Test in Task 2.
3. **A Songsterr track with notes on a 7-string guitar or a 4/5-string bass.** String numbering must map so that frets land on the right string. Test in Task 7 (bass fixture).
4. **A Songsterr beat type the converter does not know** (an unknown note flag, missing `duration`). It must be skipped and counted, never thrown, and the warning must show. Test in Task 7.
5. **Two blocks next to each other, or a block at the very end** (empty block). The block's sum must be `0:00` with no crash, and the header must stay deletable. Test in Task 3.

---

### Task 1: Song duration

**Files:**
- Create: `supabase/migrations/20261216000004_durations_blocks.sql` (duration part), `src/util/duration.ts`, `src/util/duration.test.ts`
- Modify: `src/data/types.ts` (`Song.duration_sec: number | null`), `src/songs/SongPage.tsx` (form field + header), `src/songs/SongPage.test.tsx`

**Interfaces:**
- Produces:
  - `parseDuration(input: string): number | null | 'invalid'`. An empty string gives `null`.
  - `formatDuration(sec: number): string`.
  - `Song.duration_sec`.

- [ ] **Step 1: Write the failing tests.** In `duration.test.ts`:
  - `parseDuration('3:45') === 225`
  - `parseDuration('3.45') === 225`
  - `parseDuration('225') === 225`
  - `parseDuration(' ') === null`
  - `parseDuration('3:75') === 'invalid'`
  - `parseDuration('abc') === 'invalid'`
  - `parseDuration('0') === 'invalid'`
  - `formatDuration(225) === '3:45'`
  - `formatDuration(65) === '1:05'`
  - `formatDuration(3750) === '1:02:30'`

  In `SongPage.test.tsx`, test "saves duration typed as m:ss": edit the song, type `4:05` into the field labelled `Длительность`, save, and expect `updateSong` to have been called with `expect.objectContaining({ duration_sec: 245 })`. Test "rejects bad duration": type `4:99` and expect the alert `Длительность в формате м:сс`, with no `updateSong` call.
- [ ] **Step 2:** `npx vitest run src/util/duration.test.ts src/songs/SongPage.test.tsx`. Expected: FAIL (module missing / field missing).
- [ ] **Step 3: Implement.**
  - `duration.ts`: seconds must be 0–59 in the `m:ss` and `m.ss` forms. Values ≤ 0 are invalid.
  - `SongPage`: add the field `Длительность` with placeholder `м:сс`. A draft keeps the raw text. On save, parse it; on `'invalid'` show the alert and don't save.
  - Header: show `formatDuration` before BPM.
  - Migration SQL, part 1:
    ```sql
    alter table public.songs add column duration_sec integer check (duration_sec > 0);
    update public.songs
       set duration_sec = (substring(notes from '^Длительность (\d{1,2}):\d{2}\s*$'))::int * 60
                        + (substring(notes from '^Длительность \d{1,2}:(\d{2})\s*$'))::int,
           notes = ''
     where notes ~ '^Длительность \d{1,2}:\d{2}\s*$' and duration_sec is null;
    ```
- [ ] **Step 4:** Same command. Expected: PASS. Then `npx vitest run`. Expected: all green.
- [ ] **Step 5:** Commit `feat: song duration`.

### Task 2: Setlist items in DB and data layer

**Files:**
- Modify: `supabase/migrations/20261216000004_durations_blocks.sql` (append blocks part), `src/data/setlists.ts`, `src/data/setlists.test.ts`, `src/data/types.ts`, `src/offline/cache.ts` (only if the shape breaks it)
- Create: `src/setlists/blocks.ts`, `src/setlists/blocks.test.ts`

**Interfaces:**
- Produces:
  - `type SetlistItem = { kind: 'song'; song: Song } | { kind: 'block'; title: string }`
  - `interface SetlistWithSongs { setlist: Setlist; items: SetlistItem[]; songs: Song[] }`. `songs` is the songs of `items`, in order.
  - `setSetlistItems(id: string, items: SetlistItem[]): Promise<void>`, which calls RPC `set_setlist_items` with `p_items` = `[{song_id}|{block}]`.
  - `interface BlockTotal { title: string | null; sec: number; missing: number; songs: number }`
  - `blockTotals(items: SetlistItem[]): { total: BlockTotal; blocks: BlockTotal[] }`. `blocks` has one entry per header, in order. Songs before the first header count only in `total`.
  - `songIndexAt(items, itemIndex): number`, the continuous song number.
  - `blockTitleForSong(items, songPos: number): string | null`
  - `isBlockStart(items, songPos): boolean`

- [ ] **Step 1: Write the failing tests.**
  - `blocks.test.ts`:
    - items `[s(200), B1, s(100), s(null), B2, B3]` give `total = {sec:300, missing:1, songs:3}`.
    - `blocks.map(b => [b.title, b.sec, b.missing])` equals `[['B1',100,1],['B2',0,0],['B3',0,0]]`.
    - `blockTitleForSong(items, 0) === null`, `blockTitleForSong(items, 1) === 'B1'`.
    - `isBlockStart(items, 1) === true`, `isBlockStart(items, 2) === false`.
  - `setlists.test.ts` (mocked supabase, as the existing tests do):
    - Rows `[{position:0, block_title:null, song:{…}}, {position:1, block_title:'Блок 1', song:null}]` map to items `[song, block]` and `songs` of length 1.
    - `setSetlistItems` sends `p_items: [{song_id:'a'},{block:'Блок 1'}]`.
    - Old cached value `{setlist, songs:[x]}` returned by `networkFirst`: `getSetlist` yields `items: [{kind:'song', song:x}]`.
- [ ] **Step 2:** `npx vitest run src/setlists/blocks.test.ts src/data/setlists.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Select `position, block_title, song:songs(*)`. Normalize the cached old shape after `networkFirst`.
  - Migration SQL, part 2:
    ```sql
    alter table public.setlist_songs alter column song_id drop not null;
    alter table public.setlist_songs add column block_title text;
    alter table public.setlist_songs add constraint setlist_item_kind check (
      (song_id is not null and block_title is null) or (song_id is null and length(btrim(block_title)) > 0));
    create unique index setlist_songs_unique_song on public.setlist_songs (setlist_id, song_id) where song_id is not null;
    create or replace function public.set_setlist_items(p_setlist_id uuid, p_items jsonb) returns void
    language plpgsql security invoker set search_path = public as $$
    begin
      delete from public.setlist_songs where setlist_id = p_setlist_id;
      insert into public.setlist_songs (setlist_id, song_id, block_title, position)
      select p_setlist_id, (e->>'song_id')::uuid, e->>'block', (ord - 1)::int
      from jsonb_array_elements(p_items) with ordinality as t(e, ord);
    end $$;
    grant execute on function public.set_setlist_items(uuid, jsonb) to authenticated;
    ```
  - `setlist_songs` has no primary key (only unique `(setlist_id, position)`), so no key change is needed.
- [ ] **Step 4:** Same command. Expected: PASS. Then `npx vitest run`. Expected: green.
- [ ] **Step 5:** Commit `feat: setlist items with block headers`.

### Task 3: Setlist page with blocks and totals

**Files:**
- Modify: `src/setlists/SetlistPage.tsx`, `src/setlists/SetlistsPage.tsx`, `src/data/setlists.ts` (`listSetlists` also returns `totalSec`/`missing`), `src/styles.css`
- Create: `src/setlists/SetlistPage.test.tsx`

**Interfaces:**
- Consumes: Task 2 `SetlistItem`, `setSetlistItems`, `blockTotals`, `formatDuration`.
- Produces: `listSetlists(): Promise<(Setlist & { totalSec: number; missing: number })[]>`. It selects `*, setlist_songs(song:songs(duration_sec))`.

- [ ] **Step 1: Write the failing tests** (mock `../data/setlists`, `../data/songs`, `../offline/useOfflineStatus`):
  - "shows total and per-block sums". Given items `[B1, s(240), s(null), B2, s(60)]`, the page shows:
    - `Всего 5:00 · 3 песни (+1 без длительности)`
    - a heading row containing `Блок 1` and `4:00 (+1 без длительности)`
    - a row containing `Блок 2` and `1:00`
  - "song rows are numbered continuously": the 3rd song shows `3.`.
  - "add block appends Блок N": clicking `Добавить блок` calls `setSetlistItems` with the last item `{kind:'block', title:'Блок 3'}`.
  - "removing a block keeps its songs": clicking `Убрать блок Блок 1` calls `setSetlistItems` with items without that header and with both songs.
  - "renaming a block": clicking `Переименовать Блок 1`, typing `Акустика` and pressing Enter saves `{kind:'block', title:'Акустика'}`. An empty name keeps the old title.
  - "setlist without blocks renders as before": items of songs only show the `Всего` line and no block rows.
- [ ] **Step 2:** `npx vitest run src/setlists`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Sortable ids: `song.id` for songs, `block:<index>` for headers.
  - `arrayMove` runs over `items`, then `setSetlistItems`.
  - Each song row shows `formatDuration` or `—`.
  - Russian plural for `песня/песни/песен`.
  - The Programs list shows `· 1:14:20` after the date when `totalSec > 0`.
- [ ] **Step 4:** `npx vitest run`. Expected: green.
- [ ] **Step 5:** Commit `feat: setlist blocks with duration totals`.

### Task 4: Block name in concert mode

**Files:**
- Modify: `src/concert/ConcertPage.tsx`, `src/concert/ConcertPage.test.tsx`, `src/styles.css`

**Interfaces:** Consumes `blockTitleForSong` and `isBlockStart` from Task 2.

- [ ] **Step 1: Write the failing test.** Items `[B1, s1, s2, B2, s3]` at pos 2 (s3):
  - the header shows `Блок 2` next to `3/3`;
  - the element has class `block-start`.

  At pos 1, `Блок 1` is shown without `block-start`.
- [ ] **Step 2:** `npx vitest run src/concert`. Expected: FAIL.
- [ ] **Step 3: Implement.** `.block-start` gets an accent background in the existing palette.
- [ ] **Step 4:** Same. Expected: PASS. Run the full suite.
- [ ] **Step 5:** Commit `feat: block name in concert mode`.

### Task 5: Songsterr meta Edge Function

**Files:**
- Create:
  - `supabase/functions/songsterr/logic.ts`
  - `supabase/functions/songsterr/logic.test.ts` (vitest, like `invite-member/logic.test.ts`)
  - `supabase/functions/songsterr/index.ts`
  - `src/songsterr/types.ts`
- Modify: `supabase/README.md` (deploy command)

**Interfaces:**
- Produces:
  - `interface SongsterrTrackMeta { index: number; name: string; instrumentId: number; tuning: number[] | null; isVocal: boolean; isEmpty: boolean }`
  - `interface SongsterrMeta { songId: number; revisionId: number; image: string; title: string; artist: string; tracks: SongsterrTrackMeta[] }`

  Both live in `src/songsterr/types.ts`, imported by the function via a relative path.
  - `handleSongsterr(body: { url?: string }, deps: { fetchMeta(songId: number): Promise<Response> }): Promise<{ status: number; body: SongsterrMeta | { error: string } }>`
  - HTTP: `POST /functions/v1/songsterr {url}` → `handleSongsterr`. The URL is parsed with `parseSongsterrUrl` from `src/songsterr/url.ts`, imported relatively.

- [ ] **Step 1: Write the failing tests** with a trimmed fixture of the real meta JSON (Enter Sandman, `songId` 19, 3 tracks: one vocal, two guitars):
  - A valid URL gives 200. `body.tracks[0]` equals `{index:0, isVocal:true, …}`, and `tuning` is copied.
  - A bad URL gives 400 `Ссылка не похожа на песню с Songsterr`, and fetch is not called.
  - An upstream 404 gives 404 `Песня не найдена на Songsterr`.
  - An upstream 500 or a throw gives 502 `Songsterr не ответил, попробуйте позже`.
- [ ] **Step 2:** `npx vitest run supabase/functions/songsterr`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `index.ts` mirrors `invite-member`: CORS, OPTIONS, and `caller.auth.getUser()`, returning 401 when there is no user.
  - `fetchMeta` calls `fetch('https://www.songsterr.com/api/meta/'+id)`.
  - `tracks[].tuning` becomes `null` when absent.
  - If the relative import from `src/` doesn't bundle under `supabase functions deploy`, copy `url.ts` into `supabase/functions/_shared/` and run both test sets against the same cases. Ledger it as a Ruling.
- [ ] **Step 4:** Same. Expected: PASS. Full suite green.
- [ ] **Step 5:** Commit `feat: songsterr meta function`.

### Task 6: Songsterr client

**Files:**
- Create: `src/songsterr/client.ts`, `src/songsterr/client.test.ts`

**Interfaces:**
- Consumes: Task 5 types.
- Produces:
  - `fetchSongsterrMeta(url: string): Promise<SongsterrMeta>`. It calls `supabase.functions.invoke('songsterr', { body: { url } })` and throws `Error(body.error)` on error.
  - `fetchSongsterrTrack(meta: SongsterrMeta, index: number): Promise<SongsterrTrack>`. It does a GET to `https://dqsljvtekg760.cloudfront.net/${songId}/${revisionId}/${image}/${index}.json`, and the browser gunzips it.
  - `importableTracks(meta): SongsterrTrackMeta[]`, the non-vocal, non-empty tracks.
  - `metaSummary(meta): ScoreSummary`. Its tracks are `importableTracks` re-indexed `0..n-1` in that order, the same order the GP7 will have. `kind` comes from `instrumentId`: 1024 means drums, 24–31 guitar, 32–39 bass, else the existing name rules. `tuning` is set for guitar/bass only.
  - `interface SongsterrTrack { tuning: number[]; strings?: number; frets?: number; instrumentId: number; name: string; automations?: { tempo?: { measure: number; position: number; bpm: number }[] }; measures: SongsterrMeasure[] }`. The measure, voice, beat and note types are permissive (optional fields), defined in `types.ts`.

- [ ] **Step 1: Write the failing tests.**
  - `metaSummary` on the fixture gives 2 tracks, `kind:'guitar'`, `index` 0 and 1, and `tuning [64,59,55,50,45,40]`.
  - `fetchSongsterrTrack` requests the exact CDN URL (mock `fetch`).
  - `fetchSongsterrMeta` rethrows the function's error text.
- [ ] **Step 2:** `npx vitest run src/songsterr/client.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Reuse `trackKind`'s name rules by exporting a `kindFor(program: number, name: string, percussion: boolean)` from `loadScore.ts`, and keep `summarize` unchanged in behavior.
- [ ] **Step 4:** Expected: PASS. Full suite green.
- [ ] **Step 5:** Commit `feat: songsterr client`.

### Task 7: Songsterr → alphaTab converter

**Files:**
- Create:
  - `src/songsterr/convert.ts`
  - `src/songsterr/convert.test.ts`
  - `src/songsterr/fixtures/` with three real track JSONs, trimmed to ≤ 12 measures each:
    - a guitar in Drop D or standard with palm mute, hammer-on and slide;
    - a bass track (4 strings);
    - a drum track (`instrumentId` 1024).

**Interfaces:**
- Consumes: `SongsterrMeta`, `SongsterrTrack`, and `exportGp7`/`parseScore` from `loadScore.ts`.
- Produces: `songsterrToScore(meta: SongsterrMeta, tracks: SongsterrTrack[]): { score: Score; skipped: number }`. `tracks` are in `importableTracks` order.

- [ ] **Step 1: Fetch the fixtures.** Use `curl` with the meta's `image`, gunzip, trim `measures` with `node`, and save. The meta stays from Task 5. Record the source song URLs in `fixtures/README.md`.
- [ ] **Step 2: Write the failing tests.**
  - "round-trips through GP7": `parseScore(exportGp7(score))` has 3 tracks with names equal to the fixture `name`s.
  - "tuning and strings": the guitar's `staves[0].stringTuning.tunings` equals the fixture `tuning`.
  - "first note lands on the right string": the first non-rest note of guitar and bass in the fixture → after round-trip the note's `fret` is the same, and its sounding MIDI value equals `tuning[songsterrString] + fret`, comparing via `note.realValue`.
  - "time signature and tempo": the first measure's numerator/denominator equal the fixture's `signature`, and `score.tempo` equals `automations.tempo[0].bpm`.
  - "drums are percussion": `tracks[2].isPercussion === true`.
  - "unknown things are skipped, not thrown": a fixture copy with one beat missing `duration` and one note with `{ weirdFlag: true }` gives `skipped >= 1` and no throw.
  - "measure count": each track has `measures.length` bars.
- [ ] **Step 3:** `npx vitest run src/songsterr/convert.test.ts`. Expected: FAIL.
- [ ] **Step 4: Implement.**
  - Build the model with alphaTab's model classes (`Score`, `MasterBar`, `Track`, `Staff`, `Bar`, `Voice`, `Beat`, `Note`, `Automation`, `Tuplet`), then call `score.finish(settings)`.
  - Durations: map `[1,n]` to `Duration`, use `dots`, and use `tuplet` → `tupletNumerator/Denominator`.
  - Strings: alphaTab string = `stringCount - songsterrString` (verify with the test).
  - Effects: `tie` → `isTieDestination`; `dead` → `isDead`; `palmMute`; `hp` → `isHammerPullOrigin`; `slide`; `harmonic` → natural; `bend` → simple bend.
  - Anything else increments `skipped`.
- [ ] **Step 5:** Expected: PASS. Full suite green.
- [ ] **Step 6:** Commit `feat: songsterr to alphaTab converter`.

### Task 8: «Из Songsterr» on the song page

**Files:**
- Modify: `src/songs/SongPage.tsx`, `src/songs/SongPage.test.tsx`
- Create: `src/songsterr/importSongsterr.ts`

**Interfaces:**
- Consumes: Tasks 6–7, `importScoreFile(songId, bytes, 'songsterr', mapping, name)`, `matchTracks`, `ImportReview`.
- Produces: `importFromSongsterr(songId: string, meta: SongsterrMeta, mapping: TrackMapping[], fileName: string): Promise<{ skipped: number }>`. It fetches all importable tracks, converts them, exports, and imports.

- [ ] **Step 1: Write the failing tests** (mock the client and convert):
  - The button `Из Songsterr` with the song's `songsterr_url` set calls `fetchSongsterrMeta` with that URL and shows `ImportReview` rows with tuning names.
  - With no URL, the field `Ссылка на Songsterr` appears; on success the song is updated with `songsterr_url`.
  - `Импортировать` calls `importFromSongsterr`. A result `skipped: 2` shows `Часть приёмов игры не перенесена`.
  - When conversion throws, it shows `Партии не удалось перенести из Songsterr, загрузите файл`, and `updateSong` is not called with the URL.
  - A function error text is shown as is.
- [ ] **Step 2:** `npx vitest run src/songs`. Expected: FAIL.
- [ ] **Step 3: Implement.** Reuse the pending-import state shape of the file flow. The file name is `${title}.gp`.
- [ ] **Step 4:** Expected: PASS. Full suite green.
- [ ] **Step 5:** Commit `feat: import parts from Songsterr`.

### Task 9: Check page uses Songsterr tunings

**Files:**
- Modify: `src/check/CheckPage.tsx`, `src/check/CheckPage.test.tsx`

**Interfaces:** Consumes `fetchSongsterrMeta`, `metaSummary`, `importFromSongsterr`, `matchTracks`, `assignmentsFor`.

- [ ] **Step 1: Write the failing tests.**
  - A valid link leads to a meta fetch, `ImportReview` with Songsterr tracks, and a verdict computed from `assignmentsFor(metaSummary)`. Title and artist are prefilled from the meta.
  - When the function errors, the existing manual tuning inputs remain. Keep the existing manual-flow test and make it mock a rejected meta.
  - Save creates the song with `songsterr_url`, then `importFromSongsterr`. If import throws, it shows `Партии не удалось перенести, загрузите файл`, and the retry calls `importFromSongsterr` with the same song id without `createSong` again.
- [ ] **Step 2:** `npx vitest run src/check`. Expected: FAIL.
- [ ] **Step 3: Implement.** Fetch the meta when `ref?.songId` changes (debounce not needed).
- [ ] **Step 4:** Expected: PASS. Full suite green, plus `npm run build`.
- [ ] **Step 5:** Commit `feat: check page reads tunings from Songsterr`.

### Task 10: Rollout

- [ ] **Step 1:** Count the songs whose notes match the duration pattern through the owner's logged-in session (REST, as in the import). Expected: 27.
- [ ] **Step 2:** Ask the owner to run `npx supabase db push --remote` and `npx supabase functions deploy songsterr`. Wait.
- [ ] **Step 3:** Re-count. Expected: 27 songs with `duration_sec`, 0 notes matching. Then push `main` and wait for the Pages deploy (the bundle hash changes in the site HTML via curl).
- [ ] **Step 4: Insert the Бульдог blocks** with `set_setlist_items`. Compute the boundaries as in the spec: the song boundary closest to 1/3 and 2/3 of the total duration, order unchanged.
- [ ] **Step 5: Verify on the live site in the browser.**
  - The setlist shows the total and 3 block sums.
  - Concert mode shows the block name.
  - Song page → `Из Songsterr` on a song with a Songsterr link imports parts that render as tabs.
