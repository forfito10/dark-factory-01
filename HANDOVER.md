# Handover Summary

This repository is the result of the Exposure factory run (submitted room
190f7b10-e022-4990-bb56-b001d363835f). Stage folders stage-1/ to stage-4/ are
present and buildable; what they claim is decided only by the official isolated
harness.

## Status (official harness, HEAD d2df04a, CI run 50262545665)
- Claimed stage: 1 (folder share 0.5). Highest contiguous: 0.
- Per-stage suites: stage-1 4/8, stage-2 0/12, stage-3 0/6, stage-4 error.
- Submission layout valid (room.json present, re-exported after the B2-fix session). Stage-1-only lock at the 18 Dec kill check; B2-fix raised stage-1 2/8 -> 4/8 across five pushes and stopped under the two-push no-movement rule. Remaining stage-1 failures share one root: exposures never open (range matching), which cascades to plan upgrades, summary risk, and the quarter simulation.

## What the factory caught
The harness exposed a Stage 1 token-contract mismatch the seats' local tests
missed: harness-issued feed/ops tokens did not resolve to a role, so authorized
calls failed 403 in cascade. The factory's checkpoint rule (Check reports the
official harness summary for the exact revision; fix rounds start from the
harness reset/token contract) is recorded in FACTORY.md.

## Build and run
Each stage folder carries its own Dockerfile and RUN.md. Follow stage-1/RUN.md
to build and run the Stage 1 service; later folders extend it.

## Costs
Model spend $0 (Google AI Studio free tier). Models and windows: usage.json.
Factory, mandates, and the model switch record: FACTORY.md and mandates/.
