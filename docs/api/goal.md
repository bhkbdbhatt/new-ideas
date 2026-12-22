# GET /goal — Gujarati AI pilot study

**Proposed contract only.** [OpenAPI 3.1](openapi.yaml) describes one founder-only summary for the [30-day study](../../tasks/plan.md). The study can run entirely from the checklist. This design introduces no server, student accounts, payment processing or automatic approval.

## Request and response

`GET /goal` takes a bearer token with study-read permission. No parameters or body. Safe to retry. Return JSON with `Cache-Control: private, no-store` on every response. The single summary has no list or pagination. Never return institution IDs, names, individual scores, evidence references, payment details or raw source errors.

Before approval, return `200` with `decision: AWAITING_APPROVAL`, null dates and null progress. After approval, zero means a verified count of zero. A missing required input must never silently become zero. See the [examples](openapi.yaml) for complete payloads.

## Evidence boundary

Read one internally consistent, founder-reviewed snapshot. The following mapping defines what a future reader needs from the [working files](../../tasks/todo.md); it does not require parsing free-form Markdown automatically.

| Source | Required interpretation |
|---|---|
| `decision.md`, `sources.md`, `interviews.md` | Approval, start date, evidence cutoff, verified official outcome, documented gap, rehearsal and offer approval. The [lesson review](../decisions/001-lecturer-led-delivery.md) covers the timed exercise and offline equivalent. |
| `buyers.csv`, `offers.csv` | Join on stable college ID. Require dated confirmation of Level-1 teaching, Gujarati learners and ₹25,000 authority. Count a presentation only with dated meeting evidence and the approved written terms. Repeated meetings count once. |
| `offers.csv` and private receipt verification | Count a presented college once for a cleared ₹2,500 institutional payment by cutoff. Exclude pending, duplicate and refunded transfers. Record pending approvals separately. Reusing a receipt across colleges invalidates the snapshot. |
| `results.csv` | For each paid class reconcile four nonnegative, mutually exclusive counts to attendance per [ADR-003](../decisions/003-evidence-and-privacy.md). Zero attendance gives no result. A class meets the proposed target when `100 × independentlyCorrect ≥ 80 × attendance` with positive attendance. |
| `orders.csv`, `costs.csv`, `decision.md` | Verify signed ₹25,000 commitments, delivery obligations, contribution and founder assessment of break-even volume per [task 9](../../tasks/todo.md#task-9-evaluate-annual-production). A converted pilot leaves ₹22,500 due. Count the credit once. |

Validate dates, types, references, offer version and totals before summarising. Require `0 ≤ paidPilots ≤ presentations ≤ 5` and `successfulClasses ≤ assessedClasses`. Missing future-stage evidence keeps production on hold. An unavailable or inconsistent required snapshot returns `503`. Never expose private files to the caller.

## Decision order

Proposed time convention: day 1 is the approved start date in Asia/Kolkata. The exclusive deadline is local midnight after day 30. Use evidence strictly before that instant for sales. Freeze those counts at close; later classroom and annual evidence may update production review separately. Record later payments separately and honour all paid sessions.

Apply the first matching row, following [ADR-002](../decisions/002-paid-pilot.md):

| Condition | `decision` | Founder action |
|---|---|---|
| No approved start | `AWAITING_APPROVAL` | Agree on dates, thresholds and budget. |
| Official outcome or teaching gap unverified | `EVIDENCE_REQUIRED` | Hold lesson production and document the gap. |
| Before deadline, rehearsal or terms awaiting approval | `PREPARE_PILOT` | Complete checkpoint B. |
| Before deadline, offer ready | `IN_PROGRESS` | Present the same terms and reconcile payments. |
| At close, fewer than five presentations | `INCOMPLETE_ACCESS` | Record the access problem even if two colleges paid. |
| Five presentations, zero paid | `PARK` | Park this offer. |
| Five presentations, one paid | `RETEST` | Revise one assumption for another test. |
| Five presentations, two or more paid | `REVIEW_ANNUAL` | Review classroom results and request annual commitments. |

`production` remains `HOLD` unless the result is `REVIEW_ANNUAL`, paid sessions are fulfilled or resolved, at least one class meets the agreed target, a signed annual order exists, contribution is positive and the founder has documented credible break-even volume. Only then return `FOUNDER_REVIEW`. The founder retains the spending decision. With no signed orders, contribution per customer remains unknown.

## Compatibility and checks

Clients should ignore new optional response fields and keep production on hold for unrecognised decisions. Preserve field meanings and enum values. Display errors by stable code; messages may change. Retry `503` with bounded backoff. Correct input or access before retrying `400`, `401` or `403`.

Acceptance cases for a future implementation: four presentations and two payments at close → `INCOMPLETE_ACCESS`; five and one plus a pending transfer → `RETEST`; five and two with no annual order → `REVIEW_ANNUAL` and `HOLD`; 16 independent passes out of 20 → successful class; mismatched attendance totals → `503`. These are synthetic cases.
