# Gujarati AI Content Studio

This workspace contains a proposed 30-day study of whether Gujarat colleges will pay for a Gujarati Level-1 AI lesson. The [original idea](ideas/gujarati-ai-content/idea.md) proposes an eight-hour course. The [business review](ideas/gujarati-ai-content/roast.md) recommends holding production until there is evidence of demand and a viable price.

**Status:** Awaiting founder approval. The official syllabus, classroom need and purchasing authority remain unverified.

## Quick start

1. Review the [plan and decision rules](tasks/plan.md#decision-rules). Agree on the start date, day-30 deadline, thresholds and time budget before starting.
2. Use the [checklist](tasks/todo.md) to verify the syllabus and qualify buyers in parallel. Document a specific teaching problem before preparing a sample.
3. At day 14, review the lesson and offer. At day 30, reconcile payments even if fewer than five meetings took place. Deliver every paid pilot under the agreed terms.

Each checklist task specifies the evidence needed to verify it. Running the optional local API does not start the study.

## Decision records

| Proposed decision | Question it addresses |
|---|---|
| [ADR-001: Lecturer-led delivery](docs/decisions/001-lecturer-led-delivery.md) | Can we test a practical lesson before investing in hosting or accounts? |
| [ADR-002: Paid pilot and production criteria](docs/decisions/002-paid-pilot.md) | What evidence warrants asking for annual orders or funding production? |
| [ADR-003: Evidence and privacy](docs/decisions/003-evidence-and-privacy.md) | How can we verify payments and classroom results while limiting personal data? |
| [ADR-004: Browser session](docs/decisions/004-browser-session.md) | How does the founder sign in without exposing credentials to page scripts? |

## Local study API and founder view

[GET /goal](docs/api/goal.md) serves a private summary matching the [OpenAPI contract](docs/api/openapi.yaml). The browser view at `http://127.0.0.1:8787/` renders the same decision, progress and production status. Its [design contract](docs/ui/design-contract.md) records the visual and accessibility choices. Use Node.js 24.2+ with no package installation or build. Run `node --test` for the test suite.

PowerShell local check (generates an ephemeral credential without printing it):

```powershell
$env:GOAL_TOKEN = node -p "require('node:crypto').randomBytes(32).toString('hex')"
$server = Start-Process node -ArgumentList 'server.mjs' -PassThru -NoNewWindow
Start-Sleep -Milliseconds 500
Invoke-RestMethod http://127.0.0.1:8787/goal -Headers @{Authorization="Bearer $env:GOAL_TOKEN"}
Start-Process 'http://127.0.0.1:8787/'
```

Open the browser URL and enter the generated token to sign in. Set `GOAL_DENIED_TOKEN` to a second random string to test the forbidden state. Without `GOAL_SNAPSHOT`, the service reports `AWAITING_APPROVAL`. For an approved study set that variable to the absolute path of a [private JSON snapshot](docs/api/goal.md#private-snapshot) before launching. Stop the server with `Stop-Process -Id $server.Id` and clear `$env:GOAL_TOKEN` when done. Keep credentials and data outside this repository. The process binds only to loopback; use HTTPS and appropriate access controls before any remote deployment.

## Updating the study

Use the checklist for progress and the plan for decision thresholds. The checklist names proposed evidence files under `ideas/gujarati-ai-content/validation/`. Keep identifying records and receipts in private storage. Record missing evidence as unknown.

When the founder approves a proposal, mark its record Accepted and add the approval date. If an accepted decision changes, add a numbered record explaining why and link the old record to its successor. Preserve the original terms and results of each sales test.
