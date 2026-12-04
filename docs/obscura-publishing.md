# Obscura → The Good Side (Ollama auto-approval)

This is a separate Obscura + Ollama news route **alongside** the existing AIHOT route. AIHOT behavior and existing Windows scheduled task are unchanged. No mobile changes.

## Flow

Obscura browses approved publisher sites → local Ollama screens → local report → `world-submit.ts --submit` → authenticated `POST /worker/world-candidates` → backend **independently** verifies publisher host/path, positive scores (both ≥85), freshness (14 days), headline exclusion rules and content ID → Google Sheets `addNews` → `setNewsStatus(approved)` with `ollama-obscura-auto-editor` → public API `/news` → iOS app.

Previously rejected stories remain rejected; duplicates already approved remain approved. No manual approval is required for newly qualifying stories. Model screening is not independent verification: restrictive source, recency and content checks still apply.

## Run on Windows

```powershell
cd "C:\Users\nobody\Desktop\the-good-Side"
git fetch origin main
git restore --source=origin/main --staged --worktree -- services/api/src/index.ts services/research-worker/src/world-submit.ts services/research-worker/src/world-submit.test.ts
npm run check
npm test -w @goodside/research
npx tsx services/research-worker/src/world-submit.ts
```

The last command is preview only.

To submit the current *saved report* (not a new crawl) to the **running, updated** API:

```powershell
cd "C:\Users\nobody\Desktop\the-good-Side"
npx tsx services/research-worker/src/world-submit.ts --submit
```

The command now looks for `RESEARCH_WORKER_KEY` in the worker's own `.env`, repo-root `.env`, and (only if missing) the API's local `.env`; it reads **only that key** from the API config. The key must match the running API's configured key. Never share the value.

If the API is running without watch/reload, restart its existing Node process to load the new endpoint. The API uses local `http://127.0.0.1:8788` by default; remote API use is disabled unless `WORLD_ALLOW_REMOTE_API=true` is explicitly set.

Check `http://127.0.0.1:8788/news` or the existing app for the approved articles. No mobile rebuild is necessary if the same backend serves the mobile app.

This pilot does **not yet schedule** the Obscura scan: only the existing AIHOT schedule is unchanged. Add recurring scheduling separately after successful end-to-end delivery.

## Safeguards

- Exact approved publisher identities and HTTPS hosts/path prefixes.
- 14-day freshness required, valid original publication date.
- Ollama confidence and positivity at least 85/100; exclude tragedy headlines, incomplete plans, and speculative drafts.
- Existing rejections are not overwritten and duplicate IDs remain stable.
- The mobile app sees articles only if its configured API is reading the same database.
