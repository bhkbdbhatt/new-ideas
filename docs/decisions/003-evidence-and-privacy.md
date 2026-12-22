# ADR-003: Keep private evidence separate from study results

## Status
Proposed

## Date
2026-12-22

## Context

The founder needs to verify institutional authority, receipts and learning outcomes. Shared notes containing contact details, bank records or individual marks would expose information that the [decision rules](../../tasks/plan.md#decision-rules) do not require.

## Decision

Use the files named in the [checklist](../../tasks/todo.md). Assign each college a stable ID. Keep the ID lookup, original correspondence, receipts and signed orders in private storage. Use dated evidence references in working files. Treat those references as potentially identifiable.

| Review | How to verify |
|---|---|
| Buyer access | Match each institution ID in `offers.csv` to a qualified entry in `buyers.csv`, meeting evidence and the offer version. Count each college once. |
| Payment | Verify a cleared institutional payment against its private receipt. Exclude duplicates, refunds and pending transfers. Record annual commitments separately in `orders.csv`. |
| Classroom | Record aggregate counts in `results.csv`. Confirm totals with the lecturer. Record the rubric version, fallback use and preparation time. |
| Costs | Record hours, rate and expenses in `costs.csv` from day one. Distinguish estimates from actual costs. Include unsuccessful outreach. |

### Proposed scoring convention

Count each attendee once. Classify unfinished work as incomplete. Among completed tasks, classify anyone who needed a hint as assisted. Split the remaining submissions into independently correct and independently incorrect. These four counts must sum to attendance.

Divide independently correct submissions by **all attendees**. For example, 16 independently correct, one independently incorrect, two assisted and one incomplete gives 16/20 = 80%, meeting the proposed class target. With zero attendees, report no result. Agree on the rubric before the first class.

## Alternatives considered

- **Keep every document in one shared folder.** Convenient to audit, but it gives each reader access to private records.
- **Keep only summary totals.** Minimises stored data, but makes duplicate payments and repeated presentations difficult to detect.

## Consequences

The founder must maintain the private lookup and reconcile references at each checkpoint. Aggregate results cannot track individual progress across lessons. Before collection, the founder still needs to choose private storage, decide who may access it and set a retention period.
