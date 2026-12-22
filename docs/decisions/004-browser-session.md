# ADR-004: httpOnly session cookie for the founder view

## Status
Proposed

## Date
2026-12-22

## Context

The browser view at `/` calls `GET /goal`. The OpenAPI contract authenticates callers with a Bearer token. The founder must sign in from a browser without exposing the credential to page scripts or persistent browser storage.

## Decision

Add `POST /session` and `DELETE /session` on the loopback service. The page collects the configured `GOAL_TOKEN` once in a password field and sends it in an Authorization header to `POST /session`. The service returns an opaque, random 32-byte session ID in an `HttpOnly; SameSite=Strict; Path=/; Max-Age=3600` cookie. Sessions live in server memory and expire after one hour. `GET /goal` accepts either the original Bearer header or a valid session cookie. Failed sign-in attempts are limited to 10 per 15 minutes per client address. Static HTML, CSS and JavaScript use a same-origin CSP with no inline code.

## Alternatives considered

- **Store the Bearer token in localStorage.** Simple, but readable by any script on the origin and persistent across restarts.
- **Keep the token only in JavaScript memory.** Avoids disk storage, but loses the session on refresh and requires the founder to paste the token repeatedly.
- **Put the token in a URL.** Leaks into history, referrers and logs.

## Consequences

Page scripts cannot read the session cookie, and a reload keeps the founder signed in for up to one hour. Sign-out and server restart end the session. The cookie omits `Secure` only because this service binds to HTTP loopback; any remote deployment requires HTTPS with `Secure` and a shared, rate-limited session store. The extra session endpoint is additive: existing Bearer clients continue to work unchanged.
