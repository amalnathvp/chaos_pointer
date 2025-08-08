# TinkerHub project

# Chaos Pointer (MERN)

A full-screen pointing game. A tiny dot is your target. Click it to score. The twist: every 100ms the mouse-to-cursor control mapping changes randomly, so moving your mouse right might push the in-game cursor left, up, or diagonally.

## Stack
- Client: React + Vite
- Server: Express (MongoDB optional; falls back to in-memory)

## Run locally

1. Install dependencies

```powershell
npm install
```

2. Start dev servers (client on 5173, server on 5000)

```powershell
npm run dev
```

If MongoDB is available, set `MONGO_URI` in `server/.env` before starting. Otherwise scores are stored in memory.

## Gameplay
- Click Start. You have 30 seconds.
- Move your mouse in the arena to steer the green cursor.
- Click when the green cursor is on the pink target. Hit = +1. Miss = -1.
- The control mapping is randomized every 100ms; watch the "Mode" indicator to sense changes.

## API
- `GET /api/scores?top=10` — list top scores
- `POST /api/scores { name, score }` — submit score

## Notes
- Vite dev server proxies `/api` to the Express API during development.
- Production build would typically serve the client from Express or a static host; not included here for brevity.