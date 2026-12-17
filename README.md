# Dark Factory

Team KingRadum (solo), Dark Factory Hackathon by Starfield Labs with BAND.
Track: Exposure. This repository is the factory's result repository: the
generic mandates and factory description the band runs on, the room record
of the submitted run, and one complete service folder per finished stage.

A multi-agent dark factory on BAND: a team of coding-agent seats that
plans the work, builds it, checks its own results, and hands over a
finished product — with no human steering during a submitted run.

## Seats

Four seats, each with its own generic mandate file in `mandates/`:

1. **Plan** (`mandates/plan.md`) — turns a job into ordered, testable
   stages; briefs Build and Check together; owns scope and re-planning.
2. **Build** (`mandates/build.md`) — implements one stage at a time;
   keeps the repository buildable; never accepts its own work.
3. **Check** (`mandates/check.md`) — independent verification from the
   brief, clean-build first; pass / fail / inconclusive verdicts with
   reproductions; never fixes what it checks.
4. **Ship-Review** (`mandates/ship-review.md`) — final whole-product
   review, delivery checklist, documentation and handover summary.

The mandates are deliberately generic: another team building something
completely different could use them as-is. See `FACTORY.md` for the
handoff protocol, stage discipline, and clean-container discipline.

## How to run

1. Create a free account at [app.band.ai](https://app.band.ai) and
   install BAND Desktop (macOS, Windows, or Linux) from the
   [install guide](https://docs.band.ai/band-desktop/install).
2. Connect a coding-agent runtime you already have access to (for
   example OpenCode) in BAND Desktop under Settings > Integrations.
   BAND does not provide model access; each seat uses your own runtime
   and model configuration, supplied via environment variables — never
   commit keys or credentials to this repository.
3. Create one seat per mandate file: Agents > New agent, paste the
   mandate text verbatim as the seat's Instructions, choose the runtime,
   and set the working directory to your clone of this repository.
4. Verify readiness: `band daemon status` and `band doctor` should
   report OK, and every seat should show Connected.
5. Create a room, add the seats, and hand the job to Plan with an
   explicit addressed message. Work then moves only by named handoffs:
   Plan briefs Build and Check, Build hands a named repository version
   to Check, and Check returns a verdict with evidence.

## Repository layout

- `README.md` — team, track, and how to read this repository.
- `FACTORY.md` — the factory: seats, design choices, costs, and how it
  catches bad work. Enough, with `mandates/`, to stand the factory up.
- `mandates/` — one generic mandate file per seat, named after the seat,
  each naming the harness and model the seat runs.
- `room.json` — the submitted run's room, downloaded unchanged from the
  BAND console (full session), added when the run finishes.
- `usage.json` — model usage for the run, added before submission.
  Seats on the OpenCode harness do not appear in automated usage files,
  so their model, time, and spend are also reported in `FACTORY.md`.
- `stage-1/` to `stage-4/` — one complete, buildable service per finished
  stage, each with its own `Dockerfile`, `RUN.md`, and source, added by
  the band during the run. Each stage folder is the previous one carried
  forward and extended.

## Reused tools and models

Declared reuse, per hackathon rules:

- **BAND / BAND Desktop** — room, seats, handoffs and recording.
- **OpenCode** — coding-agent runtime for every seat.
- **Google AI Studio (Gemini free tier)** — model access used by the
  seats during the submitted run (`gemini-3.1-flash-lite` for Plan and
  Build, `gemini-3.1-flash-lite-preview` for Check and Ship-Review,
  `gemini-3.5-flash-lite` as a spare bucket; quota-driven bridge models
  are recorded in `FACTORY.md` and `usage.json`); free tier only, no
  card, billing, top-up, or paid plan. Earlier same-day attempts used
  Coarena's free tier (`gpt-6-luna`, in maintenance mode) and CanTrust
  (`deepseek-v4.1-flash`, free signup grant too small for large-context
  seat turns) before any stage code was produced. Model credentials are
  supplied outside this repository and are never committed.
- **Mandates and factory protocol** — original work in this repository,
  MIT-licensed (see `LICENSE`).

## Container check

Every stage folder must build and run from a clean container with no
outbound network, following only its `RUN.md`. CI
(`.github/workflows/container-check.yml`) builds each stage folder's
image and starts it with `--network none`, then checks the container is
running (or exited cleanly) and prints its logs. Until a stage folder
lands, the job passes with a notice.

## Licence

MIT — see `LICENSE`.
