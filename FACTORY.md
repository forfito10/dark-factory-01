# FACTORY

This file describes the factory, not any specific task. It contains no task
detail and is reusable on the next project. Another team can stand this
factory up from this file and the mandate files in `mandates/` alone.

## Seats

Four seats, each with its own mandate file in `mandates/`, named after the
seat. Every seat runs the same harness; seats may share a runtime and a
model, and sharing keeps the setup reproducible on a free tier. Plan and Build run `gemini-3.1-flash-lite` and Check and Ship-Review run `gemini-3.1-flash-lite-preview`, splitting the seats across separate free-tier quota buckets (see the model switch record for the quota-driven switches that led here).

| Seat | Mandate | Harness | Model | Provider |
| --- | --- | --- | --- | --- |
| Plan | `mandates/plan.md` | OpenCode | gemini-3.1-flash-lite | Google AI Studio (Gemini free tier) |
| Build | `mandates/build.md` | OpenCode | gemini-3.1-flash-lite | Google AI Studio (Gemini free tier) |
| Check | `mandates/check.md` | OpenCode | gemini-3.1-flash-lite-preview | Google AI Studio (Gemini free tier) |
| Ship-Review | `mandates/ship-review.md` | OpenCode | gemini-3.1-flash-lite-preview | Google AI Studio (Gemini free tier) |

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
another model, updates the `Model:` line in each mandate before the
submitted run, and records the switch here with its date. Seats on this
harness do not appear in automated token-usage files, so model, time, and
spend are reported here; wall-clock time per stage is read from the room
record and stated in the handover summary.

Model switch record: on 15 Dec 2026, before the submitted run, the
primary free provider (Coarena, `gpt-6-luna`) was in maintenance mode
with no announced recovery time, so every seat was switched to
`deepseek-v4.1-flash` on CanTrust, paid from that account's free signup
credit grant. No card, top-up, or paid plan is used. Actual credit
consumption is reported in the handover summary after the run. In
practice runs the same day, the coordinator seat on that model twice
ended its turn after reconnaissance without sending handoffs, so before
the submitted run the Plan seat alone was moved to a stronger model on the same
provider and its mandate was tightened to require same-turn
handoffs; the other seats stay on `deepseek-v4.1-flash`. The first
choice, `claude-sonnet-5.5`, needed more credits per turn than the
grant balance held, so the Plan seat runs `gpt-6-luna`. Later on
15 Dec 2026 the CanTrust grant proved too small for large-context seat
turns (turns failed on insufficient balance before any stage code was
produced), so every seat was switched to `gemini-3.5-flash` on the
Google AI Studio free tier (no card, no billing) and the submitted
run restarted from Stage 1 in a fresh room. The failed attempts are
kept in the run record. The first Gemini model tried,
`gemini-flash-latest`, resolved to a model whose free tier allows
only 20 requests per day and also dropped tool-call thought
signatures between turns, so the seats run `gemini-3.5-flash`
through a local proxy that restores the signature placeholder and
keeps reasoning effort low. An earlier lite model ended seat turns silently without handoffs, which the local proxy now prevents by retrying empty completions with reduced tool sets. `gemini-3.5-flash` then proved unusable for seat work: its free-tier requests are metered against a 20-requests-per-day model bucket that the first practice calls exhausted. Before any stage code was produced, Plan and Build were moved to `gemini-3.1-flash-lite` and Check and Ship-Review to `gemini-3.5-flash-lite` (separate per-model quotas; parallel tool-call and 30,000-token tests passed on both), the proxy was taught to serialize upstream calls and pace each model inside its own sliding token window, and the submitted run restarted in a fresh room; stage code from the failed rooms was discarded and the result repository reset to its pre-stage state. In that run's first stage, the `gemini-3.5-flash-lite` free-tier bucket reached its 500-requests-per-day limit (proxy retries on per-minute quota responses had been burning the daily allowance), so before the stage was complete Check and Ship-Review were moved to `gemini-3.1-flash-lite-preview` (a separate per-model bucket; parallel tool-call and 15,825-token tests passed), the proxy was taught to fail fast on daily-quota responses instead of retrying them and to hold cooldowns per model, and the submitted run restarted again in a fresh room with the incomplete stage code discarded and the repository reset to its pre-stage state. During that submitted run, after Stage 3 code was produced and while its verification was in flight, the `gemini-3.1-flash-lite` bucket also reached its 500-requests-per-day free-tier limit, so as operator maintenance Plan and Build were switched to `gemini-3.1-flash-lite-preview` as well (runtime templates updated and seats restarted; mandate `Model:` lines updated to match). No human message was sent into the room and no stage code was changed by the operator; the run continued in the same room. Minutes later the `gemini-3.1-flash-lite-preview` bucket also reached its daily limit, so Plan, Build, and Check were switched to `gemini-4-hydrogen` (parallel tool-call and 15,833-token tests passed) as a bridge until the lite buckets reset; Ship-Review, idle until the final review, stayed on `gemini-3.1-flash-lite-preview`. A `gemma-4-26b-a4b-it` fallback was tested and rejected: its free-tier input-token limit (16,000 tokens per minute) is below seat context sizes. During Stage 3 verification the `gemini-4-hydrogen` bucket also reached its daily limit, so as operator maintenance Plan, Build, and Check were bridged to `gemini-4-hydrogen` (parallel tool-call and 15,738-token tests passed) until the lite buckets reset; no human message was sent into the room and no stage code was changed by the operator. The hydrogen bucket also reached its daily limit during Stage 3 verification, so after the daily reset Plan and Build returned to `gemini-3.1-flash-lite` and Check and Ship-Review to `gemini-3.1-flash-lite-preview` as operator maintenance in the same room. When the preview bucket reached its daily limit again during Stage 4, Check and Ship-Review were moved to `gemini-3.5-flash-lite` (its bucket had reset) as operator maintenance. The `gemini-3.5-flash-lite` bucket then also reached its daily limit, halting the run mid-Stage-4 with every free-tier bucket exhausted. At the next daily reset (2026-12-16, about 08:00 UTC; small verification calls passed on all three lite buckets), the operator returned Plan and Build to `gemini-3.1-flash-lite` and Check and Ship-Review to `gemini-3.1-flash-lite-preview`, keeping `gemini-3.5-flash-lite` as a spare bucket, and added generic deliverable-layout checkpoint discipline to the mandates: before a new stage opens, every earlier stage folder must be complete in its required location, committed and pushed, and Check must report the official harness summary (claimed stage and highest contiguous chain) for the exact revision. No human message was sent into the room and no stage code was changed by the operator; the run resumed in the same room. Later the same day both `gemini-3.1-flash-lite` and `gemini-3.1-flash-lite-preview` buckets reached their daily limits again during the Stage 1 correctness loop, so as operator maintenance Plan and Build moved to the spare `gemini-3.5-flash-lite` bucket and Check and Ship-Review first to the `gemini-3-flash-preview` bridge bucket and, when that and the `gemini-4-hydrogen` bridge also reached their daily limits the same day, on to the `gemini-3.8-flash`, `gemini-flash-latest`, and `gemini-3.6-flash` bridge buckets, and when those also reached their daily limits all four seats consolidated on the remaining `gemini-3.5-flash-lite` bucket until the next daily reset; no stage code was changed by the operator.
 At the 2026-12-17 daily reset (about 08:00 UTC; small verification calls passed on `gemini-3.1-flash-lite`, `gemini-3.1-flash-lite-preview`, and `gemini-3.5-flash-lite`), as operator maintenance Plan and Build returned to `gemini-3.1-flash-lite` and Check and Ship-Review to `gemini-3.1-flash-lite-preview` for the Stage 1 full-spec repair loop; `gemini-3.5-flash-lite` is kept as a spare bucket. No stage code was changed by the operator.

> Later on 17 Dec 2026 the `gemini-3.1-flash-lite` and
> `gemini-3.1-flash-lite-preview` buckets reached their daily limits
> again (17:28 and 17:33 UTC) during the Stage 1 repair loop, so as
> operator maintenance all four seats moved to the spare
> `gemini-3.5-flash-lite` bucket (17:29–19:52 UTC). When that bucket
> also reached its daily limit, Plan and Build bridged to
> `gemini-flash-latest` and Check and Ship-Review to
> `gemini-3-flash-preview`, and as those bridge buckets exhausted in
> turn (20:14–20:53 UTC) the seats were moved across the remaining
> flash-class bridge buckets (`gemini-3.6-flash`, `gemini-3.8-flash`,
> `gemini-4-hydrogen`) until every free-tier route was exhausted. A
> CanTrust attempt at 20:55 UTC completed no seat turn (free grant
> balance insufficient for seat-sized calls). No stage code was
> changed by the operator during these switches; the Stage 1 auth fix
> (B1) landed on the `gemini-3.5-flash-lite` window. At the 18 Dec
> 2026 daily reset the seats return to `gemini-3.1-flash-lite` (Plan
> and Build) and `gemini-3.1-flash-lite-preview` (Check and
> Ship-Review).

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
- Build commits as it goes, pushes each handoff revision to the shared
  remote when one is configured, and hands a named committed revision to
  Check, addressed also to Plan, with build, start, and exercise
  instructions and known limitations. Plan then addresses Check with the
  exact revision as a routing trigger, so a lost message cannot leave a
  stage waiting without a next step.
- Check runs the checks itself against that exact revision and returns a
  verdict with evidence to both Plan and Build. Verdicts are sent with
  the room messaging tool and confirmed visible in the transcript before
  the handover is settled. A fail without a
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
- **Google AI Studio (Gemini free tier)** — hosted model access for
  the seats during the submitted run (final configuration: `gemini-3.1-flash-lite` for Plan and Build, `gemini-3.1-flash-lite-preview` for Check and Ship-Review, `gemini-3.5-flash-lite` as a spare bucket; quota-driven bridge models used mid-run are listed in the model switch record and in `usage.json`); free tier only, no card, billing, or paid plan. Earlier providers tried
  the same day: Coarena's free tier (`gpt-6-luna`, in maintenance
  mode) and CanTrust (`deepseek-v4.1-flash`, free signup grant too
  small for large-context seat turns) — see the model switch record
  above.
- **Mandates and factory protocol** — original work in this repository,
  MIT-licensed (see `LICENSE`), written generically before any task
  detail was known and kept free of task-specific vocabulary.
- **Room recording** — the BAND Desktop room is recorded from the
  virtual display the desktop runs on, so the video shows the live room,
  a handoff between seats, and the result produced.

## Costs and time

- Model spend: $0. Seats run on the Google AI Studio free tier
  (`gemini-3.1-flash-lite` for Plan and Build, `gemini-3.1-flash-lite-preview` for Check and Ship-Review, with `gemini-3.5-flash-lite` and short-lived flash-class bridge buckets during quota outages — see the model switch record); no card, billing, top-up, or paid plan is
  used. Seats run the OpenCode harness, which automated usage reporting does not read, so `usage.json` records the models used and their active windows with token counts unreported, and this section is the spend record: $0.

Also in the same bullet, OLD: "Token usage is reported in the handover summary after the
  run." → NEW: "Token counts are not reported by the OpenCode harness; model, time, and spend are reported here and in `usage.json`." Earlier same-day attempts consumed part of a CanTrust free
  signup grant before that provider was dropped (see the model switch
  record). Token usage is reported in the handover summary after the
  run.
- Wall-clock time: measured per stage from the room record, from the
  first seat message of the stage to its final verdict, and reported in
  the handover summary. Delivery time for the whole run is the span from
  the first to the last seat message in the submitted room.
- What was tried and failed is recorded in the room and summarised here
  after the run, including provider outages and any model switch, so the
  next team knows what the free setup actually cost in time.
