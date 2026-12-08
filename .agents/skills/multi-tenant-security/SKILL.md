---
name: multi-tenant-security
description: Use for authentication, authorization, seller/company scoping, roles, API endpoints, private files, tenant isolation, or sensitive data changes.
---

# Multi-tenant security skill

Treat every seller, company and customer boundary as a security boundary. UI hiding is not authorization.

## Mandatory checks
- Enforce authorization on the server for every read, create, update, delete and state transition.
- Derive seller scope from the authenticated server-side identity/current_seller, not request parameters, headers supplied by an untrusted client, or hidden form fields.
- Verify object ownership in the query itself; avoid loading an unrestricted record and checking only in the UI.
- Test cross-tenant denial explicitly: seller A cannot read or mutate seller B's products, orders, RFQs, quotes, payouts, files or reports.
- Separate Store, Seller and Admin API credentials, roles and permissions; apply least privilege.
- Company buyers must be scoped through valid company membership and role.
- Private documents must use private storage and authorization-controlled/expiring access; never public URLs.
- Never log tokens, secrets, credentials, identity documents, payment data or unnecessary personal information.
- Validate all untrusted input on the server; use safe serialization and avoid mass-assignment of privileged fields.
- Record auditable actor, timestamp, reason and before/after state for sensitive admin actions where appropriate.

## Threat-oriented testing
Include positive and negative tests for unauthenticated, wrong-role, wrong-tenant, revoked/disabled user, guessed identifier and altered ownership parameter cases. Check IDOR/BOLA, privilege escalation, CSRF/CORS/session boundaries and information leakage in error responses.

## Stop conditions
Stop and escalate if the change weakens authorization, exposes private data, requires production secrets, or cannot be tested sufficiently to assess tenant isolation. Do not claim security is proven from static inspection alone.
