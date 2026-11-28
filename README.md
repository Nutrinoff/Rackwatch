# Rackwatch

Local LAN homelab and Docker monitoring dashboard.

## Project Structure

- `server.js` — Entrypoint that starts the Node HTTP server (`server/index.js`).
- `server/` — Backend HTTP router, static/partial renderer, config, utilities, and device providers (`edgerouter`, `procurve`, `unifi`).
- `views/cards/` — HTML card partials included in `public/index.html` via `<!-- partial:cards/... -->`.
- `public/` — Frontend dashboard assets, ES modules (`app.js`, `js/ui/`, `js/adapters/`), and styles.
- `tests/` — Built-in `node:test` unit and integration tests.

## Running Locally

1. Copy `.env.example` to `.env` and fill in your local device credentials.
2. Install dependencies (for ProCurve SNMP):
   ```sh
   npm install
   ```
3. Start the server:
   ```sh
   npm start
   ```
4. Run tests:
   ```sh
   npm test
   ```
