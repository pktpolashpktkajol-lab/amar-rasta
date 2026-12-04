# AMAR RASTA (আমার রাস্তা)

A browser-based 3D driving game prototype set around the selected 500m × 500m area in Bangladesh.

## Current prototype
- Three.js 3D scene with a drivable green CNG auto-rickshaw
- Keyboard controls: W/S or ↑/↓ to drive, A/D or ←/→ to steer, Space to brake
- Camera follows the vehicle
- Lightweight procedural road and building placeholders

## Run locally
```bash
npm install
npm run dev
```

## Build
```bash
npm run build
npm run preview
```

## Deployment
- Netlify: build command `npm run build`, publish directory `dist`
- The multiplayer server will be added as a separate persistent service in a later stage.

## Planned milestones
1. Playable CNG prototype
2. Replace placeholder environment with legally sourced OpenStreetMap geometry for the selected area
3. Improve vehicle physics, collisions, audio and mobile controls
4. Add 10-player rooms with server-authoritative multiplayer
5. Optimize assets, streaming and deployment

Map data and imagery must follow their respective licenses. Google Street View imagery is not copied into game assets.
