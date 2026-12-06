# Photo Description App

Take a photo, describe it by typing or voice, sync everywhere. Subscription-based.
iOS and Android (Expo) plus a website (Next.js), sharing one Supabase backend.

```
apps/mobile      Expo (React Native) app
apps/web         Next.js website
packages/shared  Shared types, constants, Supabase client factory
supabase/        Migrations and Edge Functions
docs/            Build prompts and notes
CLAUDE.md        Standing instructions for Claude Code
```

## Prerequisites

- Node.js 20 or newer
- pnpm (`corepack enable` then `corepack prepare pnpm@12.26.0 --activate`, or `npm i -g pnpm`)
- Docker Desktop (for local Supabase)
- Supabase CLI: https://supabase.com/docs/guides/cli
- Expo Go on your phone for quick testing
- Claude Code: https://docs.claude.com/en/docs/claude-code/overview

## Getting started

```bash
pnpm install
cp apps/mobile/.env.example apps/mobile/.env
cp apps/web/.env.example apps/web/.env.local
cp supabase/functions/.env.example supabase/functions/.env

supabase init        # only if supabase/config.toml doesn't exist
pnpm db:start        # prints your local API URL and keys; copy them into the .env files
pnpm db:reset        # applies supabase/migrations

pnpm web             # http://localhost:3000
pnpm mobile          # scan the QR code with Expo Go
```

Then open this folder in Claude Code (`claude`) and follow `docs/PHASE1_PROMPTS.md`.

## Accounts you'll need later

Deepgram (free $200 credit, for voice), a Supabase cloud project (for deployment),
Apple Developer ($99/yr), Google Play Developer ($25 one-time), RevenueCat, Stripe.
