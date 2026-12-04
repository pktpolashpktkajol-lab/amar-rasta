# AMAR RASTA (আমার রাস্তা)

Browser-based 3D Bangladesh CNG driving prototype.

## Current prototype
- Three.js 3D scene with a Bangladesh-style CNG auto-rickshaw.
- OpenStreetMap Overpass integration for mapped road ways and building footprints around 23.699325, 90.494060 (500m x 500m query area).
- Visible OSM map loading status and attribution link.
- Small GTA-inspired minimap; mapped road geometry is drawn when OSM data loads.
- Keyboard and touch driving controls, speed display, horn, synthesized engine and ambient road-noise audio.
- Basic building-footprint, traffic-vehicle and pedestrian collision checks.
- Lightweight traffic cars and walking pedestrian prototypes.
- Optional Socket.IO room, maximum 10 players, server-side input bounds, update rate limit, teleport rejection and strict configured CORS origin.

## Run locally
```bash
npm install
npm run dev
``

## Build
```bash
npm run build
``

## Multiplayer server
```bash
npm run server
``
Render Web Service:
- Build: `npm install`
- Start: `npm run server`
- `CLIENT_ORIGIN=https://amar-rasta.netlify.app`
- Health check: `/health`

After deploying Render, set Netlify environment variable `VITE_SERVER_URL` to the Render HTTPS URL and redeploy the frontend.

## Netlify
- Build command: `npm run build`
- Publish directory: `dist`

## Important limitations
This remains an early playable prototype, not a finished GTA-scale game. OSM coverage and building heights depend on local map data; Overpass public endpoints may rate-limit or be unavailable. The minimap currently draws OSM road lines but is not a full GPS/navigation map. Traffic and pedestrians are simple scripted prototypes, collision uses approximate building bounding boxes, and synthesized audio is not recorded vehicle/environment sound. Multiplayer uses in-memory rooms and basic validation; it is not authoritative physics, persistent, or load-tested. A production release still needs proper vehicle assets, physics engine, spatial collision meshes, server-authoritative simulation, monitoring, load testing and optimized streamed map tiles.

Map data © OpenStreetMap contributors, ODbL 1.0: https://www.openstreetmap.org/copyright
Google Street View imagery is not copied into game assets.
