# BiteBit — 8-Bit Local Food Finder

A cozy cream-and-orange pixel-art local food finder hosted on **Cloudflare Workers with Static Assets**. Discover nearby restaurants, cafes, bakeries, ramen shops, boba spots, and late-night bites with hand-crafted 16×16 SVG pixel food sprites, a **Craving Gacha** spinner, and a `localStorage`-backed **Food Dex** stamp book.

## Features

- **100% Free Local Food Data (No API Keys Needed):** Cloudflare Worker (`Hono`) proxies **OpenStreetMap Overpass API** (with a 3-mirror fallback chain + timeout protection) and **Photon / Nominatim** geocoding with quantized coordinate caching.
- **Cream & Orange Pixel-Art UI:** Custom stepped pixel borders, hard espresso shadows, dither patterns, Google Fonts (`Pixelify Sans`, `Silkscreen`, `Plus Jakarta Sans`), and **17 hand-crafted 16×16 SVG pixel food sprites**.
- **Interactive Pixel-Styled Map:** Leaflet map with warm retro-filtered OpenStreetMap tiles, bouncing pixel food sprite pins, RPG travel radius rings (`0.8km Walk`, `2km Bike`, `5km Drive`), and a **Search This Area** pan detector.
- **Craving Gacha:** Rolls a random pick from your *currently filtered* local spots when you can't decide.
- **Food Dex:** Zero-auth `localStorage` collection to bookmark spots (`Want to Try`), collect orange ink stamps (`Visited`), and jot down tasting notes.
- **Optional 8-Bit Micro-SFX:** Muted by default; toggleable via the header speaker button.

## Tech Stack

- **Frontend:** Vite, React 19, TypeScript, Tailwind CSS v4, Leaflet
- **Backend & Hosting:** Cloudflare Workers with Static Assets (`@cloudflare/vite-plugin`, `wrangler`), Hono
- **Data:** OpenStreetMap Overpass API, Photon, Nominatim

## Getting Started

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

## Build & Deploy to Cloudflare

```bash
npm run build
npm run deploy
```

*(Make sure you've signed in with `npx wrangler login` first.)*

## Attribution

Map data and local food listings © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL).
