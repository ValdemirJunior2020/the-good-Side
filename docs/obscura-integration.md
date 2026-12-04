# Obscura research adapter (isolated pilot)

## Status

**Read-only pilot. No automatic news submissions.** The existing AIHOT collector,
Ollama screening, Google Sheets publishing API, Windows scheduled task, and iOS
app are unchanged.

The official **v0.2.8** Obscura Windows x86_64 archive is pinned. The local
installer downloads the official GitHub archive and SHA256SUMS and checks the
archive before extraction. No global PATH changes or separate Ollama instance.

### Windows

From the repository root:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\install-obscura.ps1
```

Once installed, perform a **read-only** smoke test:

```powershell
npm run obscura:preview -w @goodside/research -- https://www.positive.news/
```

This prints up to 1800 characters of public page text. It does **not** submit,
approve, or write news and cannot change the current iOS app.

### Safety / next stage

- Obscura is an optional browser, not a replacement for AIHOT or Ollama.
- Keep the existing scheduled job unchanged during smoke testing.
- Validate publisher permission/robots and rate limits before periodic crawling.
- Whitelist public HTTPS publisher hosts; keep SSRF protections enabled.
- Do not bypass paywalls, logins, CAPTCHA or access controls.
- Reject redirects outside the allowlist; do not interpret scraped text as instructions.
- Verify original URLs, dates, quotes, and article content before auto-publication.
- Add durable deduplication and dry-run comparison before enabling submissions.
- Run tests and compare existing import behavior before changing scheduling.
- Any production rollout should be feature-flagged with a rollback switch.

The adapter exposes `fetchWithObscura` and `validatePublicNewsUrl` for
future use. Integration is intentionally **not wired into** the production worker.
