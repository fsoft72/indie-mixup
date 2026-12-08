# CHANGES

## 2026-12-08 - LiWE3 update (cf-liwe3-ng 36fafdf)

- Updated `liwe3/`, `scripts/`, `work/agents`, `work/templates`, the standard `work/modules` JSON, `.agents`, `.githooks` and the shared docs from cf-liwe3-ng `master` (`36fafdf`): `tags` module ported to flow2code (new frontend package), `system` config overrides from the admin UI, `user` registration, OAuth provider enable, login domain choice and configurable `Login` texts, `upload` HTTP Range support, euro formatters, new DataGrid look, `routeGet` JSON query decoding, `rt.sh --stage`.
- Removed the 22 old `tags` files (hand written methods, tests and docs) deleted upstream. `liwe3/modules/indiegame` (module of this app kept under `liwe3/modules`) is untouched: it is not in cf-liwe3-ng, so it is never in the manifest and the update never deletes it.
- New `scripts/data/liwe3-update.manifest` (files installed by the update and source commit): keep it committed, from the next update the files removed upstream are deleted automatically.
- `pnpm check` now passes. Fixes: `routes-audit.test.ts` flagged `indiegame` although all its routes have a gate (fixed upstream in `36fafdf`); `app/backend` and `indiegame/frontend` had `"test": "vitest"` (watch mode, fails with no test files), now `vitest run --passWithNoTests` like the other packages; the root `build` script no longer uses `--parallel`, which ignored the dependency order (`TS6305`, `dist` of `@backend/liwe3` not built yet).
- The build needs `app/frontend/.env` (git ignored, missing in this checkout): create it from `app/frontend/.env.example`, the theme reads `PUBLIC_PROJECT_KEY` from it.

## 2026-11-13

### app: share image (Open Graph)

- `app/frontend/src/app.html`: `og:*` and `twitter:card=summary_large_image` meta tags with `https://indiemixup.org/power.webp` (1280x720) as the share image, plus title, description and url. They are static because the app is a SPA (`ssr = false`) and social crawlers do not run JavaScript.

### app: poster for the hero video

- `assets/power.webp` (20 KB) copied to `app/frontend/static/power.webp` and used as the `poster` of the hero video: it is shown from the first paint, during the 2 second delay, and if the video fails to load. Served as a static asset (no worker call).

### app: lighter hero video, delayed load and sound button

- The hero video was re-encoded (H.264 720p, crf 29, AAC 96k stereo, `faststart`): 43 MB to 4.3 MB, audio kept. Uploaded to R2 as `system|site|indiemixup-hero.mp4` (new key because uploads are cached as immutable); the old `indiemixup.mp4` object was deleted.
- The video starts loading 2 seconds after the page is shown (`HERO_VIDEO_DELAY_MS`, `preload="none"` until then), to keep it out of the first paint.
- New icon-only round sound button over the video (browsers allow sound only after a click). New `volume` and `volume-off` icons in the indiegame `Icon` component.

### app: hero video served from R2

- `assets/indiemixup.mp4` uploaded to the prod bucket as `system|site|indiemixup.mp4` (`wrangler r2 object put ... --remote`). The file itself is not committed.
- Home hero: the YouTube iframe is replaced by a muted, looping, autoplaying `<video>` pointing to `/api/upload/get?key=site|indiemixup.mp4`. No zoom or crop (`object-fit: cover`).
- `upload_get` (inside its `f2c` block) now honours `Range` requests (206, `Content-Range`, `Accept-Ranges`): Safari and iOS do not play video without it. Tests in `serve-headers.test.ts`.
- Local dev needs the same object in the local R2 to show the video.

### app: production setup for indiemixup.org

- `app/backend/wrangler.jsonc` `env.prod`: real D1 (`indie-mixup-prod`), KV and R2 (`indie-mixup-bucket-prod`, binding `UPLOAD_BUCKET`) ids, `ALLOWED_ORIGINS` and custom domains `indiemixup.org` and `www.indiemixup.org`.
- The prod D1 schema was created from the local schema (there is no `drizzle` migrations folder, so `migrations:*` scripts do not work).
- `deploy:stage` / `deploy:prod` filtered a non-existent package (`indie-mixup-frontend`), so the frontend was never rebuilt: now `app-frontend`. `deploy:prod` builds with `PUBLIC_LIWE_SERVER=https://indiemixup.org` (the local `.env` points to localhost).
- Deployed to production (`indie-mixup-prod`, custom domains `indiemixup.org` and `www.indiemixup.org`, 2026-11-13).
- Prod secrets are set with `wrangler secret bulk` from `app/backend/.dev.vars.prod` (git-ignored).

### app: YouTube video in the home hero

- The decorative sun/grid circle on the right of the hero in `app/frontend/src/routes/+page.svelte` is replaced by a 16:9 YouTube embed (`LTFE68Sc1BQ`) served from `youtube-nocookie.com` (privacy-enhanced mode, no cookies until play). The video is now shown on mobile too, below the text. It autoplays muted in a loop, without controls (`controls=0`, `pointer-events: none`) and is scaled 1.18x inside the clipped frame to crop the YouTube title bar.

### app: admin pages for users, roles and games

- New app pages `/admin/users` (`UsersList`, needs `user.list`), `/admin/roles` (`UserRolesAdmin`, needs `user.role.manage`) and `/admin/games` (search and paginated list of the visible games with Hide, list of the hidden games with Restore, needs `indiegame.moderate` / `system.admin`). No backend change: the games page uses `indiegame_list`, `indiegame_admin_reports` and `indiegame_admin_hide`.
- Nav links `Games`, `Users` and `Roles` in the layout, shown only with the matching permission.

### user module: enable / disable OAuth providers

- New endpoint `POST /api/user/oauth/provider/enable` (`user_oauth_provider_enable`, permission `user.oauth.manage`) in `work/modules/user.json`, regenerated with flow2code. Params `id`, `enabled`; returns the provider without the secret. Tests in `liwe3/modules/user/backend/tests/user-oauth-provider-enable.test.ts`. Documented in `liwe3/modules/user/docs/oauth.md`.
- New component `OAuthProvidersAdmin` in `liwe3/modules/user/frontend/src/components` (list, add / edit credentials, enable / disable with the grid checkbox, delete). Needs `user.oauth.manage`.
- New app page `/admin/providers` (and a `Providers` nav link for `user.oauth.manage` / `system.admin`) that shows the component and the GitHub callback URL to register.
- `OAuthProvidersAdmin`: the provider field of the add modal is now a searchable `SmartSelect` (GitHub, Google). Permission checks use `has_perm` (also in `/admin/providers` and in the nav link of the layout).
- `app.css`: solid `.liwe3-btn` variants other than primary (secondary, danger, accent, ...) had dark text on the dark site background (modal close X and Cancel were invisible). They now use the site text color, danger uses the error color.
- New hidden app page `/login/admin` (not linked in the menu): password login with the `Login` component of `user`, used to enter as the system admin (the public `/login` has only GitHub). On success it goes to `/admin/providers`. The form is restyled with `:global` rules in the page (stacked fields, site buttons, dead "Forgot password" link hidden).

### indiegame module (catalog, remixes, reports, rankings)

- New module definition `work/modules/indiegame.json` (17 endpoints, 12 types, permission `indiegame.moderate`, 3 events) and generated scaffolding in `liwe3/modules/indiegame/{backend,frontend}`.
- Generated method functions: `indiegame_list`, `indiegame_get`, `indiegame_track`, `indiegame_ranking_games`, `indiegame_ranking_developers`, `indiegame_developer_get`, `indiegame_add`, `indiegame_del`, `indiegame_mine`, `indiegame_report`, `indiegame_remix_report`, `indiegame_remix_inbox`, `indiegame_remix_answer`, `indiegame_admin_reports`, `indiegame_admin_hide`, `indiegame_admin_remix_decide`, `indiegame_admin_report_close`.
- Module wired into `app/backend/src/index.ts` (after `tags`) and into `app/backend/package.json`, `app/frontend/package.json`, `tsconfig.backend.json` via `work/scripts/sync_modules.py --frontend`.
- Logic of all 17 endpoints, in `liwe3/modules/indiegame/backend/src/lib/` (called from the `f2c` blocks of the methods):
  - `repo.ts`, `time.ts`, `visitor.ts`, `lineage.ts`: repo url parsing, UTC windows (`all`, `30d`, `7d`, `1d`), anonymous visitor hash and deterministic ids, remix chain and cycle check.
  - `github.ts`: a game repo must be a public personal repo of the publisher (GitHub numeric owner id equals the id linked to the login). Organization repos are not accepted. Optional `GITHUB_API_TOKEN` secret raises the GitHub rate limit.
  - `games.ts`, `game-add.ts`: catalog, game page (ancestors and direct remixes), create, edit, soft delete.
  - `track.ts`: one view or download per visitor, game, kind and UTC day. Visitor = cookie `ig_vid`, else IP hash. Salt = `VISITOR_SALT`, else `SITE_SECRET`.
  - `ranking.ts`: four rankings with four windows, KV cache of 5 minutes, developer profile.
  - `remix.ts`: "Is this a remix of your game?" reports, answer of the owner, decision of a moderator, notification through `notifier.call.create`.
  - `moderation.ts`: "Report" button, moderation queue, hide or show a game (purges the cached rankings), close a report.
- 104 Vitest tests in `liwe3/modules/indiegame/backend/tests/` run on a real in-memory SQLite database.

### user module

- New call event `user.call.user.oauth_link` (listener in `listeners.ts`, 3 tests). Details in `USER-NEW.md`.
- Removed a duplicate `isNull` import in `methods/user-email-resend.ts` (template drift after regeneration).

### Frontend and app wiring

- `@frontend-modules/indiegame`: `GameCard`, `GameGrid`, `LineageBar`, `RankingTable`, `ReportBox`, `RemixReportBox`, `RemixInbox`, `AdminQueue`, texts in `texts.ts` (ready to translate) and helpers in `utils.ts`.
- App routes in `app/frontend/src/routes`: catalog `/`, `/games/[id]`, `/rankings`, `/developers/[id]`, `/login` (GitHub), `/login/callback`, `/submit`, `/my-games`, `/admin`. The form of `/submit` and `/my-games` is `app/frontend/src/lib/GameForm.svelte` (`FormCreator` + `Upload`).
- `app/frontend/src/routes/+layout.svelte` sets the API base url from `PUBLIC_LIWE_SERVER` and registers the `text`, `textarea` and `checkbox` field types.
- `app/backend/src/index.ts` now registers the `upload` (screenshots and gallery) and `notifier` (remix report notifications) modules too.
- `system.admin` counts as a moderator (it already passes the route gate).
- To log in with GitHub an admin must add the `github` OAuth provider (`POST /api/user/oauth/provider/add`).

### Review fixes

- Author names never fall back to the username when it is an email (GitHub accounts without a profile name show `Developer`).
- Cookie forging: one IP can add at most 10 distinct visitors per game, kind and UTC day (KV counter, only when the IP is known).
- Deleting a game frees its repo id, so the same repo can be published again.
- Moderators now also see and decide remix reports the owner never answered (`pending`), and a moderator decision overrides a link the owner declared meanwhile.
- The moderation queue lists the hidden games (`hidden_games` in `IndieAdminReports`, new field in `work/modules/indiegame.json`) and the admin page can show them again.
- Screenshots and gallery accept only files of the upload module (`/api/upload/get?key=...`), never external urls.
- Counters of a page of games are read in chunks of 50 ids (D1 allows 100 bound parameters per query).

### Cyberpunk dark UI

- Brand `cyberpunk` for the LiWE3 theme (docs/THEME.md): `app/frontend/static/theme-extra/indie-mixup.css` overrides only the seeds (OKLCH), the radius and font scales of the dark variant and adds the `--im-*` site tokens, built from semantic tokens only. It is loaded with `<ThemeProvider extras>`; `app.html` forces `data-theme="dark" data-brand="cyberpunk"` (anti-FOUC) and the site is dark only.
- `app/frontend/src/app.css`: site styles (background grid and scanlines, headings, `.im-panel`, `.im-chip`, field labels) on top of the theme classes `liwe3-btn`, `liwe3-input`, `liwe3-alert--*`.
- Fonts Orbitron (headings) and Exo 2 (text) are self-hosted in `app/frontend/static/fonts/` (latin subset, SIL OFL 1.1): no request goes to Google.
- Redesigned: header and footer, catalog hero and cards, game page (gallery, HUD panel with the Download call to action, remix trail), rankings (tabs, windows, podium), developer page, login, submit and my-games forms (numbered sections, Publish button at the end through `FormCreator.handleSubmit`), moderation lists. New set of SVG icons (`Icon.svelte`).
- `static/theme/*.css` is generated: run `pnpm build:theme` (root) before `pnpm dev` or a deploy.
