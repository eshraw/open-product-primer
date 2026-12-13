---
status: done
blocked_by: []
outcomes:
  - id: tasks_completed_per_user
    name: "Tasks completed per active user, first week"
    baseline: 0
    target: 5
    timeframe: "7 days post-launch"
    launch_date: "2026-06-16"
    source:
      type: manual
    segment: null
---
# Decision: BET-001 Add core task CRUD to the todo app

## Status
- Date: 2026-06-01
- Owner: Demo Author
- Review date: 2026-06-15

## Door type
- [x] 2-way door (reversible — safe to try, easy to undo)
- [ ] 1-way door (hard to reverse — requires higher confidence before committing)

## Risk profile
- **Value risk**: Low — Add/complete/delete is the minimum loop any todo app needs; without it there's nothing to test with users.
- **Usability risk**: Low — Well-understood interaction pattern, no novel UX to validate.
- **Feasibility risk**: Low — Local-only storage per PDR-002, no new infrastructure.
- **Business viability risk**: Low — Internal demo product, no revenue or legal exposure.

## Why now
- Nothing else can be built or demoed until the core task loop exists — every later bet (lists, due dates) depends on tasks existing first.

## Alternatives considered
- Start with a richer feature (due dates, priorities) before basic CRUD — rejected: no product to test the richer feature against yet.

## Expected outcomes
- A user can add, complete, and delete a task end to end — baseline (nothing exists) → target: all three actions work reliably, verified by manual testing, within this bet.

## Kill criteria / rollback trigger
- N/A — foundational bet, not killable without killing the product.

## Links
- PDRs: PDR-002
- OpenSpec change: N/A (native oprim spec)
- Spec (delta): oprim/bets/_closed/BET-001-add-core-task-crud-to-the-todo-app/specs/task-management/spec.md

## Outcome

### 2026-06-24 KPI review

**Reviewed by:** Demo Author

| Metric | Baseline | Target | Actual | Status |
|--------|----------|--------|--------|--------|
| Tasks completed per active user, first week | 0 | 5 | 7 | hit |

#### Decision quality
Shipping the smallest loop first paid off: testers used it daily, and the most common complaint (a long flat list is hard to scan) became BET-002.

#### Actions
- [x] Record the verdict: close the bet as done or killed
- [x] Update affected PDRs
- [x] Re-sequence impacted bets
