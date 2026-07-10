# 135ops — Demo

A static, self-contained demo of **135ops**, an operations hub for small Part 135 charter
operators (flight risk assessment, weight & balance, crew currency, maintenance tracking, and
dispatch release status — fed automatically from ForeFlight/CAMP emails).

This build has no backend. Every API call is intercepted in the browser and answered from a
built-in sample fleet (`src/mockData.js` / `src/mockApi.js`) — nothing here touches a real
mailbox, database, or Claude API key. It exists to give operators something to click through
before setting up the real thing.

The real app — Node/Express + SQLite backend, live Gmail scanning, Claude-based email
parsing — lives outside this repo.

## Run locally

```bash
npm install
npm run dev
```

## Deploy

Pushing to `main` builds and publishes to GitHub Pages automatically via
`.github/workflows/deploy.yml`. One-time setup: repo Settings → Pages → Build and deployment →
Source: **GitHub Actions**.
