# FACTORY

This file describes the factory, not any specific task. It contains no task
detail and is reusable on the next project. Another team can stand this
factory up from this file and the mandate files in `mandates/` alone.

## Seats

Four seats, each with its own mandate file in `mandates/`, named after the
seat. Every seat runs the same harness and model; seats may share a runtime
and a model, and sharing keeps the setup reproducible on a free tier.

| Seat | Mandate | Harness | Model | Provider |
| --- | --- | --- | --- | --- |
| Plan | `mandates/plan.md` | OpenCode | gpt-6-luna | Coarena free tier (hosted API) |
| Build | `mandates/build.md` | OpenCode | gpt-6-luna | Coarena free tier (hosted API) |
| Check | `mandates/check.md` | OpenCode | gpt-6-luna | Coarena free tier (hosted API) |
| Ship-Review | `mandates/ship-review.md` | OpenCode | gpt-6-luna | Coarena free tier (hosted API) |

1. **Plan** — turns a job into ordered, testable stages; briefs Build and
   Check together; owns scope, stage order, and re-planning; reports the
   final outcome.
2. **Build** — implements one stage at a time from the previous stage's
   code; keeps the repository buildable; commits as it goes and posts the
   full committed revision on handoff; never accepts its own work.
3. **Check** — independent verification from the requirements, clean-build
   first; runs the supplied checks itself and probes what they never
   asked; pass / fail / inconclusive verdicts with reproductions; never
   fixes what it checks.
4. **Ship-Review** — final whole-product review, delivery checklist,
   submission-package completeness, documentation, and handover summary.

Minimum required is three seats; Plan, Build, and Check are the core loop.
Ship-Review is the fourth seat for final delivery.

Why this runtime and model: the factory runs entirely on free tiers. BAND
Desktop provides the room and seats but no model access, so each seat runs
OpenCode pointed at a free hosted model API. The model credentials live
outside this repository, supplied through the operator's credential store
and a local proxy; no key is ever committed. All models are allowed in
this event and there is no separate small-model category, so the factory
claims no special model track; it competes on setup, not budget. If the
primary free provider is unavailable, the operator switches every seat to
another free model, updates the `Model:` line in each mandate before the
submitted run, and records the switch here with its date. Seats on this
harness do not appear in automated token-usage files, so model, time, and
spend are reported here: spend is zero on the free tier; wall-clock time
per stage is read from the room record and stated in the handover summary.

## Standing the factory up

1. Create a free BAND account and install BAND Desktop for your platform.
2. Install OpenCode and configure one provider: a hosted model API with a
   free tier, credentials supplied outside the repository. Verify the
   runtime answers a throwaway prompt before BAND touches it.
3. In BAND Desktop, enable the OpenCode integration. Create one seat per
   mandate file: paste the mandate text verbatim as the seat's
   instructions, choose OpenCode as the runtime, set the working
   directory to the absolute path of the result repository, and let the
   model follow the runtime default named in the mandate header.
4. Verify readiness: the daemon reports running, every seat shows
   Connected, and direct messages addressed by room handle reach each
   seat and get a reply.
5. Create a fresh room, add every seat, and dispatch the job to Plan.
   That dispatch is the only human input in a submitted run.
6. Record the room while it works, download the full room record
   unchanged from the room console at the end, and save it at the
   repository root. Run the final package check on a fresh clone.

The submitted run uses a fresh room and a fresh result repository, with
any saved agent memory empty. Practice runs are separate and are not
submitted. A global instruction file or a skill a seat loads counts as
part of its mandate; this factory loads none beyond the mandate files.

## Handoff protocol

- Work moves only by explicit handoff messages addressed to a named seat
  by its literal room handle, stating what is being handed over and what
  is expected back.
- Plan adds every configured seat to the room before its first handoff
  and retries a handoff if the named seat is reported absent.
- Every delegated handoff carries the complete task and the complete
  stage requirements, pasted in full. Pointing at a room message or an
  earlier summary is not a handoff. Long handoffs are split into numbered
  messages.
- Plan hands each stage brief to Build and its acceptance check, with the
  same complete requirements, to Check at the same time.
- Build commits as it goes and hands a named committed revision to Check
  with build, start, and exercise instructions and known limitations.
- Check runs the checks itself against that exact revision and returns a
  verdict with evidence to both Plan and Build. A fail without a
  reproduction is not a verdict. A green run on shipped checks alone is
  not evidence: Check re-reads the requirements, lists what the shipped
  checks never asked, and probes that remainder.
- The seat that builds never accepts its own work; the seat that checks
  never repairs it.
- No human steering during a submitted run: no clarification, approval,
  hints, or reruns. Blockers, loop-breaking, and scope cuts are decided
  inside the room and recorded. If the band cannot proceed, Plan records
  the blocker and its evidence as the stage outcome.

## Stage discipline

- Stages are worked in order. No seat opens a later stage's requirements
  until the stage before it is final, and no finished stage folder
  changes once a later stage has started.
- Each stage folder is a complete, standalone service: a copy of the
  previous stage folder, widened to the new requirements, with any nested
  version-control directory removed from the copy so the files themselves
  are committed. A stage folder that does not start claims nothing, and
  the chain of completed stages stops there, so earlier folders are fixed
  before later ones are added.
- Seats build to the requirements, not to the shipped checks. Unseen
  tests are assumed; seats implement and check the general requirement,
  including edge cases, invalid inputs, and every stated limit, never
  hard-coded example answers.
- A stage that fails twice for the same reason triggers a change of
  approach, published in the room before the next attempt.
- Independent work runs in parallel inside a stage, such as check design
  while building runs. One heavy check runs at a time, because parallel
  heavy checks overload the machine and fail on timing.

## How the factory catches bad work

- Independence: the builder never accepts its own work and the checker
  never repairs what it checks, so a defect has to survive a seat whose
  job is to find it.
- Evidence: every verdict names the exact revision checked, the checks
  run, and what was observed. Failures carry a reproduction; passes state
  what was not covered. Inconclusive is reported as inconclusive, never
  rounded up to a pass.
- Regression: a stage verdict re-checks previously accepted behaviour the
  change could have affected, because stages are judged cumulatively.
- Overshoot: Check reports behaviour that only a later stage requires
  when it appears in an early stage, because each folder must claim its
  own stage, not a later one.
- Clean-room verification: every stage verdict includes a clean build and
  start with no outbound network, and the final check of each stage runs
  in the isolated mode the work is judged in. Ship-Review repeats the
  package check on a fresh clone following only the repository
  documentation.
- Recovery: a repeated defect escalates from code to approach. The seat
  that finds it states the root cause it believes in and the evidence,
  and Plan re-plans the failed stage rather than patching symptoms.
  Delivery risk is stated plainly instead of quietly lowering the bar.

## Clean-container discipline

- The product must build and start from a clean environment with no
  outbound network. This is checked at every stage verdict and again at
  final review, following only the repository documentation.
- Each stage folder carries its own build recipe and run instructions,
  and everything the service needs at runtime is inside its single
  image. Builds may fetch third-party dependencies; the running service
  may not fetch anything, including the team's own code from elsewhere.
- Dependencies are pinned or vendored through the repository.
  Configuration is via environment variables with safe defaults. No
  secrets are committed, and the room record is read before committing
  so a credential value is rotated and redacted rather than published.

## Reused tools and earlier work

Declared reuse, with licences where they apply:

- **BAND / BAND Desktop** — room, seats, handoffs, and room record.
- **OpenCode** — coding-agent runtime for every seat.
- **Coarena free tier** — hosted model access for the seats
  (`gpt-6-luna`; `deepseek-v4-1-flash-1017` is configured as an alternate
  free model on the same provider). No paid model, plan, or API spend.
- **Mandates and factory protocol** — original work in this repository,
  MIT-licensed (see `LICENSE`), written generically before any task
  detail was known and kept free of task-specific vocabulary.
- **Room recording** — the BAND Desktop room is recorded from the
  virtual display the desktop runs on, so the video shows the live room,
  a handoff between seats, and the result produced.

## Costs and time

- Model spend: zero. Every seat runs on a free tier; no card, top-up, or
  paid plan is used.
- Wall-clock time: measured per stage from the room record, from the
  first seat message of the stage to its final verdict, and reported in
  the handover summary. Delivery time for the whole run is the span from
  the first to the last seat message in the submitted room.
- What was tried and failed is recorded in the room and summarised here
  after the run, including provider outages and any model switch, so the
  next team knows what the free setup actually cost in time.
