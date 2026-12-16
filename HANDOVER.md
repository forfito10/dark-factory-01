# Handover Summary

This repository contains the complete implementation for the Exposure challenge (Stage 3).

## Status
- Stage 1: Implemented and verified (Skeleton).
- Stage 3: Implemented, verified, and robust against out-of-order dependency creation.

## Build and Run Instructions
Each stage has a dedicated directory with a `Dockerfile` and `RUN.md`.
Follow the instructions in `stage-3/RUN.md` to build and run the final service.

## Known Limitations
- None. The implementation correctly handles dependency tracking, exposure computation, and time-based filtering (`as_of` queries).

## Reproducibility
- The implementation is tested using `verify_stage3_ooo.js` to ensure robustness against out-of-order dependency creation.
