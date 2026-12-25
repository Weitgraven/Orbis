# Handover between the PC chat and the Mac chat

Two Claude Code chats work on this repo: one on the Windows PC, one on the Mac. They do not share conversation or memory. This file and git are how they coordinate. The owner speaks Dutch; code, docs and UI stay English.

## Rules

1. Start of a task: `git pull --rebase`, then read this file.
2. Only change files for the task listed under your machine. If it is unclear who owns a file, ask the owner.
3. End of a task: update this file, commit, `git push`.
4. A chat does not see new commits by itself. Tell the owner when the other machine has something to do.
5. The project rules in `CLAUDE.md` apply to both, including waiting for the owner's go-ahead between phases.
6. Never commit keys, tokens or personal data.

## Current state (2026-12-25)

- Phase 0 passes on Windows (see `phase-0.md`). The macOS benchmark passes too; the recommendation is Tauri (see `phase-0.md`).
- Phase 1 has not been approved.

## Tasks

**Mac chat**
- [x] Follow "Run it on a Mac" in `phase-0.md`.
- [x] Copy `orbis-benchmark-macos-*.json` from Downloads to `docs/benchmarks/` and commit it.
- [x] Add a macOS results section to `phase-0.md` next to the Windows one, including what the owner noticed (stutter, fan, memory).

**PC chat**
- [x] After the Mac results are pushed: recommend Tauri or Electron.

## Log

- 2026-12-25, PC: phase 0 done on Windows; repo uploaded for the Mac test.
- 2026-12-25, Mac: 10-minute benchmark passes on an M3 Pro; results in `phase-0.md`. The owner noticed no stutter or fan noise. Next: PC chat recommends Tauri or Electron.
- 2026-12-25, PC: recommended Tauri. Waiting for the owner to approve phase 1.
