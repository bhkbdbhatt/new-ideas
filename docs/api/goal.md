# GET /goal — Gujarati AI pilot study

[OpenAPI 3.1](openapi.yaml) describes one founder-only summary for the [30-day study](../../tasks/plan.md). The [local Node.js server](../../README.md#local-study-api) reads reviewed evidence. It cannot process payments or approve spending.

## Request and response

`GET /goal` takes a bearer token with study-read permission, or the httpOnly session cookie issued by `POST /session` for the [browser view](../decisions/004-browser-session.md). No parameters or body. Safe to retry. Return JSON with `Cache-Control: private, no-store` on every response. The single summary has no list or pagination. Never return institution IDs, names, individual scores, evidence references, payment details or raw source errors.

Before approval, return `200` with `decision: AWAITING_APPROVAL`, null dates and null progress. After approval, zero means a verified count of zero. A missing required input must never silently become zero. See the [examples](openapi.yaml) for complete payloads.

## Evidence boundary

Read one internally consistent, founder-reviewed snapshot. The founder consolidates the [working files](../../tasks/todo.md) manually. The server does not independently verify source documents.

| Source | Required interpretation |
|---|---|
| `decision.md`, `sources.md`, `interviews.md` | Approval, start date, evidence cutoff, verified official outcome, documented gap, rehearsal and offer approval. The [lesson review](../decisions/001-lecturer-led-delivery.md) covers the timed exercise and offline equivalent. |
| `buyers.csv`, `offers.csv` | Join on stable college ID. Require dated confirmation of Level-1 teaching, Gujarati learners and ₹25,000 authority. Count a presentation only with dated meeting evidence and the approved written terms. Repeated meetings count once. |
| `offers.csv` and private receipt verification | Count a presented college once for a cleared ₹2,500 institutional payment by cutoff. Exclude pending, duplicate and refunded transfers. Record pending approvals separately. Reusing a receipt across colleges invalidates the snapshot. |
| `results.csv` | For each paid class reconcile four nonnegative, mutually exclusive counts to attendance per [ADR-003](../decisions/003-evidence-and-privacy.md). Zero attendance gives no result. A class meets the proposed target when `100 × independentlyCorrect ≥ 80 × attendance` with positive attendance. |
| `orders.csv`, `costs.csv`, `decision.md` | Verify signed ₹25,000 commitments, delivery obligations, contribution and founder assessment of break-even volume per [task 9](../../tasks/todo.md#task-9-evaluate-annual-production). A converted pilot leaves ₹22,500 due. Count the credit once. |

Validate dates, types, references, offer version and totals before summarising. Require `0 ≤ paidPilots ≤ presentations ≤ 5` and `successfulClasses ≤ assessedClasses`. Missing future-stage evidence keeps production on hold. An unavailable or inconsistent required snapshot returns `503`. Never expose private files to the caller.

## Decision order

Day 1 is the approved start date in Asia/Kolkata. The exclusive deadline is local midnight after day 30. Use evidence strictly before that instant for sales. Freeze those counts at close; later classroom and annual evidence may update production review separately. Record later payments separately and honour all paid sessions.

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

## Private snapshot

`GOAL_TOKEN` is the founder credential; an optional distinct `GOAL_DENIED_TOKEN` represents a known caller without read permission (403). Use random 64-character hex strings. Unknown credentials return 401. Restart to rotate credentials. No credentials belong in the snapshot.

`GOAL_SNAPSHOT` selects one UTF-8 JSON file, read on each authorised request. Only configure this for an approved study. Publish a complete replacement atomically and restrict write access to the reviewer. Example with synthetic evidence:

```json
{
  "startDate": "2025-01-01",
  "reviewed": "2025-02-01",
  "evidenceReady": true,
  "approvedOffer": "A",
  "offers": [
    {
      "college": "C1", "version": "A", "verified": true,
      "presented": "2025-01-15",
      "payment": {"receipt": "R1", "cleared": "2025-01-20", "rupees": 2500}
    }
  ],
  "classes": [
    {"college": "C1", "attendance": 20, "correct": 16, "incorrect": 1, "assisted": 2, "incomplete": 1}
  ],
  "orders": []
}
```

This returns `INCOMPLETE_ACCESS` and `HOLD`. All dates are local `YYYY-MM-DD`. `reviewed` is the evidence review date; after close it must be on or after the exclusive deadline. A pre-close snapshot cannot support a final verdict. Preserve original evidence dates across updates: the service filters by date and does not retain a historical ledger.

- `evidenceReady` attests to the official outcome and observed gap. Set `approvedOffer` to null until rehearsal and terms are approved. Use short opaque IDs (1–64 letters A–Z or a–z, digits, `_`, `-`).
- Include only qualified meetings. `verified: true` attests to buyer qualification, meeting evidence and identical written terms. Omit `payment` for pending or declined offers. Add `payment.refunded` as a date for refunds. Use the same receipt ID on repeated records.
- `offers`, `classes` and `orders` are required arrays. Empty means confirmed zero records. Use one class and at most one signed order per paid college. `correct` and `incorrect` refer to independent work. Example order: `{"college":"C1","signed":"2025-02-01","rupees":25000}`.
- Omit `review` until the founder has checked all obligations and economics. Example: `{"resolved":true,"credibleVolume":true,"costsRupees":19000}`. `resolved` covers every paid session. Use total first-year variable costs across the cohort, including unsuccessful sales and labour, in whole rupees. Compare against ₹25,000 per signed order. Fixed costs inform the separate `credibleVolume` assessment.

## Compatibility and checks

Clients should ignore new optional response fields and keep production on hold for unrecognised decisions. Preserve field meanings and enum values. Display errors by stable code; messages may change. Retry `503` with bounded backoff. Correct input or access before retrying `400`, `401` or `403`.

Acceptance cases: four presentations and two payments at close → `INCOMPLETE_ACCESS`; five and one plus a pending transfer → `RETEST`; five and two with no annual order → `REVIEW_ANNUAL` and `HOLD`; 16 independent passes out of 20 → successful class; mismatched attendance totals → `503`. These are synthetic cases.
