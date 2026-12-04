# AMAR RASTA (আমার রাস্তা)

Browser-based 3D Bangladesh CNG driving game. Current version: 0.2 prototype.

## Frontend
- Three.js scene, detailed procedural CNG auto-rickshaw, follow camera and speedometer
- Keyboard and touch controls
- Procedural road, buildings, windows and roadside trees
- Optional real-time room connection (up to 10 clients)

## Run locally
```bash
npm install
npm run dev
```

## Build
```bash
npm run build
```

## Multiplayer server
```bash
npm run server
```
Deploy the repository to Render as a **Web Service**:
- Build command: `npm install`
- Start command: `npm run server`
- Environment variable: `CLIENT_ORIGIN=https://amar-rasta.netlify.app`
- Health check path: `/health`

After Render deploys, copy its HTTPS service URL into Netlify environment variable:
- Key: `VITE_SERVER_URL`
- Value: your Render URL, e.g. `https://your-service.onrender.com`

Then trigger a new Netlify deploy. Without VITE_SERVER_URL the game remains playable in solo mode.

## Netlify
- Build command: `npm run build`
- Publish directory: `dist`

## Important roadmap / limitations
This is still a prototype, not a finished commercial game. The procedural neighbourhood is placeholder geometry, not a surveyed reconstruction of the selected coordinates. Accurate OSM road/building integration, collision/vehicle physics, original high-detail CNG model/audio, persistence, anti-cheat validation, load testing and production hosting remain future milestones. Google Street View imagery is not copied into game assets; map data and imagery must follow their licenses.
