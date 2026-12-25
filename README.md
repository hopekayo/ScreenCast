# ScreenCast — Lightweight Remote Digital Signage & Screen Broadcast System

English | [简体中文](README.zh-CN.md) | [🗺️ Roadmap & Feature Requests](https://github.com/hopekayo/ScreenCast/discussions/1)

A lightweight, zero-database remote broadcast and digital signage system for meeting room door tablets, lobby displays, and office dashboards. Turn any browser into a remotely controlled screen—embed existing web dashboards via `url`, or push images, videos, welcome banners, rotating playlists, temporary overrides, and bottom marquee notices in real time.

### Live Demo — Real-Time Dual-Screen Sync (Admin → Player via SSE)

![ScreenCast Real-Time Dual-Screen Sync Demo](docs/screenshots/demo-sync.gif)

## Screenshots

### Admin Console (Batch-First Playlist + Per-Screen Override + Live Preview Dock)
Supports multi-select group filtering, referencing each screen's own default content (`+ Device Default`), per-screen overrides on individual items, and a floating 16:9 live preview dock (click for fullscreen preview):

![Admin Batch Setup & Live Preview](docs/screenshots/admin-batch.png)

### Single-Screen Editor & Offline QR Code
Click any screen on the left for single-screen editing—configure custom default display content (any type), copy the player URL, or open an offline QR code for instant tablet/phone scanning:

| Single-Screen Editor | Offline QR Code Modal |
| :---: | :---: |
| ![Single-Screen Editor](docs/screenshots/admin-single.png) | ![Offline QR Code](docs/screenshots/admin-qrcode.png) |

### Local Material Library
Stored purely in browser `localStorage`—recently pushed items are auto-recorded, with manual bookmarking and per-item quick-pick filtered by type:

![Local Material Library](docs/screenshots/admin-materials.png)

### Player Display (Welcome Banner + Marquee / Standby Clock)
| Welcome Banner + Bottom Marquee | Standby Clock (Custom Brand Logo) |
| :---: | :---: |
| ![Welcome Banner & Marquee](docs/screenshots/player-welcome.png) | ![Standby Clock](docs/screenshots/player-standby.png) |

## Key Features

- **Zero External Database**: Single-process Node.js + Express backend with atomic `data/db.json` storage and local `uploads/` hosting—no MySQL or Redis required.
- **Real-Time SSE Control**: Instant config push via `EventSource` (SSE), 30s HTTP polling fallback, offline `localStorage` cache to prevent blank screens, and 65s online heartbeat detection.
- **4 Content Types**:
  - `url`: Fullscreen keep-alive `iframe` for any web page or dashboard (avoids white-flash reloads during rotation);
  - `image`: Local upload or external URL with `cover` / `contain` fit modes and aspect-ratio tips;
  - `text`: Fullscreen welcome banners / notices with built-in color themes and optional background images;
  - `video`: Local upload or external URL (MP4 / WebM, muted autoplay loop).
- **Batch-First Management & Per-Screen Customization**:
  - Defaults to **Batch Playlist Setup** with multi-select group filtering and one-click batch push, override, marquee, reload, or reset;
  - Supports **`+ Device Default`** (automatically resolves to each screen's own configured default content on push) and **`Per-Screen` override** on any single item;
  - Click any screen card on the left to switch to **Single Edit** mode.
- **Custom Default Display, Standby Clock & Brand Logo**:
  - Configure any content type as a screen's default display and restore it with one click;
  - Empty playlists automatically display a large real-time clock standby screen;
  - Click the **top-left brand area** in Admin to upload/set a custom Brand Logo (with optional white background box toggle) synced to both Admin and all standby screens.
- **Live Preview & Local Material Library**:
  - Floating 16:9 live preview dock in the bottom-right corner with fullscreen preview (`Esc` to exit);
  - Pure frontend `localStorage` material library with automatic recent history, manual bookmarking, and type-filtered quick-pick inside every playlist card.
- **PWA, Auto-Resume & Fullscreen Kiosk Support**:
  - Built-in PWA manifest & Service Worker with an **HTTPS install prompt banner** when not yet installed;
  - **Auto-remembers the last opened screen** so launching the PWA icon goes straight to playback;
  - Double-click anywhere to toggle fullscreen, auto-hide cursor in fullscreen, and `Screen Wake Lock` to prevent display sleep.
- **Bilingual UI (EN / 中文) & Admin Password Protection**:
  - Defaults to English with one-click switching to Simplified Chinese;
  - First-time visit to `/admin` initializes an admin password (`scrypt` salted hash); `/player` remains password-free so mounted displays never stall on reboot;
  - Hidden password change route at `/admin/password` (no visible link in UI).
- **Docker Ready & Built-In Update Checker**:
  - Multi-arch Docker image (`linux/amd64`, `linux/arm64`) published on GHCR + in-app GitHub Releases / custom manifest version checker.

## Quick Start

### Option 1: Docker Compose (Recommended)

```bash
# Pull prebuilt multi-arch image and start (persists ./data and ./uploads)
docker compose pull && docker compose up -d

# Upgrade later without losing any data
docker compose pull && docker compose up -d
```

Prebuilt image: `ghcr.io/hopekayo/screencast:latest`

### Option 2: Local Node.js (Node 18+ & `pnpm`)

```bash
pnpm install

# Development (Frontend http://localhost:5178 + Backend http://localhost:3700)
pnpm dev

# Production (Builds frontend and serves everything on http://localhost:3700)
pnpm build
pnpm start
```

Specify a custom port with `PORT=8080 pnpm start`.

## Routes

| Route | Description |
| --- | --- |
| `/` | Redirects to `/player` |
| `/player` | Player screen picker (auto-resumes the last opened screen if remembered) |
| `/player?code=<CODE>` | Playback canvas for a specific screen |
| `/player?select=1` | Force open the screen picker without auto-resuming |
| `/admin` | Admin Console (initializes admin password on first visit) |
| `/admin/password` | Standalone password change page (requires current password) |

## PWA & Fullscreen Deployment Guide

### 1. Installing as a PWA (Tablets / Desktops)
- When served over **HTTPS** and not yet installed, the `/player` screen picker automatically shows an **Install as Fullscreen App (PWA)** banner:
  - **Chrome / Edge (Windows Tablet, Android, Desktop)**: Click **Install App** in the banner to trigger the native install dialog;
  - **iPad / iPhone (Safari)**: Follow the banner hint — tap Safari's **Share** icon → **Add to Home Screen**;
  - Dismissing the banner remembers your preference in `localStorage`.
- Once installed, launching the ScreenCast icon opens in fullscreen/standalone mode and **automatically resumes the last opened screen**.

### 2. Switching Screens on a Terminal
- **Windowed mode**: Click the **Switch** button next to **Fullscreen** in the bottom-right corner;
- **Fullscreen / PWA mode**: **Tap the top-left corner 5 times within 2 seconds** (invisible anti-accidental-touch hotspot) to jump back to `/player?select=1`;
- **Direct URL**: Navigate to `/player?select=1`.

### 3. Windows Tablet / PC Kiosk Mode (Unattended Auto-Start)
For mounted Windows displays (works over plain HTTP without HTTPS):

```bash
msedge --kiosk "http://<SERVER_IP>:3700/player?code=room-101" --edge-kiosk-type=fullscreen --no-first-run
```

Add this shortcut to `shell:startup` and disable screen sleep in Windows Power Settings.

## Project Structure

```text
ScreenCast/
├── .github/workflows/      # GitHub Actions multi-arch GHCR Docker publish workflow
├── docs/screenshots/       # README feature screenshots
├── public/                 # PWA manifest, Service Worker & app icons
├── server/
│   ├── index.mjs           # Express API, SSE push, uploads, auth & update checker
│   └── store.mjs           # Atomic data/db.json store, heartbeats, settings & scrypt auth
├── src/
│   ├── api.ts              # Frontend HTTP client & auth token management
│   ├── i18n.ts             # Zero-dependency EN / zh-CN localization (default EN)
│   ├── router.ts           # Routes (/player, /admin, /admin/password)
│   ├── types.ts            # Shared TypeScript interfaces & theme presets
│   └── views/
│       ├── PlayerView.vue          # Playback stage, PWA prompt, Wake Lock & standby clock
│       ├── AdminView.vue           # Admin console, live preview dock & local library
│       └── AdminPasswordView.vue   # Hidden admin password change page
├── Dockerfile
├── docker-compose.yml
├── data/                   # Auto-created at runtime (gitignored)
└── uploads/                # Uploaded images & videos (gitignored)
```

## Tech Stack

- **Frontend**: Vue 3, TypeScript, Vue Router 4, Vite 6, `qrcode`
- **Backend**: Node.js, Express 4, `multer`, `cors`

## License

[MIT](LICENSE)
