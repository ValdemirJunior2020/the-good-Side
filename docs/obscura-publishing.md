# Obscura discovery → The Good Side (safe pilot)

**Status: opt-in / pending-review only.** This adds an independent path beside AIHOT. It does not modify the existing AIHOT selected-items workflow, its automatic approval rules, the scheduled Windows task, Google Sheets structure, or the mobile app.

## Data flow

Obscura website discovery → local Ollama screening → `world-research-last.json` → `world-submit.ts --submit` → authenticated `POST /worker/world-candidates` → existing Google Sheets `addNews` with `approval_status: pending` → existing admin editorial approval → public `/news` → iOS app.

The research worker does not publish. The new API endpoint does not call `setNewsStatus`. An administrator must approve a story before the public feed can show it.

## Test on Windows (from repo root)

```powershell
cd "C:\Users\nobody\Desktop\the-good-Side"
git fetch origin main
git restore --source=origin/main --staged --worktree -- services/api/src/index.ts services/research-worker/src/world-submit.ts services/research-worker/src/world-submit.test.ts
npm run check
npm test -w @goodside/research
npx tsx services/research-worker/src/world-submit.ts
```

The last command is a **preview**. It reads the latest saved JSON report, prints eligible story titles, and sends no requests. Existing server with `npm run dev -w @goodside/api` must reload the changed API code before the next stage.

## Opt-in pending submission

After reviewing preview output and ensuring the updated API is running locally:

```powershell
cd "C:\Users\nobody\Desktop\the-good-Side"
npx tsx services/research-worker/src/world-submit.ts --submit
```

The submit command uses the existing `RESEARCH_WORKER_KEY` and `API_URL` environment variables (default API URL `http://127.0.0.1:8788`); it refuses remote API URLs unless `WORLD_ALLOW_REMOTE_API=true` is explicitly set. Never put the worker key in a command, report, or Git repository.

Check the existing admin pending-news interface. Approval, not submission, makes the article visible in `/news`.

## Restrictions

- Only six explicit publisher identities and their approved HTTPS article URL paths qualify.
- Article dates must be within 14 days; Obscura metadata + displayed ASPCA dates remain the source of truth.
- Confidence and positivity must each be at least 85/100; misleading tragedy and unfinished-plan headlines are blocked.
- The API independently repeats hostname, category, article path, hash, freshness, and headline checks.
- Local model scores are *not* factual verification; human editorial review remains required.
- Existing `world-research-seen.json` remains unchanged by submitting a report; report preview can be rerun without re-crawling sources.
- No automatic scheduling is added in this pilot.
