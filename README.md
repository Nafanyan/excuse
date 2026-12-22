# Excuse

Приложение группы Excuse: песни с текстами и партиями (ноты и табы), проверка песни по пределам строя, программы концертов с прокруткой партий и работой без интернета.

Сайт статический (GitHub Pages), данные в Supabase. Дизайн: `docs/superpowers/specs/2026-12-16-excuse-band-app-design.md`.

## Запуск в интернете (один раз)

1. **Supabase.** Создайте бесплатный проект на supabase.com.
   - Authentication → Sign In / Providers: оставьте включёнными *Allow new users to sign up* и *Confirm email*. Зарегистрироваться всё равно смогут только те, чью почту админ добавил на странице «Группа»: остальных отклоняет база.
   - Authentication → URL Configuration: *Site URL* = адрес сайта, например `https://<логин>.github.io/excuse/`; добавьте его же в *Redirect URLs*.
   - (необязательно) Google: включите провайдер Google, вставьте Client ID и Secret из Google Cloud Console. Войти через Google сможет только тот, чья почта уже добавлена.
2. **База и функции** (с компьютера, где лежит этот репозиторий):
   ```bash
   npx supabase login
   npx supabase link --project-ref <ref проекта: 20 букв из адреса https://<ref>.supabase.co>
   npx supabase db push --remote
   npx supabase functions deploy invite-member --remote
   ```
3. **GitHub.** Создайте репозиторий `excuse`, запушьте код.
   - Settings → Secrets and variables → Actions: добавьте `VITE_SUPABASE_URL` и `VITE_SUPABASE_ANON_KEY` (Project Settings → API в Supabase).
   - Settings → Pages → Source: *GitHub Actions*.
   - Каждый пуш в `main` собирает и публикует сайт. Раз в неделю workflow `keepalive` обращается к Supabase, чтобы бесплатный проект не засыпал.
4. **Первый админ.** Сначала выложите схему (`npx supabase db push --remote`). Затем в Supabase → Authentication → Users → *Invite user* пригласите себя и выполните в SQL Editor:
   ```sql
   insert into public.profiles (id, role, active)
   select id, 'admin', true from auth.users where email = 'ваша@почта'
   on conflict (id) do update set role = 'admin', active = true;
   ```
   Дальше участников добавляете на странице «Группа»: человек открывает «Регистрация» на сайте, получает письмо и придумывает пароль.

## Разработка

Нужны Node 22+ и Docker.

```bash
npm install
npx supabase start          # локальная база, первый раз качает образы
node scripts/dev-seed.mjs > .env.local && echo VITE_BASE=/excuse/ >> .env.local
npm run dev                 # http://localhost:5173/excuse/
```

`scripts/dev-seed.mjs` создаёт локального тестового админа `admin@excuse.test` (пароль в скрипте) с гитарой и басом.

Тесты:

```bash
npx vitest run              # юнит-тесты
npm run test:int            # интеграционные, против локального Supabase
npx supabase test db        # права доступа (pgTAP)
```

## Как устроено

- `src/tuning` — строи и проверка «подходит / сдвинуть на N полутонов».
- `src/score` — чтение Guitar Pro / MusicXML, экспорт GP7, отрисовка (alphaTab).
- `src/data` — работа с Supabase; чтения идут через кэш `src/offline` и доступны без сети.
- `src/concert` — концертный экран.
- `supabase/migrations` — схема и права, `supabase/functions/invite-member` — удаление участников.

## Songsterr

Songsterr отвечает отказом (403) на автоматические запросы, поэтому партии оттуда не подтягиваются. Сейчас ссылка на Songsterr сохраняется у песни, а строй для проверки выбирается вручную, как он указан на странице Songsterr. Партии загружаются файлом Guitar Pro.
