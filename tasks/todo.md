# Gujarati AI Content Studio — execution checklist

[Plan and decision rules](plan.md). Proposed file names below are relative to `ideas/gujarati-ai-content/validation/`. Keep identifying details and receipts in private storage; reference them by ID. Repeat buyer and classroom tasks once per college. Log hours and costs in `costs.csv` throughout.

- [ ] Founder approves the plan, start date, day-30 deadline and time budget.

## Task 1: Verify the teaching requirement

Identify the official basis for one sample lesson.

**Acceptance criteria**
- [ ] Record issuing body, date, URL, page and applicability for the official syllabus and any purchasing rule.
- [ ] Quote one learning outcome and list matching free materials or searches made.

**Verification:** Reopen each source and check the quoted text. Flag anything supported only by news.

**Dependencies:** None. **Files:** `sources.md`. **Scope:** S.

## Task 2: Qualify prospective buyers

Contact colleges in small batches until five distinct institutions qualify or the deadline passes.

**Acceptance criteria**
- [ ] For each prospect record Level-1 teaching status, Gujarati-medium cohort, ₹25,000 approval authority and evidence date.
- [ ] Separate confirmed buyers, unverified leads and disqualified colleges. Record the introduction route and next contact.

**Verification:** Check each confirmed entry against a dated response from the institution. A directory listing alone is insufficient.

**Dependencies:** None. **Files:** `buyers.csv`, `costs.csv`. **Scope:** S per batch.

## Checkpoint A — day 7

- [ ] Review official evidence and buyer count. Continue outreach if fewer than five qualify. Hold lesson production until an outcome and a classroom gap are documented.

## Task 3: Observe current teaching practice

Ask a lecturer to walk through the last comparable class before pitching.

**Acceptance criteria**
- [ ] Record current materials, preparation minutes, a specific student difficulty and the workaround, including any evidence that the current approach works well.
- [ ] Identify a gap linked to task 1 or explicitly record that none was found.

**Verification:** Read the summary back to the lecturer and record corrections.

**Dependencies:** 1, one qualified institution from 2. **Files:** `interviews.md`, `costs.csv`. **Scope:** S per interview.

## Task 4: Rehearse one Gujarati practical

Prepare a 20-minute lesson addressing the observed gap.

**Acceptance criteria**
- [ ] Include a short demonstration, independent task, answer key and offline equivalent aligned to the selected outcome.
- [ ] Define observable pass criteria before testing. Proposed class target: at least 80% of attendees complete the task correctly without hints.

**Verification:** Have a Gujarati-speaking lecturer run the lesson from the guide within 20 minutes and check that the offline version can be scored with the same rubric.

**Dependencies:** 3, documented gap. **Files:** `lesson.md`, `exercise.md`, `rubric.md`, `costs.csv`. **Scope:** M.

## Task 5: Prepare the written pilot offer

Define the trial, annual proposal and likely delivery costs.

**Acceptance criteria**
- [ ] Specify one classroom session, access method, delivery date options, payment and cancellation terms, and proposed annual access expiry.
- [ ] Show the ₹2,500 credit and estimate sales, delivery, hosting and support costs including founder hours. Label assumptions.

**Verification:** Confirm ₹2,500 + ₹22,500 = ₹25,000. Check that no undelivered course or official endorsement is presented as available.

**Dependencies:** 3. **Files:** `offer.md`, `costs.csv`. **Scope:** S.

## Checkpoint B — day 14

- [ ] Review the timed lesson, offline fallback, scoring rule and written offer. Approve one version for all five presentations.

## Task 6: Present the offer

Show each qualified approver the current alternative and sample, then ask for a paid pilot.

**Acceptance criteria**
- [ ] Record distinct institution ID, approver role, meeting date, offer version and response.
- [ ] Capture objections, payment process, expected decision date and follow-up action.

**Verification:** Match each counted presentation to dated meeting notes and written terms sent. Exclude unanswered emails.

**Dependencies:** 2 per buyer, 4, 5 and checkpoint B. **Files:** `buyers.csv`, `offers.csv`, `costs.csv`. **Scope:** M per meeting.

## Task 7: Close the 30-day sales test

Reconcile presentations and payments at the deadline, even if the target was missed.

**Acceptance criteria**
- [ ] Count unique qualified presentations, cleared payments, pending decisions and declines. Record blockers if no offer was made.
- [ ] Apply the first applicable decision rule in the plan and record the next action.

**Verification:** Match each payment to a private receipt reference and exclude duplicate, refunded or pending payments.

**Dependencies:** Day 30 and available evidence from 1–6. **Files:** `offers.csv`, `decision.md`. **Scope:** S.

## Checkpoint C — day 30

- [ ] Review the result with the founder. Separate weak buyer access from zero sales after five presentations. Confirm delivery dates for every outstanding paid pilot.

## Task 8: Deliver each paid pilot

Run the promised class as soon as payment and scheduling permit.

**Acceptance criteria**
- [ ] Record attendance, independent passes, independent incorrect answers, assisted completions, incomplete tasks, lecturer preparation time and delivery cost. See the [proposed scoring convention](../docs/decisions/003-evidence-and-privacy.md#proposed-scoring-convention).
- [ ] Compare the result with the agreed target and document failures or use of the fallback.

**Verification:** Reconcile mutually exclusive student outcomes to attendance and confirm the anonymous totals with the lecturer.

**Dependencies:** 6 and a cleared payment for that college. **Files:** `results.csv`, `costs.csv`. **Scope:** S per class.

## Task 9: Evaluate annual production

After the sales threshold is met, present results to pilot buyers and request written annual commitments.

**Acceptance criteria**
- [ ] Record the annual decision, price, scope, authorised signatory role and conditions. Distinguish a signed order from verbal interest.
- [ ] Calculate first-year contribution per college: ₹25,000 less acquisition, pilot delivery, onboarding, hosting and support. Allocate all outreach costs across signed annual customers. With zero orders, report acquisition cost per customer as unknown.
- [ ] Estimate fixed production cost. For positive contribution, divide fixed cost by contribution and round up to whole colleges for break-even; otherwise flag the price as unsustainable.

**Verification:** Recalculate from the cost log and order references. Count the pilot credit only once and include unpaid founder time.

**Dependencies:** 7 with at least two paid pilots, 8 for participating colleges. **Files:** `orders.csv`, `costs.csv`, `decision.md`. **Scope:** M.

## Checkpoint D — final review

- [ ] Confirm all paid sessions were delivered or resolved under the offer terms. Record any conditional tasks that did not apply.
- [ ] Keep production on hold unless classroom results, written annual demand, positive contribution and a credible break-even volume support founder approval.
