# JPS Studio — Mini App Publishing & Download Portal

A dark, sleek, zero-dependency mini app store with both a **Public Download Storefront** and a **Developer Publishing Dashboard**.

## Quick Start

```bash
node server.js
```

Or double-click `start.bat` on Windows.

- **Public App Store:** `http://localhost:3000/`
- **Developer Dashboard:** `http://localhost:3000/admin.html`
- **Default Admin PIN:** `admin123` (changeable inside the Developer Dashboard under *Store & Security Settings*)

## Features

- **Public Storefront (`/`)**: Search, filter by platform (`Web App`, `Android`, `Windows`, `macOS`, `Linux`, `Cross-Platform`) & category, sort by popularity/newest/rating, view SHA-256 checksums, download app packages directly, launch uploaded single-file `.html` web apps or hosted web URLs in-browser, and submit star ratings/reviews.
- **Developer Dashboard (`/admin.html`)**: PIN-protected portal with live download analytics, drag-and-drop binary/icon upload (up to 250 MB) with progress bar, draft/published toggle, featured spotlight toggle, edit/delete controls, and custom store branding.
- **Zero External Dependencies**: Built purely with Node.js built-in modules (`node:http`, `node:fs`, `node:path`, `node:crypto`) and vanilla HTML/CSS/JavaScript.
