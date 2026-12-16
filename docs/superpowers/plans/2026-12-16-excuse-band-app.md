# Excuse Band App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A closed web app for the band Excuse: song library with parts (notation/tabs), Songsterr and Guitar Pro import, tuning-range check, and offline concert setlists with auto-scrolling parts.

**Architecture:** Static React SPA on GitHub Pages (HashRouter) talking directly to Supabase (Postgres + RLS, Auth, Storage, Edge Functions). Scores are parsed, rendered, played (muted, for cursor scrolling) and exported to GP7 in the browser with alphaTab. Songsterr data is fetched through an Edge Function (CORS proxy) and converted to an alphaTab `Score` in the browser, then stored as a GP7 file like any upload. Offline: service worker (vite-plugin-pwa) + IndexedDB mirror of song/setlist rows and cached part files.

**Tech Stack:** Vite, React 18, TypeScript (strict), react-router (HashRouter), Vitest + Testing Library, `@supabase/supabase-js` v2, Supabase CLI (local dev needs Docker), pgTAP (`supabase test db`), Deno (Edge Functions, `deno test`), `@coderline/alphatab` (+ its Vite plugin), `vite-plugin-pwa`, `idb-keyval`, `@dnd-kit/sortable`.

**Spec:** `docs/superpowers/specs/2026-12-16-excuse-band-app-design.md` — read it before any task.

## Global Constraints

- UI language: Russian. Status labels exactly: `Предложена`, `Учим`, `В репертуаре`, `Отложена` (DB enum values: `proposed`, `learning`, `repertoire`, `shelved`).
- Hosting: GitHub Pages; routing via `HashRouter`; Vite `base` from `VITE_BASE` (default `/excuse/`).
- Supabase free tier. Public sign-ups disabled; only admin-invited users can sign in (email+password, Google).
- Roles: `admin`, `member`. All members CRUD songs/tags/parts/setlists; only admin manages members.
- Nothing is readable without authentication (all tables and the `parts` storage bucket behind RLS).
- Tuning = `number[]` of MIDI pitches, one per string, order-independent everywhere in our code.
- Tuning check compares only lowest and highest string; song shift applies to all instruments at once; pick allowed shift with smallest |k|.
- Playback for scrolling is always muted; speed range 50–150%; tempo from the file's tempo automations, song `bpm` field only displayed / used when file has none.
- Offline: opening a setlist or song while online caches it automatically; no manual "save offline" button.
- Part edits happen outside the app: download `.gp`, upload new version; old versions kept and restorable.
- Commit after every task, Conventional Commits.

## Review Focus

1. Songsterr link that is malformed, points to a deleted song, or has no fretted tracks → clear Russian error / "nothing to check", never a crash or a false "✅ подходит". (Tests in Tasks 10, 12.)
2. An instrument whose member never filled in its range → skipped in the check with a warning, not counted as a blocker. (Test in Task 3.)
3. Score has more fretted tracks than instruments (or a keys/drums-only file) → extra tracks become parts without instrument and are excluded from the check. (Test in Task 8.)
4. Offline, a setlist song whose part file never got cached → visible "не скачано" marker on the setlist and a text/lyrics fallback on the concert screen, not a blank page. (Tests in Tasks 14, 15.)
5. Corrupt or non-score upload (`.pdf`, truncated `.gp`) → error message, nothing written to Storage or DB. (Test in Task 8.)

---

### Task 1: Project scaffold and deploy

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/test/setup.ts`, `.github/workflows/deploy.yml`, `.gitignore`, `.env.example`
- Test: `src/App.test.tsx`

**Interfaces:**
- Produces: `App` with `HashRouter` and routes `/login`, `/songs`, `/songs/:id`, `/check`, `/setlists`, `/setlists/:id`, `/concert/:setlistId/:position`, `/group` (placeholder pages); `.env.example` with `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_BASE`.

- [ ] **Step 1:** `git init`; scaffold Vite React-TS; add Vitest (jsdom) + Testing Library; add `@coderline/alphatab` with its Vite plugin (`import { alphaTab } from '@coderline/alphatab/vite'`).
- [ ] **Step 2: Failing test** `renders login route at #/login`: render `<App/>` with `window.location.hash = '#/login'`, expect heading `Вход`.
- [ ] **Step 3:** Run `npx vitest run` → FAIL. Implement routes with placeholder pages. Run → PASS.
- [ ] **Step 4:** `deploy.yml`: on push to `main`, `npm ci && npm test -- --run && npm run build`, deploy `dist` with `actions/deploy-pages`. Secrets `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` passed as env to build.
- [ ] **Step 5:** `npm run build` succeeds. Commit `chore: scaffold app and pages deploy`.

### Task 2: Tuning names and presets

**Files:**
- Create: `src/tuning/tunings.ts`
- Test: `src/tuning/tunings.test.ts`

**Interfaces:**
- Produces:
  - `type Tuning = number[]`
  - `PRESETS: { name: string; tuning: Tuning; kind: 'guitar' | 'bass' }[]` — guitar 6-str: E std `[64,59,55,50,45,40]`, Eb std, D std `[62,57,53,48,43,38]`, C# std, C std `[60,55,51,46,41,36]`, B std `[59,54,50,45,40,35]`, Drop D `[64,59,55,50,45,38]`, Drop C# , Drop C `[62,57,53,48,43,36]`, Drop B; bass 4-str: E std `[43,38,33,28]`, Eb, D std `[41,36,31,26]`, Drop D, C std, B std.
  - `lowest(t: Tuning): number`, `highest(t: Tuning): number`
  - `shape(t: Tuning): number[]` — intervals between adjacent strings sorted ascending.
  - `tuningName(t: Tuning): string` — preset name if exact match, else a preset name + shift (e.g. `F# std`), else note names low→high (`C G C F A D`).
  - `shiftTuning(t: Tuning, k: number): Tuning`

- [ ] **Step 1: Failing tests:** `tuningName([62,57,53,48,43,38]) === 'D std'`; `tuningName([62,57,53,48,43,36]) === 'Drop C'`; `tuningName(shiftTuning(E_STD, 2)) === 'F# std'`; `tuningName([62,57,53,48,43,35])` returns note-name form `'B A# D# G# C D'` (non-preset shape); `shape(DROP_C)[0] === 7`, `shape(E_STD)[0] === 5`; `lowest`/`highest` ignore order.
- [ ] **Step 2:** Run → FAIL. Implement. Run `npx vitest run src/tuning` → PASS. Commit `feat: tuning presets and names`.

### Task 3: Tuning range check

**Files:**
- Create: `src/tuning/check.ts`
- Test: `src/tuning/check.test.ts`

**Interfaces:**
- Consumes: Task 2.
- Produces:
  ```ts
  interface TuningRange { low: Tuning; high: Tuning }
  interface CheckInstrument { id: string; label: string; stringCount: number; range: TuningRange | null }
  interface CheckTrack { index: number; name: string; tuning: Tuning }
  interface Assignment { track: CheckTrack; instrument: CheckInstrument }
  type Verdict =
    | { kind: 'fits' }
    | { kind: 'shift'; semitones: number }          // +up / -down
    | { kind: 'impossible'; blockers: { instrumentLabel: string; min: number | null; max: number | null }[] }
    | { kind: 'nothing-to-check' }
  type Warning =
    | { kind: 'no-range'; instrumentLabel: string }
    | { kind: 'shape-differs'; instrumentLabel: string; trackTuningName: string }
    | { kind: 'string-count'; instrumentLabel: string; track: number; instrument: number }
  function allowedShifts(t: Tuning, r: TuningRange): { min: number; max: number } | null
  function checkSong(assignments: Assignment[]): { verdict: Verdict; warnings: Warning[] }
  ```
- `allowedShifts`: `min = max(lowest(r.low)-lowest(t), highest(r.low)-highest(t))`, `max = min(lowest(r.high)-lowest(t), highest(r.high)-highest(t))`; `null` if `min > max`. `checkSong` intersects ranges of instruments with a range; result 0 ∈ range → fits, else the bound nearest 0 (range is contiguous, so no ties). Impossible → `blockers` lists every checked instrument with its own allowed shift range; an instrument whose own `allowedShifts` is `null` gets `min: null, max: null` (so blocker type is `{ instrumentLabel: string; min: number | null; max: number | null }`). Spec's "tie → down" rule can't trigger: the intersection is contiguous, so if 0 is outside it all candidates share a sign.

- [ ] **Step 1: Failing tests** (guitar range C std..E std, bass range D std..E std):
  - `fits: D std song` → `{kind:'fits'}`
  - `shift up: B std song` → `{kind:'shift', semitones: 1}`
  - `shift down: F# std (E std +2)` → `{kind:'shift', semitones: -2}`
  - `drop C fits with shape warning` → fits + `shape-differs`
  - `two guitars + bass all D std` → fits
  - `impossible: guitar1 D..E, guitar2 C..C# std, song E std` → `impossible` with 2 blockers, guitar1 `{min:-2,max:0}`, guitar2 `{min:-4,max:-3}`
  - `instrument without range is skipped`: guitar range null + bass ok → verdict from bass only, warning `no-range` (Review Focus 2)
  - `no assignments` → `nothing-to-check`
  - `7-string track on 6-string instrument` → `string-count` warning, verdict still computed.
- [ ] **Step 2:** Run → FAIL. Implement. Run → PASS. Commit `feat: tuning range check`.

### Task 4: Database schema, RLS, storage

**Files:**
- Create: `supabase/config.toml` (via `supabase init`; set `[auth] enable_signup = false`, enable Google provider placeholders), `supabase/migrations/0001_init.sql`, `supabase/tests/rls.test.sql`, `src/data/types.ts`

**Interfaces:**
- Produces tables (all `id uuid default gen_random_uuid()`, `created_at timestamptz default now()`):
  - `profiles(id uuid pk references auth.users, display_name text, role text check in ('admin','member') default 'member')` + trigger creating a profile on `auth.users` insert.
  - `instruments(member_id → profiles, kind text check in ('guitar','bass','keys','drums','vocals','other'), label text, string_count int, low_tuning int[] null, high_tuning int[] null)`
  - `songs(title, artist, songsterr_url, bpm int null, shift int default 0, status song_status default 'proposed', notes text, lyrics text, created_by → profiles default auth.uid(), updated_at)`; enum `song_status('proposed','learning','repertoire','shelved')`.
  - `tags(name text unique)`, `song_tags(song_id, tag_id, pk both)`.
  - `part_files(song_id, storage_path text, source text check in ('file','songsterr'), uploaded_by default auth.uid())`
  - `parts(song_id, label text, instrument_id null → instruments, current_version_id null)`; `part_versions(part_id, file_id → part_files, track_index int, tuning int[], uploaded_by default auth.uid())`.
  - `song_views(user_id default auth.uid(), song_id, viewed_at, pk both)`.
  - `setlists(name, date date null, created_by)`, `setlist_songs(setlist_id, song_id, position int, unique(setlist_id, position) deferrable initially deferred)`.
  - Function `is_admin() returns bool`.
  - RLS: every table `select/insert/update/delete` for `authenticated`; `profiles` update of `role` and delete only if `is_admin()`; `song_views` rows only own `user_id`. Storage bucket `parts` (private) with same authenticated policies.
  - `src/data/types.ts`: TS row types matching tables (hand-written or `supabase gen types typescript --local`).

- [ ] **Step 1: Failing pgTAP tests:** anon cannot select `songs`; authenticated member can insert/select `songs`; member cannot update another profile's `role`; admin can; member cannot read another user's `song_views`; anon cannot read from storage bucket `parts`.
- [ ] **Step 2:** `supabase start && supabase test db` → FAIL. Write migration. `supabase db reset && supabase test db` → PASS. Commit `feat: database schema with RLS`.

### Task 5: Auth, invites, members admin

**Files:**
- Create: `src/data/supabase.ts`, `src/auth/AuthProvider.tsx`, `src/auth/LoginPage.tsx`, `src/auth/RequireAuth.tsx`, `supabase/functions/invite-member/index.ts`, `supabase/functions/invite-member/index_test.ts`, `src/group/MembersAdmin.tsx`
- Test: `src/auth/LoginPage.test.tsx`

**Interfaces:**
- Produces: `supabase` client; `useAuth(): { user: User | null; profile: Profile | null; signOut(): Promise<void> }`; `<RequireAuth>` redirects to `/login`; Edge Function `POST /invite-member {email, displayName}` → `200 {userId}` | `403` if caller not admin | `400` bad email. Uses service role `auth.admin.inviteUserByEmail` with `redirectTo` = app URL `#/set-password`; `/set-password` route lets invitee set a password.

- [ ] **Step 1: Failing tests:** `LoginPage` with mocked client calls `signInWithPassword({email,password})` and shows `Неверная почта или пароль` on error; Google button calls `signInWithOAuth({provider:'google'})`. Deno: `invite-member rejects non-admin with 403`, `rejects invalid email with 400`.
- [ ] **Step 2:** Run → FAIL. Implement. Members admin page (visible only when `profile.role==='admin'`): list profiles, invite form, remove member. Run → PASS.
- [ ] **Step 3:** Document in `README.md`: create first admin by `update profiles set role='admin' where ...` after first invite from Supabase dashboard. Commit `feat: closed auth with admin invites`.

### Task 6: Group page — instruments and ranges

**Files:**
- Create: `src/data/group.ts`, `src/group/GroupPage.tsx`, `src/group/TuningPicker.tsx`
- Test: `src/group/TuningPicker.test.tsx`, `src/data/group.test.ts`

**Interfaces:**
- Consumes: Task 2 `PRESETS`, `tuningName`; Task 4 tables.
- Produces: `listInstruments(): Promise<Instrument[]>`, `saveInstrument(i: InstrumentInput): Promise<Instrument>`, `deleteInstrument(id)`; `toCheckInstrument(i: Instrument): CheckInstrument` (range null unless both tunings set); `<TuningPicker value onChange kind stringCount>` — preset select filtered by kind/string count plus "Вручную" per-string note inputs.

- [ ] **Step 1: Failing tests:** picker selecting `D std` emits `[62,57,53,48,43,38]`; manual mode edits one string; `toCheckInstrument` returns `range: null` when `high_tuning` missing; saving range with low higher than high is rejected with `Нижний предел выше верхнего`.
- [ ] **Step 2:** Run → FAIL. Implement; each member edits own instruments, admin edits all. Run → PASS. Commit `feat: band instruments with tuning ranges`.

### Task 7: Score loading and rendering

**Files:**
- Create: `src/score/loadScore.ts`, `src/score/ScoreView.tsx`, `src/score/fixtures.ts`
- Test: `src/score/loadScore.test.ts`

**Interfaces:**
- Produces:
  ```ts
  interface TrackSummary { index: number; name: string; kind: 'guitar'|'bass'|'keys'|'drums'|'vocals'|'other'; tuning: Tuning | null; stringCount: number }
  interface ScoreSummary { title: string; artist: string; bpm: number | null; tracks: TrackSummary[] }
  function parseScore(bytes: Uint8Array): alphaTab.model.Score   // throws ScoreParseError
  function summarize(score: alphaTab.model.Score): ScoreSummary
  function exportGp7(score: alphaTab.model.Score): Uint8Array
  function applyShift(score: alphaTab.model.Score, k: number): void // shifts every fretted staff's tuning by k; frets unchanged, pitches move
  <ScoreView score trackIndex mode: 'notation'|'tab'|'both' player?: PlayerOptions />
  ```
  `fixtures.ts`: `makeFixtureGp(alphaTex: string): Uint8Array` — builds test scores from alphaTex via `AlphaTexImporter` + `Gp7Exporter` (no binary fixtures in repo).
- Kind detection from GM program / percussion flag / string count (≤5 strings & tuning lowest < 40 → bass).

- [ ] **Step 1: Failing tests:** fixture with 2 guitar tracks (D std) + bass → `summarize` gives 3 tracks, kinds `guitar,guitar,bass`, tunings as given, bpm from `\tempo 140`; `exportGp7` → `parseScore` roundtrip keeps track count and first note fret; `applyShift(score, 1)` raises tuning by 1 and keeps fret numbers; `parseScore(new TextEncoder().encode('%PDF-1.4'))` throws `ScoreParseError`.
- [ ] **Step 2:** Run → FAIL. Implement (`ScoreLoader.loadScoreFromBytes`, `exporter.Gp7Exporter`; `ScoreView` sets `display.staveProfile` Score/Tab/Default and `renderTracks([track])`). Run → PASS. Commit `feat: score parsing, export and view`.

### Task 8: Song library and file import

**Files:**
- Create: `src/data/songs.ts`, `src/data/parts.ts`, `src/songs/SongListPage.tsx`, `src/songs/SongPage.tsx`, `src/songs/ImportReview.tsx`, `src/songs/matchTracks.ts`, `src/songs/StatusBadge.tsx`
- Test: `src/songs/matchTracks.test.ts`, `src/data/parts.test.ts`, `src/songs/SongListPage.test.tsx`

**Interfaces:**
- Consumes: Tasks 3, 6, 7.
- Produces:
  - `matchTracks(tracks: TrackSummary[], instruments: Instrument[]): { trackIndex: number; instrumentId: string | null }[]` — fretted tracks matched by kind in order; leftovers `null`.
  - `listSongs(filter: { status?: SongStatus; tagId?: string; createdBy?: string }): Promise<SongListItem[]>` where `SongListItem` includes `isNew: boolean` (no `song_views` row or `viewed_at < updated_at`).
  - `markViewed(songId)`, `createSong(input)`, `updateSong(id, patch)`, `setTags(songId, names: string[])`.
  - `importScoreFile(songId, file: File | Uint8Array, source: 'file'|'songsterr', mapping): Promise<Part[]>` — parse first (fail ⇒ nothing uploaded), upload to `parts/{songId}/{uuid}.gp`, create `part_files`, one `parts`+`part_versions` per track.
  - `uploadNewVersion(partId, file)`, `restoreVersion(partId, versionId)`, `downloadPart(partId): Promise<Blob>`.

- [ ] **Step 1: Failing tests:** `matchTracks` with tracks `[guitar, guitar, guitar, bass, drums]` and instruments `[guitar A, guitar B, bass]` → third guitar and drums map to `null` (Review Focus 3); `importScoreFile` with `%PDF` bytes rejects and never calls storage upload (Review Focus 5, mocked client); list page filters by status `Учим` and shows a dot for `isNew`.
- [ ] **Step 2:** Run → FAIL. Implement. Song page: header with tuning name of song (after `shift`), status select, tags input, lyrics (monospace, editable, `.txt` upload), notes, parts list with mode switch, "Скачать .gp", "Загрузить новую версию", version history with restore. `ImportReview` shows tracks, editable instrument mapping, and the `checkSong` verdict. Run → PASS. Commit `feat: song library and score file import`.

### Task 9: Songsterr discovery spike

**Files:**
- Create: `supabase/functions/songsterr/README.md`, `supabase/functions/songsterr/fixtures/*.json`

- [ ] **Step 1:** For 3 public songs (one standard tuning, one drop tuning, one with tempo changes) find via browser devtools the JSON endpoints songsterr.com uses for song meta (title, artist, tracks, per-track tuning) and per-track note data. Record URL patterns and needed headers in README.
- [ ] **Step 2:** Save raw responses as fixtures. Note the meaning of fields needed for conversion: measures, voices, beats, durations, notes (string, fret), ties, rests, tempo automations, time signatures. Commit `docs: songsterr data format notes and fixtures`.

### Task 10: Songsterr proxy Edge Function

**Files:**
- Create: `supabase/functions/songsterr/index.ts`, `supabase/functions/songsterr/parse.ts`, `supabase/functions/songsterr/parse_test.ts`

**Interfaces:**
- Consumes: Task 9 endpoints/fixtures.
- Produces: `parseSongsterrUrl(url: string): { songId: number } | null` (accepts `https://www.songsterr.com/a/wsa/<slug>-tab-s<id>` with optional `t<n>` suffix and query); function `POST /songsterr {url}` (auth required) → `200 SongsterrSong` | `400 {error:'Ссылка не похожа на Songsterr'}` | `404 {error:'Песня не найдена на Songsterr'}` | `502` upstream error.
  ```ts
  interface SongsterrSong { songId: number; title: string; artist: string; tracks: { index: number; name: string; instrumentId: number; isBass: boolean; isDrums: boolean; tuning: number[] | null; data: unknown }[] }
  ```
- [ ] **Step 1: Failing tests:** URL parser cases (with/without `t2`, query string, `songsterr.com` without `www`, garbage → null); handler with stubbed `fetch` returning fixtures → tracks with tunings; upstream 404 → our 404 (Review Focus 1).
- [ ] **Step 2:** `deno test supabase/functions/songsterr` → FAIL. Implement. → PASS. Commit `feat: songsterr proxy function`.

### Task 11: Songsterr → alphaTab conversion

**Files:**
- Create: `src/songsterr/toScore.ts`, `src/songsterr/toScore.test.ts`, copy fixtures to `src/songsterr/fixtures/`

**Interfaces:**
- Consumes: `SongsterrSong` (Task 10), alphaTab model.
- Produces: `songsterrToScore(song: SongsterrSong): alphaTab.model.Score` — one track per Songsterr track, staff tuning from `tuning`, bars/voices/beats/notes with frets, rests, ties, time signatures, tempo automations; unsupported techniques ignored. Result must pass `exportGp7` → `parseScore` roundtrip.

- [ ] **Step 1: Failing tests (per fixture):** track count and names equal; tunings equal; bar count equals; first 2 bars' notes (string, fret, duration) equal values read from fixture; tempo-change fixture produces ≥2 tempo automations; roundtrip through `exportGp7`/`parseScore` succeeds.
- [ ] **Step 2:** Run → FAIL. Implement. Run → PASS. Commit `feat: convert songsterr tabs to alphaTab score`.

### Task 12: Check page (link or file → verdict → save)

**Files:**
- Create: `src/check/CheckPage.tsx`, `src/check/VerdictCard.tsx`
- Test: `src/check/VerdictCard.test.tsx`, `src/check/CheckPage.test.tsx`

**Interfaces:**
- Consumes: Tasks 3, 6, 7, 8, 10, 11.
- Flow: paste Songsterr link (calls function) or drop file → `summarize` → `matchTracks` → `checkSong` → `VerdictCard` → "Сохранить в библиотеку" creates song `proposed`, imports parts (Songsterr: `songsterrToScore` → `exportGp7` → `importScoreFile(..., 'songsterr')`). If conversion throws, save song with metadata/tunings only and show `Партии не удалось перенести, загрузите файл` (spec).
- Copy: fits `✅ Подходит: песня в {name}, это в ваших пределах`; shift `⬆️ Поднять на {k} полутон(а/ов)` / `⬇️ Опустить на {k} …` with resulting tuning name; impossible `❌ Не влезает` + per-blocker line; nothing-to-check `Нет гитарных и басовых партий для проверки`.

- [ ] **Step 1: Failing tests:** card text for each verdict kind incl. Russian plural (1 полутон, 2 полутона, 5 полутонов); `nothing-to-check` for a drums-only Songsterr song (Review Focus 1); conversion failure still saves song and shows the message.
- [ ] **Step 2:** Run → FAIL. Implement. Run → PASS. Commit `feat: song check page`.

### Task 13: Setlists

**Files:**
- Create: `src/data/setlists.ts`, `src/setlists/SetlistsPage.tsx`, `src/setlists/SetlistPage.tsx`
- Test: `src/data/setlists.test.ts`

**Interfaces:**
- Produces: `listSetlists()`, `getSetlist(id): Promise<{ setlist; songs: SongListItem[] }>`, `createSetlist({name,date})`, `setSetlistSongs(id, songIds: string[])` (rewrites positions 0..n-1 in one RPC/transaction).
- [ ] **Step 1: Failing test:** `setSetlistSongs` sends positions in given order and handles reordering two songs without unique-constraint error (deferred constraint).
- [ ] **Step 2:** Run → FAIL. Implement; drag-and-drop with `@dnd-kit/sortable`; non-`repertoire` songs shown with a muted badge. Run → PASS. Commit `feat: setlists`.

### Task 14: Offline cache

**Files:**
- Create: `src/offline/cache.ts`, `src/offline/useOfflineStatus.ts`; Modify: `vite.config.ts` (vite-plugin-pwa), data modules in `src/data/*` to read through cache.
- Test: `src/offline/cache.test.ts`

**Interfaces:**
- Produces: `cacheSetlist(setlistId): Promise<CacheReport>` (rows → IndexedDB, part files → Cache Storage `parts-v1`, soundfont + alphaTab fonts precached by service worker); `cacheSong(songId)`; `readCached<T>(key)`; `CacheReport = { total: number; cached: number; missing: { songId: string; partId: string }[] }`; `useOfflineStatus(setlistId): CacheReport | null`. Data reads: network first, fall back to IndexedDB when offline/failed.
- Opening a setlist page or a song page online triggers `cacheSetlist` / `cacheSong` automatically.
- Install prompt banner: `Добавьте на экран «Домой», чтобы программа точно открылась без интернета` (dismissible, iOS/Android).

- [ ] **Step 1: Failing tests (fake-indexeddb + mocked fetch):** after `cacheSetlist`, offline `getSetlist` returns same songs; one failing part download → report `missing` contains it and setlist UI shows `не скачано` on that song (Review Focus 4).
- [ ] **Step 2:** Run → FAIL. Implement. Run → PASS. Manual check: `npm run build && npx vite preview`, open setlist, go offline in devtools, reload → setlist and songs open. Commit `feat: automatic offline caching`.

### Task 15: Concert screen

**Files:**
- Create: `src/concert/ConcertPage.tsx`, `src/concert/usePartPreference.ts`, `src/concert/LyricsScroller.tsx`, `src/concert/useWakeLock.ts`
- Test: `src/concert/usePartPreference.test.ts`, `src/concert/ConcertPage.test.tsx`

**Interfaces:**
- Consumes: Tasks 7, 13, 14.
- Produces: `usePartPreference()` → `{ preferred: { instrumentId?: string; lyrics?: boolean }, set }` in `localStorage`; `pickPart(parts, preferred)` → preferred instrument's part, else `lyrics` if chosen, else first part.
- Screen per spec sketch: header `{pos}/{total} {title} {tuningName} {bpm}bpm`; part tabs; mode notation/tab/both; `ScoreView` with player enabled, `masterVolume = 0`, cursor + `ScrollMode.Continuous`, `playbackSpeed` slider 0.5–1.5; prev/next buttons + horizontal swipe; `LyricsScroller` with manual speed; dark theme, large type; screen wake lock while playing (no-op if unsupported).

- [ ] **Step 1: Failing tests:** `pickPart` with preference bass and a song without bass → first part; preference persists across songs; offline song whose part is missing renders lyrics fallback and `Партия не скачана` (Review Focus 4); next button navigates to `/concert/:id/{pos+1}`, disabled on last.
- [ ] **Step 2:** Run → FAIL. Implement. Run → PASS. Manual check on phone-size and tablet-size viewport. Commit `feat: concert mode`.

### Task 16: Keep-alive and setup docs

**Files:**
- Create: `.github/workflows/keepalive.yml`; Modify: `README.md`

- [ ] **Step 1:** Weekly cron (`0 6 * * 1`) `curl` of `$SUPABASE_URL/rest/v1/tags?select=id&limit=1` with anon key; fails the job on non-2xx.
- [ ] **Step 2:** README: create Supabase project, disable sign-ups, Google OAuth setup, `supabase db push`, `supabase functions deploy invite-member songsterr`, GitHub secrets, Pages enable, first admin. Commit `chore: keepalive and setup docs`.
