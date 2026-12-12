<div align="center">

# Kinesis

**A calm, warm-minimalist Personal OS for tracking sleep, coding, movement, and ideas.**

Built with Vue 3, Vite, Pinia, and Tailwind CSS v4 — designed around tactile editorial surfaces, distraction-free session controls, annual activity matrices, and an instant browser-only Demo Mode.

<p>
  <img src="https://img.shields.io/badge/Vue-3.5-4FC08D?style=flat-square&logo=vuedotjs&logoColor=white" alt="Vue 3.5" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 8" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4" />
  <img src="https://img.shields.io/badge/Pinia-4-FFD859?style=flat-square&logo=pinia&logoColor=black" alt="Pinia 4" />
</p>

<br />

<img src="./screenshots/dashbaord.png" alt="Kinesis Overview Dashboard" width="100%" />

</div>

---

## Table of Contents

- [Visual Walkthrough](#visual-walkthrough)
- [Core Capabilities](#core-capabilities)
- [Tech Stack & Structure](#tech-stack--structure)
- [Getting Started & Self-Hosting](#getting-started--self-hosting)
  - [1. Instant Demo Mode (No Backend Required)](#1-instant-demo-mode-no-backend-required)
  - [2. Local Development with Kinesis Backend](#2-local-development-with-kinesis-backend)
  - [3. Self-Hosting with Docker](#3-self-hosting-with-docker)
  - [4. Static Hosting (Vercel / Netlify / Cloudflare Pages / Nginx)](#4-static-hosting-vercel--netlify--cloudflare-pages--nginx)
- [Environment Variables & Scripts](#environment-variables--scripts)

---

## Visual Walkthrough

### Overview Dashboard
The home surface opens with a time-aware greeting, active-session status bar (or quick-launch pills), vital telemetry cards across all domains, a **21-day Cross-Domain Rhythm Matrix**, a recent activity tape, and a compact **Idea Vault shelf** (top 3 notes).

---

### Sleep Archive
Track rest intervals with live stopwatch controls, optional backdated start timestamps, quality ratings (`horrible` → `great`), day/night schedule tags, filter bars, and an annual heatmap modal expanded directly from the month matrix.

<img src="./screenshots/sleep.png" alt="Sleep Archive View" width="100%" />

---

### Coding Sessions
Log `Work` and `Personal` coding tracks from the left studio panel, attach live Markdown session notes mid-session, or enter fullscreen **Focus Mode** while your timer runs.

<img src="./screenshots/coding.png" alt="Coding Sessions View" width="100%" />

---

### Movement Log
Record `Walk`, `Run`, and `Mixed` movement sessions along with duration, step count, and distance (km), paired with filterable session cards and monthly/annual heatmap views.

<img src="./screenshots/movement.png" alt="Movement Log View" width="100%" />

---

### Idea Vault
A two-pane Markdown notebook featuring a wrapping formatting toolbar, cursor-paginated note index, and live preview rendered via `marked` and sanitized with `DOMPurify`.

<img src="./screenshots/ideas.png" alt="Idea Vault Markdown Notebook" width="100%" />

---

## Core Capabilities

- **Warm Light & Dark Modes**: Clean two-mode editorial palette (`Light` on warm paper `#F5F3EE`, `Dark` on deep charcoal `#151412`) with persisted preference via `useThemeStore`.
- **Sticky Left Studio Panel**: Houses domain cover artwork, a monthly contribution heatmap (`DomainMonthMatrix`) that expands to a full 53-week annual modal (`DomainYearHeatmapModal`), and a live transport deck (`Start` / `Complete` / `Discard` / backdate popover).
- **Command Palette (`Ctrl+K` / `Cmd+K`)**: Keyboard-first launcher to jump across views, trigger quick actions, toggle Light/Dark mode, or sign out.
- **Dedicated Mobile Shell (`/mobile/*`)**: Responsive touch layout with bottom navigation for quick session tracking and idea capture on phones.
- **Silent JWT Refresh Interceptor**: Automatically sends `httpOnly` refresh cookies (`credentials: "include"`) on `401` responses in `src/api/client.js`, rotating access tokens transparently without interrupting active work.
- **Zero-Backend Interactive Demo Mode**: Built-in stateful simulator (`src/demo/`) lets visitors explore realistic seeded telemetry, switch personas from the bottom demo bar, and test session start/complete/note workflows offline.

---

## Tech Stack & Structure

| Layer | Technology |
| :--- | :--- |
| Framework & Routing | Vue 3 (`<script setup>`), Vue Router 5 |
| State Management | Pinia 4 (`auth`, `activeSession`, `sleep`, `coding`, `movement`, `ideas`, `theme`, `commandPalette`) |
| Styling & Icons | Tailwind CSS v4 (`@tailwindcss/vite`), Plus Jakarta Sans & JetBrains Mono, Iconify (`@iconify/vue`) |
| Markdown & Security | `marked` + `dompurify` |
| Tooling | Vite 8, Nginx (Docker static runtime) |

```text
src/
├── api/             # Fetch wrapper with silent /auth/refresh retry loop
├── assets/          # Warm Light/Dark CSS tokens, editorial prose & utility classes
├── components/
│   ├── layout/      # AppHeader, StudioLeftPanel, ViewHeader, MobileShell, DemoControlBar
│   ├── dashboard/   # CrossDomainRhythmMatrix, RecentActivityTape
│   ├── telemetry/   # DomainMonthMatrix
│   ├── sleep/       # SleepFilterBar, SleepSessionRow
│   ├── coding/      # CodingFilterBar, CodingSessionRow, CodingFocusMode
│   ├── movement/    # MovementSessionRow
│   ├── modals/      # Year heatmap, CommandPalette, session completion & edit modals
│   └── ui/          # BaseButton, MarkdownEditor, PillTabs, SegmentedControl, Toasts
├── constants/       # Theme tokens & domain metadata
├── demo/            # Offline simulator & seeded personas (used in --mode demo)
├── router/          # Route guards, cold-boot session refresh & mobile routes
├── stores/          # Domain & UI Pinia stores
└── views/           # Dashboard, Sleep, Coding, Movement, Ideas, Login & /mobile/*
```

---

## Getting Started & Self-Hosting

### 1. Instant Demo Mode (No Backend Required)

Try the full UI locally with simulated data in two commands:

```bash
npm install
npm run dev:demo
```

To build a static demo site for GitHub Pages, Netlify, or Vercel, run `npm run build:demo`.

---

### 2. Local Development with Kinesis Backend

Make sure the [Kinesis Backend](https://github.com/akshatV21/kinesis-backend) is running (default `http://localhost:8080/api`):

```bash
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`. By default, `src/api/client.js` connects to `VITE_API_URL` (falling back to `http://localhost:8080/api`) with `credentials: "include"`.

---

### 3. Self-Hosting with Docker

The container uses an Nginx reverse proxy ([`nginx.conf`](./nginx.conf) + [`docker-entrypoint.sh`](./docker-entrypoint.sh)) that serves the Vite SPA and forwards `/api/*` requests to `BACKEND_URL` at runtime. Because the image defaults to `VITE_API_URL=/api`, all browser calls stay **same-origin** (no cross-site cookie issues) and you can point `BACKEND_URL` at a private internal hostname (such as Railway's `*.railway.internal` network) to avoid public backend egress:

```bash
docker build -t kinesis-frontend .

docker run -d \
  --name kinesis-web \
  --restart unless-stopped \
  -e PORT=80 \
  -e BACKEND_URL=http://kinesis-backend.railway.internal:8080 \
  -p 3000:80 \
  kinesis-frontend
```

The container automatically detects the system DNS resolver (including IPv6 resolvers like Railway's `fd12::10`), strips any trailing slash from `BACKEND_URL`, and configures `try_files $uri $uri/ /index.html;` so Vue Router history URLs (`/sleep`, `/coding`, `/ideas`, `/movement`, `/mobile/*`) work cleanly on direct page reloads.

> To bypass the Nginx proxy and have the browser call a public backend URL directly, pass `--build-arg VITE_API_URL=https://api.yourdomain.com/api` at build time. Remember to set `CORS_ORIGIN` on the backend to match your frontend origin (e.g. `https://kinesis.yourdomain.com`).

---

### 4. Static Hosting (Vercel / Netlify / Cloudflare Pages / Nginx)

1. Set build-time environment variables (`VITE_API_URL=https://api.yourdomain.com/api`, `VITE_DEMO_MODE=false`).
2. Run `npm run build` and publish `dist/`.
3. Configure SPA fallback rewrites (`/* -> /index.html`).

---

## Environment Variables & Scripts

| Variable | Scope | Default | Description |
| :--- | :--- | :--- | :--- |
| `VITE_API_URL` | Build-time | `http://localhost:8080/api` (`npm`), `/api` (Docker) | Base URL the browser calls (relative `/api` uses the Nginx reverse proxy) |
| `VITE_DEMO_MODE` | Build-time | `false` | Set to `true` to use the in-browser demo simulator instead of network API calls |
| `BACKEND_URL` | Runtime (Docker) | `http://localhost:8080` | Upstream NestJS server URL for Nginx `/api/*` proxying (`http://<private-host>:<port>`) |
| `PORT` | Runtime (Docker) | `80` | Port Nginx listens on (IPv4 + IPv6) |
| `NGINX_RESOLVER` | Runtime (Docker) | Auto from `/etc/resolv.conf` | Optional DNS resolver override for Nginx `proxy_pass` |

| Script | Command | Description |
| :--- | :--- | :--- |
| `dev` | `npm run dev` | Start Vite dev server against `VITE_API_URL` |
| `dev:demo` | `npm run dev:demo` | Start Vite dev server in offline Demo Mode |
| `build` | `npm run build` | Build production static bundle into `dist/` |
| `build:demo` | `npm run build:demo` | Build standalone Demo Mode bundle into `dist/` |
| `preview` | `npm run preview` | Preview the production build locally |
| `preview:demo` | `npm run preview:demo` | Preview the Demo Mode build locally |
