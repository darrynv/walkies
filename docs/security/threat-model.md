# Release 1 threat model

## Trust boundaries

1. Mobile/web clients to the BFF over TLS.
2. Supabase Auth tokens to the BFF verifier.
3. AWS compute to Supabase PostgreSQL over TLS with a dedicated least-privilege role.
4. API/worker to SQS/EventBridge with workload identities.
5. Vet-document quarantine, scanner, verified storage, and reviewer access.
6. Moderation, maps, weather, email, and push vendors.

## Priority threats and required evidence

| Threat | Primary controls | Launch evidence |
| --- | --- | --- |
| Account takeover | Managed auth, refresh rotation, recovery throttles, admin MFA | Auth abuse tests and recovery review |
| Broken object authorization | Deny-by-default policies, BFF-only data, ownership constraints | Full role/IDOR matrix tests |
| Organiser privilege escalation | Pack-scoped roles, step-up checks, immutable audits | Cross-Pack mutation tests |
| Location inference | Suburb projection, deterministic fuzzing, exact point after confirmed RSVP | Public response and enumeration tests |
| Profile misrepresentation | Append-only revisions, peer signals, incident linkage | Historical decision reconstruction |
| Malicious uploads | Quarantine, signatures, size limits, malware scan, KMS, short-lived grants | Polyglot/malware and URL-scope tests |
| Queue replay | Event IDs, idempotency records, bounded retries, DLQ | Duplicate delivery tests |
| Chat abuse | Eligibility gate, rate limits, block/report, restricted reviewer workflow | Messaging authorization tests |
| Reviewer misuse | Separate reviewer role, MFA, access reason, append-only audit | Privilege and audit-tamper tests |
| Deletion failure | Immediate disable, 30-day purge, class-based retention | Controlled-clock lifecycle tests |

Compatibility is a screening aid, not a safety guarantee or professional behavioural diagnosis. Rulebook wording and golden fixtures require qualified dog-behaviour review before pilot use.