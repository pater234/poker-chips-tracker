# Poker Chips Tracker

A real-time poker chip tracker that works across devices using shared game codes — no server required.

## Setup

```bash
npm install
npm run dev
```

Then open http://localhost:5173 in your browser.

## How to use

### Create a table
1. Click **Create Table** on the home screen.
2. Share the 6-character game code with your players.

### Join a table
1. Click **Join Table** on the home screen.
2. Enter the game code shared by the host.
3. Enter your name and click **Join**.

### During the game
- Use the **Bet** button to deduct chips from your stack.
- Use the **Take** button to add chips to your stack (e.g. when winning a pot).
- All chip movements are logged in the event history visible to everyone in the game.

## Notes
- Game state is stored in `localStorage` and syncs across browser tabs automatically.
- Each player's identity is stored in `sessionStorage` for the duration of the browser session.
