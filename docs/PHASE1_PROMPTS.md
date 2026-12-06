# Phase 1 prompts for Claude Code

Run these in order. After each one: run it, verify it works, then commit.
Ask for a plan first on anything non-trivial ("Plan this first, don't write code yet").

## 0. Orientation
> Read CLAUDE.md, apps/mobile/AGENTS.md and apps/web/AGENTS.md. Then run `pnpm install`
> and `pnpm typecheck` and tell me anything that fails or looks misconfigured. Don't change anything yet.

## 1. Local Supabase
> Help me get local Supabase running: check Docker and the Supabase CLI are installed, run
> `supabase init` if supabase/config.toml is missing, start it, and apply the migration in
> supabase/migrations. Then fill in the .env files from `supabase status` and confirm the
> `entries` table, RLS policies, and the `entry-photos` bucket exist.

## 2. Mobile foundation
> In apps/mobile, add Expo Router (use `npx expo install` and the docs for our SDK version),
> and set up the Supabase client using `createSupabase` from @app/shared with an auth storage
> adapter suitable for React Native. Show me the plan before coding.

## 3. Auth (mobile + web)
> Add email sign up, sign in, and sign out to both apps using the shared client. Protect the
> main screens so signed-out users go to the login screen. Keep UI plain.

## 4. Capture and save (mobile)
> Add a screen that takes a photo (expo-camera or expo-image-picker), lets me type a description,
> uploads the photo to the `entry-photos` bucket at `<user_id>/<filename>` using `photoPath`,
> and inserts an entry with source `typed`. Handle permission denial and upload errors.

## 5. List entries (mobile + web)
> Show the signed-in user's entries newest first with photos loaded via signed URLs.
> Add basic text search using the description_tsv column. Build the same list on the web app.

## Later phases (don't start yet)
- Phase 2: voice recording and the `transcribe` Edge Function (Deepgram), editable transcript before save
- Phase 3: RevenueCat + Stripe, paywall, entitlement checks, Sign in with Apple/Google, account deletion, store prep
