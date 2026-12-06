# Chef Sara's Kitchen

Solid 2 (SSR, start mode) + Hono + PostgreSQL (postgres.js) + Pico CSS, built with Vite.
Node >= 24

    npm install
    createdb chef_sara
    npm run dev        # http://localhost:3000
    npm run db         # psql chef_sara

    npm run build && npm start    # production: dist/server/node.js (PORT, DATABASE_URL)

Without DATABASE_URL it connects to `chef_sara` over the local Unix socket.

Layout: `src/routes` pages, `src/lib` server functions, `src/server` server-only
code, `src/middleware.ts` Hono routes in front of Solid, `db/schema.sql` schema, `db/sql.ts` connection.
