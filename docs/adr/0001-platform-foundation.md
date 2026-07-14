# ADR 0001: Release 1 platform foundation

- Status: Accepted
- Date: 2026-07-13

## Decision

Walkies Release 1 uses a TypeScript pnpm monorepo with Expo, Next.js, NestJS, and a pure matching package. Supabase Sydney provides Auth and PostgreSQL/PostGIS. AWS `ap-southeast-2` provides API and worker compute, WAF, SQS/EventBridge, KMS, and isolated vet-document storage.

Clients authenticate with Supabase but access domain data only through the REST/OpenAPI BFF. Direct grants to application tables for Supabase `anon` and `authenticated` roles are revoked. Matching executes synchronously for RSVP screening and asynchronously through an SQS worker using the same versioned package.

Mobile and web clients use `supabase-js` with the publishable key for Auth only. The BFF and
workers use PostgreSQL through Supabase's connection pooler with dedicated, least-privilege
database roles. They do not use the Supabase secret/service key for normal domain persistence.
This preserves atomic transactions for aggregate, audit, and outbox writes without granting the
application a broad PostgREST bypass identity. A server-side Supabase client may be introduced
later only for a specific management API that cannot be served by Auth/JWKS or PostgreSQL, with a
separately reviewed and scoped secret.

Release 1 supports free events only. Sydney launches first; Melbourne remains feature-gated until activation and safety thresholds are met.

## Consequences

- The BFF is the sole owner of authorization and public data projections.
- Supabase publishable keys are client-safe Auth configuration; secret/service keys are never
	shipped to clients and are not the BFF's database credential.
- Database passwords and CA bundles are runtime secrets supplied through the deployment secret
	manager, not source-controlled environment files.
- Domain events use a transactional outbox and idempotent consumers.
- Temperament revisions, compatibility rulebooks, screening factors, and overrides are immutable audit inputs.
- Stripe, OpenSearch, venue supply, subscriptions, and ML tuning are deferred.