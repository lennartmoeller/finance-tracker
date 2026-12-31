# Agent setup

Why Claude Code runs Docker Compose outside its sandbox in this repository.

## Claude Code runs Docker Compose outside its sandbox

**Id:** b2eb1c85-db57-44b1-8669-5837a5320190
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** conversation, 2026-12-31; Claude Code 2.1.358 and its docs, tried with made-up files, 2026-12-31
**Revisit when:** Claude Code's sandbox can start containers without opening Docker

`.claude/settings.json` excludes `docker compose` from Claude Code's sandbox, which the maintainer turns on in every folder and which closes Docker.

**Reason:** the database, the migrate step and the backend run through Compose, so agents test changes to them without help.

**Rejected alternative:** the maintainer runs Compose, and agents use only the frontend's mock mode, which tests no change to the database.

**Rejected alternative:** all Docker commands outside the sandbox.

**Consequence:** a container can mount any folder, so an agent that changes `compose.yaml` could reach files the sandbox closes; only Claude Code's own review of a command guards against that.

**Consequence:** a call leaves the sandbox only when `docker compose` is all of it, which `CLAUDE.md` tells agents.
