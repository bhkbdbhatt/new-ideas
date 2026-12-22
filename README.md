# Gujarati AI Content Studio

This workspace contains a proposed 30-day study of whether Gujarat colleges will pay for a Gujarati Level-1 AI lesson. The [original idea](ideas/gujarati-ai-content/idea.md) proposes an eight-hour course. The [business review](ideas/gujarati-ai-content/roast.md) recommends holding production until there is evidence of demand and a viable price.

**Status:** Awaiting founder approval. The official syllabus, classroom need and purchasing authority remain unverified.

## Quick start

1. Review the [plan and decision rules](tasks/plan.md#decision-rules). Agree on the start date, day-30 deadline, thresholds and time budget before starting.
2. Use the [checklist](tasks/todo.md) to verify the syllabus and qualify buyers in parallel. Document a specific teaching problem before preparing a sample.
3. At day 14, review the lesson and offer. At day 30, reconcile payments even if fewer than five meetings took place. Deliver every paid pilot under the agreed terms.

This is a field study. There are no installation, build or test commands. Each checklist task specifies the evidence needed to verify it.

## Decision records

| Proposed decision | Question it addresses |
|---|---|
| [ADR-001: Lecturer-led delivery](docs/decisions/001-lecturer-led-delivery.md) | Can we test a practical lesson before investing in hosting or accounts? |
| [ADR-002: Paid pilot and production criteria](docs/decisions/002-paid-pilot.md) | What evidence warrants asking for annual orders or funding production? |
| [ADR-003: Evidence and privacy](docs/decisions/003-evidence-and-privacy.md) | How can we verify payments and classroom results while limiting personal data? |

## Proposed interface

[GET /goal](docs/api/goal.md) defines a private summary of the study decision and production criteria. The [OpenAPI contract](docs/api/openapi.yaml) is a design for future use. No endpoint is running.

## Updating the study

Use the checklist for progress and the plan for decision thresholds. The checklist names proposed evidence files under `ideas/gujarati-ai-content/validation/`. Keep identifying records and receipts in private storage. Record missing evidence as unknown.

When the founder approves a proposal, mark its record Accepted and add the approval date. If an accepted decision changes, add a numbered record explaining why and link the old record to its successor. Preserve the original terms and results of each sales test.
