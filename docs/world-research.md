# Worldwide Obscura news discovery — safe pilot

This is a **separate multi-category research engine**, not a replacement for
the working AIHOT collector. The existing scheduler, automatic publishing,
Google Sheets integration, Docker, Ollama settings, Node API, React Native app,
and EAS build configuration remain untouched.

## Sources

The starter registry at \`services/research-worker/world-sources.json\` includes
NASA (science), NIH (medical), NOAA (environment), ASPCA (animals), UNICEF
(community), and U.S. Fish & Wildlife Service (wildlife).

The crawler reads their public listing pages with the installed Obscura
v0.2.8 Windows browser, discovers URLs matching source-specific patterns,
checks metadata publication dates, extracts page evidence, and asks the
existing local Ollama model to classify articles.

Publisher inclusion in the research registry is **not** a grant of reuse rights.
Review terms and robots policies before enabling unattended high-volume
access or using any source for automatic publishing. Never circumvent 403
responses, access controls, or paywalls.

## Test without affecting live news

From the project root in Windows PowerShell:

\`\`\`powershell
npx tsx services/research-worker/src/world-research.ts
\`\`\`

You can also run regression tests:

\`\`\`powershell
npm test -w @goodside/research
\`\`\`

The default run checks at most 2 new links per source (up to 5 with
\`WORLD_RESEARCH_MAX_PER_SOURCE\`) and requires a real article date within
14 days (\`WORLD_RESEARCH_MAX_AGE_DAYS\`, maximum 30).

Run reports and reviewed URL fingerprints are written locally under
\`services/research-worker/data/\`. Back up this directory if you rely on
cross-run duplicate suppression.

## What is not enabled yet

The results are **research candidates only**. They are **not** submitted to
the API or AIHOT, do not alter Google Sheets and are not visible to iOS users.
The original API still explicitly accepts only Positive News from its
automated research worker. That independent protection remains intact.

Before enabling publishing: test actual extraction from every source, verify
publisher-specific rights, add proper canonical and story-level deduplication,
validate source claims independently (especially medical research), allowlist
approved publisher domains in the backend, and trial with a controlled
feature flag and rollback. Do not hook this into the existing 30-minute
scheduled task before a successful local run.

The iOS app's contract and App Store-reviewed build do not change.
