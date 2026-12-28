# Project: Heirloomy (photo description app)

A subscription app where users take a photo and describe it by typing or by
speaking (voice is transcribed to text). Clients: iOS, Android, and a website,
all sharing one account and one subscription.

Product name: **Heirloomy**. Tagline: "The stories behind the things we
keep, told in the voices of the people who kept them." Focus: family heirlooms,
even the simplest possessions, and hearing relatives tell their provenance in
their own voices. The site name and tagline live in
`apps/web/src/app/album-header.tsx`; the app name is in `apps/mobile/app.json`.

## Stack

- Monorepo (pnpm workspaces)
  - `apps/mobile`: Expo (React Native), TypeScript
  - `apps/web`: Next.js (App Router), TypeScript
  - `packages/shared`: shared types, Supabase client, validation schemas
- Backend: Supabase (Auth, Postgres, Storage, Edge Functions)
- Subscriptions: RevenueCat as the source of truth for entitlements
  - Mobile: Apple/Google in-app purchase. Web: Stripe (via RevenueCat).
- Speech-to-text: Deepgram Nova-3, pre-recorded endpoint (one request per
  clip, no streaming), called only from an Edge Function. API key is the
  Edge Function secret `DEEPGRAM_API_KEY`.

## Data model

`entries`
- `id` uuid, primary key
- `user_id` uuid, references auth.users
- `image_path` text (path in the private storage bucket)
- `description` text
- `source` text, either `typed` or `voice`
- `created_at` timestamptz
- `title`, `original_owner`, `era`, `origin` text, optional (null when
  empty; title up to 80 characters, the others 120). Labels and checks in
  shared `entry-info.ts`.
- `search_tsv` generated full-text index over the title, description and
  details (search; replaced `description_tsv`)

`entry_recordings` (every voice take saved with an entry)
- `id` uuid, primary key
- `entry_id` uuid, references entries (deleted with the entry)
- `user_id` uuid, references auth.users
- `audio_path` text (path in the private `entry-audio` bucket:
  `<user_id>/<entry_id>/<file>.m4a`)
- `duration_ms` integer, `position` integer (playback order), `created_at`
- `speaker` text, optional (up to 80): who is telling it. The only column
  users may update (column grant + RLS). Search matches speaker names too.
- `added_by` uuid (who recorded it; defaults to the caller) and
  `transcript` text (up to 2000, family memories only). A row with
  `added_by` <> `user_id` is a relative's "family memory" on the owner's
  heirloom (file in the owner's folder, at most 10 per person per heirloom
  by trigger). The owner deletes any; the relative their own. Shared code
  in `memories.ts` (`ownerRecordings`, `familyMemories`,
  `addFamilyMemories`).

`entry_photos` (extra photos of an entry; the main one is `entries.image_path`)
- `id`, `entry_id` (deleted with the entry), `user_id`, `image_path` (private
  `entry-photos` bucket: `<user_id>/<entry_id>/<file>.jpg`), `caption`
  (optional, up to 80), `position`, `created_at`. At most 8 per entry
  (database trigger). Shared code in `photos.ts`.

`entry_wishes` (keepsake wish; at most one per entry, owner-only RLS; a table
of its own so sharing can hide wishes)
- `entry_id` (primary key, deleted with the entry), `user_id`, `action`
  (`pass_on`, `keep_in_family`, `donate`, `other`), `recipient` (optional,
  up to 120), `note` (optional, up to 500), `family_can_see` (default
  false: family members of a shared album see the wish only when on),
  `updated_at`. Search matches the recipient. Shared code in `wishes.ts`.

`challenge_picks` (Three for Free; owner-only RLS)
- `user_id`, `slot` (1 to 3; primary key with user_id), `entry_id` (unique,
  deleted with the entry), `created_at`. Progress isn't stored: it comes
  from the entry's recordings and wish.

`album_invites` (family sharing; owner-only RLS)
- `id`, `owner_id`, `token` (64 hex, random), `owner_name` (how the family
  knows them, up to 80), `invitee_name` (optional, for the owner's list),
  `expires_at` (14 days), `accepted_by`, `accepted_at`, `created_at`.

`album_members` (who can view whose album; both sides can read or delete,
rows only added by the `accept_album_invite(token)` database function)
- `owner_id`, `member_id` (primary key together), `owner_name`,
  `member_name`, `member_email`, `created_at`. `can_view_album(owner)`
  powers the family read policies on entries, recordings, extra photos,
  wishes (when `family_can_see`) and the photo/audio files.
  `get_album_invite(token)` tells the join page the owner's name and status.
  Shared code in `sharing.ts`.

`entry_invites` ("Let them know": one heirloom shared with the person its
wish names; at most one per entry, owner can read and delete)
- `id`, `entry_id` (unique, deleted with the entry), `owner_id`, `token`
  (only ever in the email; owners can't read it), `owner_name`,
  `recipient_name`, `email`, `wish_recipient` (who the wish named when
  sent; the person sees the wish only while it still matches), `sent_at`,
  `expires_at` (30 days), `accepted_by`, `accepted_at`, `created_at`. Rows
  are only added by the `send-invite` Edge Function. `can_view_entry`,
  `can_view_wish` and `can_view_entry_file` power the read policies;
  deleting the row ends access. Shared code in `entry-invites.ts`.

`email_log` (each email sent, for the limits: 10 a day per user, 80 for the
site) and `email_stops` ("don't email me again"). Addresses are kept only
as hashes; no one can read these directly.

Admin and usage tracking (no app or website user can read or change these
tables directly, admins included; only database functions reach them)
- `platform_admins`: `user_id`, `created_at`. Who may see `/admin`. Rows are
  added only by the user, in the Supabase SQL editor.
- `activity_days`: `user_id`, `day` (UTC), `source` (`web` or `app`). One row
  per person, day and place; added by `record_activity(source)`.
- `transcription_log`: `user_id`, `duration_ms`, `created_at`. Every clip
  transcribed, saved or not; added by the `transcribe` Edge Function
  through `log_transcription` (secret key only).
- The `transcribed_clips` view adds saved recordings from before the log.

Also on `entries`: `importance` smallint, 1 (not important) to 10 (a family
treasure), null until rated.

## Architecture rules

- TypeScript strict mode everywhere. No `any` without a comment explaining why.
- Shared types and the Supabase client live in `packages/shared`. Do not
  duplicate them in the apps.
- All data access goes through Supabase with Row Level Security enabled. Users
  can only write their own rows and their own storage files, and read their
  own plus albums shared with them (family members, view-only) and single
  heirlooms shared by "Let them know". Because of that, own-album queries must filter by owner (`ownerId` in shared
  `listEntriesWithPhotos` / `countEntries`; `listSpeakers` filters itself).
- Admin figures come only from `admin_users` and `admin_series`, which check
  `platform_admins` first and return emails, dates, counts and sizes, never
  titles, stories, names, photos, recordings or wishes. Keep it that way: no
  admin read policies on the content tables. Admin pages also call
  `requireAdmin()` (`apps/web/src/lib/admin.ts`) before loading anything.
- Never trust the client. Anything that costs money or is paid-only (like
  transcription) runs in an Edge Function that checks the user's session first.
- API keys and secrets live only in Edge Function secrets or server-side env
  vars. Never put them in client code or commit them.
- The photo and audio buckets are private. Serve files with short-lived
  signed URLs. Deleting an entry must also delete its photo and recordings.
- Voice flow: client records audio, uploads it to the transcription Edge
  Function, the function returns text, the user edits it, then saves. Never
  auto-save a transcript without the user seeing it.
- Keep transcription behind one function, `transcribe(audio)`, returning the
  text and the clip's length, so the provider can be swapped by editing a
  single file.
- Invitation emails go only through the `send-invite` Edge Function (Resend,
  from `mail.heirloomy.com`, in `_shared/email.ts`; words in
  `_shared/invite-email.ts`). The wording is fixed apart from checked
  names, never says what the heirloom or wish is, and the user always sees
  the exact email before Send.
- Paid features are gated by a server-side entitlement check. Until billing is
  built, use a stub function `hasActiveSubscription(userId)` that returns true.

## Conventions

- Small, focused commits. One logical change per commit.
- Database changes go in Supabase migration files, never by hand in the
  dashboard.
- Prefer boring, well-documented libraries. Before adding a dependency, say
  why it is needed.
- Check current official docs for Expo, Supabase, and RevenueCat rather than
  relying on memory, since their APIs change quickly.
- The website has a bright, modern, professional look (it replaced the
  antique "family album" theme on 2026-12-27): near-white page, white rounded
  cards, navy text, teal buttons and links, coral and sunny yellow highlights
  (yellow only as a background with navy text). Colours and the `card`,
  `card-sun`, `card-coral`, `card-teal`, `btn` and `input` classes are in
  `globals.css`. Headings use `font-display` (Plus Jakarta Sans), body text
  Atkinson Hyperlegible. Heirloom drawings (`heirlooms.tsx`) sit on coloured
  tiles (`HeirloomTile`); photos in a 3-column grid. Pages share
  `SiteHeader`, `SiteFooter`, and `PageTitle` or the two-column `Intro`
  (story left, boxed summary right), all in `album-header.tsx`. Keep new web
  UI consistent with it.
- The mobile app uses the same colours (`COLORS` in `apps/mobile/src/ui.tsx`,
  matching `globals.css`) and the phone's own font, with photo cards in a
  2-column grid. Use `AppText`, `AppButton`, `inputStyle` and
  `SCREEN_OPTIONS` from `ui.tsx` rather than hard-coded colours.
- The audience skews older: keep text large (mobile `src/ui.tsx` sizes, web
  base font 125%), contrast high, and tap targets big.
- Keep screens minimal by default: optional fields and new features sit
  behind small links ("Add details", "Add a wish", "See more", "Need
  ideas?"), and an entry only shows what has been filled in.
- No icon library, by choice: draw icons with plain Views on mobile (see
  `PlayAllButton.tsx`) and inline SVG on the web.
- Web breakpoints (`sm`, `lg`, ...) are measured at the browser's 16px, not
  our 20px base font: `lg` is 1024px wide.
- Recording playback: `PlayAllButton` (mobile `src/`, web `src/app/`) plays an
  entry's takes in order; only one plays at a time across the screen.

## Commands (update as the project grows)

- Install: `pnpm install`
- Local Supabase: `pnpm db:start`, `pnpm db:reset` (needs Docker and the Supabase CLI)
- Mobile: `pnpm mobile` (Expo). Add Expo packages with `pnpm exec expo install <pkg>`
  (run in `apps/mobile`), not `pnpm add`.
- Use `pnpm exec expo ...` wherever Expo docs or `apps/mobile/AGENTS.md` say
  `npx expo ...`. In this pnpm workspace `npx` resolves the Expo CLI to the
  wrong path and fails with "Cannot find module".
- Stop the Expo dev server before installing packages; its file watcher makes
  installs fail with "concurrent package import did not settle".
- If the phone can't reach the dev server on Wi-Fi (VPN, public network
  profile), try `pnpm mobile --tunnel`.
- Web: `pnpm web` (Next.js)
- Hosting: the website runs on Vercel (Hobby plan, root `apps/web`, env vars
  `NEXT_PUBLIC_SUPABASE_*` plus `ENABLE_EXPERIMENTAL_COREPACK=1` so pnpm 12 is
  used). Every push to `main` on GitHub redeploys it. Live at
  https://www.heirloomy.com (heirloomy.com redirects there; DNS stays at
  GoDaddy: an A record and a www CNAME). Supabase Auth Site URL is
  https://www.heirloomy.com.
- Type check everything: `pnpm typecheck`
- Hosted database (Supabase CLI v3 defaults to the LOCAL database, so these
  pass `--remote`): `pnpm db:push` applies migrations, `pnpm db:migrations`
  lists them.
- Edge Functions: `pnpm functions:deploy <name>` (no Docker needed). Set
  secrets with `pnpm exec supabase secrets set --env-file supabase/functions/.env`.

## Framework notes

Expo and Next.js ship breaking changes often. Before writing framework code,
read `apps/mobile/AGENTS.md` and `apps/web/AGENTS.md` and check the current
official docs for the installed versions. Do not rely on memory.

## Environment variables

- Mobile: `apps/mobile/.env` (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`)
- Web: `apps/web/.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`)
- Edge Functions: `supabase/functions/.env` (`DEEPGRAM_API_KEY`,
  `RESEND_API_KEY`)
- Only publishable keys go in client apps. Templates are the `.env.example` files.

## Done: Phase 1 (prototype core loop)

Monorepo scaffold; Supabase `entries` table, RLS, private photo bucket; email
auth on mobile and web; mobile photo + typed description + list; web list.

## Done: Phase 2 (voice descriptions, mobile) and follow-ups

- `transcribe` Edge Function (session check, entitlement stub, Deepgram)
- Mobile: record takes of up to 2 minutes each, transcribe, edit, save as
  `source: voice` (stays `voice` even if the transcript is edited)
- Every take that produced text is stored in `entry_recordings` (private
  `entry-audio` bucket). Saving uploads takes after the entry; a failure
  undoes the whole save.
- Playback: round play button beside the description (Entry and New entry
  screens, web edit page) and on each photo in the home grids; numbered
  per-take players on the mobile Entry screen and web edit page
- Edit description and delete entries (mobile and web); delete single
  recordings; record more takes on the edit screens (mobile Entry screen via
  `useVoiceTakes` + `VoiceControls`; web edit page via `useBrowserRecorder`,
  MediaRecorder, AAC .m4a where the browser supports it, else WebM)
- Search (mobile and web): the `search_entries` database function matches
  whole words (full text) or partial words ("tea" and "cup" find "teacup")
- Shared voice code in `packages/shared`: `transcribeAudio` (calls the
  `transcribe` function; it allows CORS from the website and localhost) and
  `uploadTakes` / `addRecordings` for saving takes
- Larger text for older users; small Sign out link at the top right of the app's home screen
- Home grids: 2 columns on mobile, 3 on web (2 on tablets, 1 on phones)

- Website new entries: "Add an heirloom" on the main screen opens
  `/entries/new` (photo shrunk in the browser to a 1600px JPEG, typed or voice
  description); the app and website both save through the shared
  `createEntry` (undoes everything if a step fails)

- Importance rating (app and website): a 1-10 slider under the photo on the
  New entry and edit screens (`ImportanceSlider`; web uses a styled native
  range input, the app `@react-native-community/slider`), saved with Save.
  The album grids show just the number in the photo's top-left corner,
  bigger and bolder as it rises (`ImportanceNumber`, sizes and tiers from
  shared `importance.ts`). Sort (newest / most important) and Show (all, 5+,
  8+, not rated) work with search (web: URL params `sort`, `show`). The
  album opens most important first (`DEFAULT_SORT`), nothing filtered.
- Home screens (app and website): a big count of all heirlooms saved
  (shared `countEntries`), descriptions cut to 3 lines with See more / See
  less (`SeeMoreText` / `see-more.tsx`). Signed in, the website's long
  `Intro` is replaced by a compact count row; the login page keeps it.
- "Three for Free" challenge card (`ThreeForFree`) on the home screens,
  with a Details dialog; the real challenge came in Phase 3, step 7.

Not yet: HEIC photos on the website outside Safari (Chrome/Edge can't decode
  them), Android testing (only tested on iPhone so far).

## Now: Phase 3 (prototype improvements: features and ease of use)

Billing waits until the prototype is richer. One step at a time, each with
its own short plan, app and website together unless noted.

1. Done: removed the 120pt Expo Go dev-menu gap at the top of app screens.
2. Done: a read-only view page per item (web `/entries/<id>`, app
   `entry/[id]/index.tsx`): photo with its number, story, play button, date,
   "Show recordings" to reveal the separate players. Editing moved to web
   `/entries/<id>/edit` and app `entry/[id]/edit.tsx`; Save returns to the
   view, Delete to the album. Add new item fields to both pages.
3. Done: optional title (above the story on New/Edit, bold on the grids,
   the view page's heading) and "+ Add details" (who it first belonged to,
   roughly when, where it came from; listed on the view page when filled).
   Search covers them all (`search_entries`, `search_tsv`).
4. Done: extra photos per item (up to 8, optional captions). New/Edit:
   "Add photos" (`ExtraPhotosEditor`), saved with Save; removing a saved
   one is immediate after a confirm. View page: thumbnails under the main
   photo, opening large with Previous / Next (`PhotoGallery`). Album lists
   don't load them. Deleting an entry removes their files too.
5. Done: "Who's telling it?" beside Record (a name for the next takes; names
   used before as quick choices, shared `listSpeakers`), "Told by ..." on
   each recording, changed on the edit screens (saved straight away), and
   "Need ideas?" with gentle questions (shared `RECORDING_PROMPTS`).
6. Done: keepsake wishes. "+ Add a wish" on New/Edit (`WishFields`: four
   choices, who should have it, a note; saved with Save); a framed Wish box
   on the view page (`WishBox`, wording from shared `describeWish`). Only
   the owner sees or edits wishes until step 9 decides otherwise.
7. Done: Three for Free. Web `/three-for-free` (+ `/choose?slot=N`), app
   `three-for-free/index.tsx` (+ `choose.tsx`): three slots, each chosen
   from saved heirlooms or added new (`?pick=N` on New entry), with a
   checklist: told why (has a recording; typed alone doesn't count) and a
   wish. Those buttons open Edit (web `?from=challenge`, `&wish=open`),
   whose Save returns to the challenge. Home card shows "2 of 3 done".
   Shared code and wording in `challenge.ts`. Notifying people is step 10.
8. Later (deferred 2026-12-08): larger text option (Normal / Large / Extra
   large) on app and website, on top of the phone's or browser's own size.
   Planned: saved per device (web localStorage applied by a tiny head script
   before paint; app AsyncStorage), web base 125/144/163%, app text x1,
   x1.15, x1.3 via `AppText`/`AppButton` and a new `AppTextInput`; shared
   `text-size.ts`; a "Text size" link by Sign out (web) and on the app home.
9. Done: family sharing, view-only. The owner makes an invite link ("Share
   with family": web `/family` with Copy / Email it, app `family.tsx` with
   the phone's Share sheet) and sends it themselves, or has Heirloomy email
   it (step 10). Relatives open `/join/<token>` on the website
   (sign in or sign up, `/login?next=` returns there), tap Open, and see
   the album read-only (web `/albums/<ownerId>`, app `album/[ownerId].tsx`;
   view pages without Edit; Edit redirects back). Owner sees and removes
   members, cancels invites; members can leave. Wishes: per-wish "Let
   family see this wish" switch, off by default.
9b. Done: family memories. On a shared heirloom, relatives tap "+ Add
   your memory" (web `add-memory.tsx`, app `AddMemory.tsx`; "Who's
   telling it?" filled in from the invite name), record, check each take's
   words, Save. A "Family memories" section (told by, play, words, date)
   shows on the view pages for everyone. The play button beside the story
   (and on the grids) plays only the owner's takes. Memories stay if the
   relative leaves the album.
10. Done: "Let them know". Under a "Pass it on" or "Keep it in the family"
   wish that names someone, the owner emails that person a link (web
   `let-them-know.tsx`, app `LetThemKnow.tsx`), then sees whether it was
   opened, or stops sharing. The link opens `/heirloom/<token>` on the
   website (sign in or sign up, then only that heirloom, read-only, no
   memories). "Email it for me" on Share with family uses the same function.
   `/stop-emails/<token>` turns invitations off for an address. Pages that
   signed-out visitors may open pass `openToAll` to `AccountMenu`, which
   otherwise sends them to /login.

11. Done (website): profile and admin. `/profile` (email, member since, count,
   Share with family, Sign out; an Admin button for admins only). `/admin`
   (totals and charts for 30 days, 90 days or all time; clicking a chart
   lists the users behind it), `/admin/users` (search, sort) and
   `/admin/users/<id>` (activity and estimated cost). View only: no
   disabling or deleting accounts. Charts are plain HTML (`admin/charts.tsx`),
   each with a "Show as a table" version. Costs are estimates from
   `COST_RATES` in shared `admin.ts` (prices checked 2026-12-27; update the
   date when changing them); downloads are assumed, not measured.

12. Done: forgot password.
   "Forgot password?" on both sign-in screens and "Change password" on
   `/profile` send Supabase's reset email, which opens
   `/reset-password?token_hash=...` on the website (app users too). Opening
   the link changes nothing; Save uses it (`verifyOtp`, then `updateUser`)
   and signs out other devices. The answer never says whether an address
   has an account. New passwords: 8 characters or more. Shared code in
   `passwords.ts`. Sign-in emails go from Supabase Auth through Resend's
   SMTP with a key of their own, set in the dashboard; the wording is in
   `supabase/templates/recovery.html`, pasted into the dashboard by hand
   (keep the two the same).

13. Built, not live yet: account deletion and privacy policy. "Delete my
   account" (web `/delete-account`, linked from Profile and open signed out
   for the app stores; app `delete-account.tsx`, linked under the home grid)
   lists what goes, asks for the password and calls the `delete-account` Edge
   Function: files first (`account_files`, by folder and uploader, never by
   recording paths), then others' invitations naming the person
   (`clear_account_traces`), then the sign-in, which cascades to the rest.
   Memories they recorded on relatives' heirlooms go too. Kept: `email_log`
   and `email_stops` (hashes). Shared code in `account.ts`. A new table with
   personal data needs `on delete cascade` to auth.users; a new bucket must
   be added to `account_files`.
   `/privacy` states what the code really does: change it and its date
   whenever data, sharing or a provider changes. Who runs the site is in
   `privacy/details.ts`. Deepgram gets `mip_opt_out=true` (no training on
   recordings; live since 2026-12-28), which the policy promises.

## Later: Phase 4 (billing)

RevenueCat entitlements, Apple/Google in-app purchase, Stripe on web, paywall,
and replacing the `hasActiveSubscription` stub with a real server-side check.
Notes from RevenueCat's docs (checked 2026-12-07; check again before building):
- Mobile: `react-native-purchases` (+ `react-native-purchases-ui` for
  paywalls) needs an EAS development build. Expo Go only runs a mock
  "Preview API Mode", so real purchases need the Apple Developer Program.
- Web: RevenueCat Web Billing (Stripe as the payment gateway) via
  `@revenuecat/purchases-js`, `Purchases.configure({ apiKey, appUserId })`.
- Use the Supabase user id as the RevenueCat app user id everywhere, so one
  subscription unlocks app and website.
- Server check: Edge Function calls RevenueCat's REST API with a secret key
  (an Edge Function secret); webhooks can signal when to re-check.
- RevenueCat is free under $2.5K monthly tracked revenue, then 1%.
Decide first: what is free vs paid (e.g. voice transcription, or a number of
free entries), price and period, trial. Needs Apple Developer, Google Play
Console, RevenueCat and Stripe accounts (the user sets these up).
Move Vercel to the Pro plan before charging anyone: Hobby is for
non-commercial use only.

## Out of scope for now

Sign in with Apple/Google, push notifications, store submission. These come
after Phase 4 (billing). Have a lawyer review the privacy policy before
charging anyone.

## How to work with me

- For anything non-trivial, propose a short plan first and wait for approval.
- After each step, tell me exactly how to run and verify it.
- If a requirement here conflicts with a request, flag the conflict instead of
  silently picking one.
