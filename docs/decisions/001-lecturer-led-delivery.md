# ADR-001: Test one lecturer-led Gujarati practical

## Status
Proposed

## Date
2026-12-22

## Context

The [business review](../../ideas/gujarati-ai-content/roast.md) found no documented example of faculty-made lessons failing. A full course would commit production time before anyone has verified the syllabus or observed a teaching problem.

## Decision

First verify one official learning outcome and ask a lecturer to demonstrate the current approach. If that reveals a gap, prepare one 20-minute Gujarati lesson with a demonstration, independent exercise and answer key. Use existing presentation tools. Have a Gujarati-speaking lecturer rehearse it and score a printed fallback with the same rubric.

## Alternatives considered

- **Produce the eight-hour course first.** Buyers could inspect full coverage, but a change to the syllabus or teaching approach could require extensive rework.
- **Build a hosted trial with student accounts.** This could test access controls and individual progress tracking. It also introduces login support and student data handling before a buyer has committed.

## Consequences

The pilot can measure independent task completion and lecturer preparation time. A single class cannot establish improvement over existing materials without a comparison. Hosted access, expiry, renewal and the rest of the syllabus remain untested. Revisit delivery architecture if a buyer requires individual access or auditable completion records.

See [tasks 3–4](../../tasks/todo.md#task-3-observe-current-teaching-practice) and [the scoring proposal](003-evidence-and-privacy.md).
