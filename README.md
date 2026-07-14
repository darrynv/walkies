# Walkies

Walkies is a security-first community and structured-walk platform for dog owners and organisers in Australia and New Zealand.

## Current foundation

- Canonical, versioned temperament contracts
- Deterministic and explainable compatibility evaluator
- Supabase/PostGIS core schema with append-only profile and audit records
- Transactional outbox contract for AWS SQS workers
- NestJS BFF shell with security headers, request IDs, strict CORS, and OpenAPI
- Owner-scoped dog creation and listing with canonical identity fields
- Append-only, versioned temperament profiles with transactional audit and outbox events
- Expo mobile email authentication with encrypted session persistence and owner onboarding
- Mobile dog identity, temperament, multi-dog household, and profile-summary workflows
- Database-backed idempotency for dog and temperament submissions
- Pack discovery, creation, joining questions, organiser rosters, decisions, and expiring invitations
- Hashed invitation bearer tokens, Pack organiser integrity, and self-archiving E2E fixtures
- GitHub Actions quality, migration-from-zero, and secret-scanning gates
- Architecture decision and Release 1 threat model

## Local checks

This repository pins pnpm 10.13.1. On environments without Corepack, invoke that version through `npx` for installation.

```sh
npx --yes pnpm@10.13.1 install
./node_modules/.bin/tsc -p packages/contracts/tsconfig.json --noEmit
./node_modules/.bin/tsc -p packages/matching/tsconfig.json --noEmit
./node_modules/.bin/vitest run packages/matching/src/index.test.ts
```

No Supabase or AWS credentials are required for the current unit-tested foundation.

The API requires a PostgreSQL connection URL and an explicit trusted CA bundle. Keep both the
database password and CA runtime mount outside Git; local Supabase link artifacts under
`supabase/.temp` are ignored automatically.

## Supabase boundary

- Expo and Next.js use the Supabase publishable key for sign-in and session refresh.
- The NestJS BFF verifies access tokens against Supabase JWKS.
- The BFF and workers connect through the Supabase pooler as `walkies_api` for transactional
	domain writes.
- The Supabase secret/service key is not required for the current API and should not be stored in
	its environment.

This keeps owner, audit, and outbox writes atomic while avoiding a broad service-role bypass of
the BFF authorization boundary.

## Mobile development

The mobile application is under `apps/mobile` and targets Expo SDK 54. Copy its `.env.example` to
`.env.local`, then set only these public values:

```text
EXPO_PUBLIC_SUPABASE_URL
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
EXPO_PUBLIC_API_URL
```

Never place the Supabase secret key or `DATABASE_URL` in an `EXPO_PUBLIC_` variable. For an iOS
Simulator on the same Mac, the API URL can be `http://127.0.0.1:3000`. A physical device needs an
HTTPS development endpoint or a reachable LAN endpoint; do not use production credentials over an
unencrypted LAN endpoint.

Run the BFF and Metro in separate terminals:

```sh
node --env-file=.env services/api/dist/main.js
cd apps/mobile && ./node_modules/.bin/expo start
```

Hosted smoke tests use the ignored `TEST_USER_EMAIL` and `TEST_USER_PASSWORD` values and retain
immutable audit history while archiving generated dog and Pack fixtures:

```sh
cd services/api && node --env-file=../../.env test/hosted-e2e.mjs
```