# FACTORY — draft (finalise after BAND setup, before kick-off)

This file describes the factory, not any specific task. It contains no task
detail and is reusable on the next project.

## Seats

Four seats, each with its own mandate file in `mandates/`:

1. **Plan** (`mandates/01-plan.md`) — turns a job into ordered, testable
   stages; briefs Build and Check together; owns scope and re-planning.
2. **Build** (`mandates/02-build.md`) — implements one stage at a time;
   keeps the repository buildable; never accepts its own work.
3. **Check** (`mandates/03-check.md`) — independent verification from the
   brief, clean-build first; pass / fail / inconclusive verdicts with
   reproductions; never fixes what it checks.
4. **Ship / Review** (`mandates/04-ship-review.md`) — final whole-product
   review, delivery checklist, documentation and handover summary.

Minimum required is three seats; Plan, Build, and Check are the core loop.
Ship / Review is the optional fourth seat for final delivery.

## Handoff protocol

- Work moves only by explicit handoff messages addressed to a named seat,
  stating what is being handed over and what is expected back.
- Plan hands each stage brief to Build and its acceptance check to Check at
  the same time.
- Build hands a named repository version to Check with build/start/exercise
  instructions and known limitations.
- Check returns a verdict with evidence to both Plan and Build. A fail
  without a reproduction is not a verdict.
- The seat that builds never accepts its own work; the seat that checks
  never repairs it.
- No human steering during a submitted run. Blockers, loop-breaking, and
  scope cuts are decided inside the room and recorded.

## Stage discipline

- Stages are small, ordered, and each has a checkable outcome. A runnable
  skeleton comes first; partial completion should still leave a working
  product.
- Unseen tests are assumed. Seats implement and check the general
  requirement, including edge cases, never hard-coded example answers.
- A stage that fails twice for the same reason triggers a change of
  approach, published in the room before the next attempt.

## Clean-container discipline

- The product must build and start from a clean environment with no
  outbound network. This is checked at every stage verdict and again at
  final review, following only the repository documentation.
- Dependencies are pinned or vendored through the repository. Configuration
  is via environment variables with safe defaults. No secrets are committed.

## To complete after setup (do not guess these now)

- [ ] Runtime and model per seat, and why each was chosen
- [ ] Whether the entry claims a small-model track, and the organiser's
      definition it was checked against
- [ ] Room name / export location in this repository
- [ ] Reused tools, libraries, and earlier work, with licences
- [ ] How the room recording was produced
