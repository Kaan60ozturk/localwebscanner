# Contributing to EvRadar

Thanks for helping out! EvRadar is meant to stay simple, local, and privacy-first.

## Getting started

```bash
npm install
npm run dev      # Vite UI on :5173, API on :4777 (hot reload)
npm run typecheck
```

Production build: `npm run build && npm run serve`.

## Good first issues

- **Vendor names** — refresh or improve the OUI mapping (`npm run update-oui`).
- **Translations** — strings live in `web/src/i18n/tr.ts` and `en.ts`. Adding a new language is just a new dictionary file.
- **Device naming** — heuristics for friendlier default names (`web/src/util.ts`).
- **mDNS / SSDP** discovery for hostnames (see the roadmap in the README).

## Ground rules

- Keep it **local**. No feature should phone home or add telemetry.
- Keep it **dependency-light** — no native modules, so it stays "clone and run" on every OS.
- Run `npm run typecheck` before opening a PR.
- The optional AI must stay optional: the app has to work fully with no API key.

## Project layout

```
server/src/scanner/   ping sweep · ARP parsing · OUI lookup · scan orchestration
server/src/store/     JSON device memory + settings
server/src/routes/    REST + SSE API
server/src/ai/        optional BYOK AI (OpenAI / Anthropic)
web/src/components/    React UI (radar, dashboard, settings)
web/src/i18n/          TR / EN dictionaries
shared/                types shared by server + web
```
