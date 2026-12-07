# Chef Sara's Kitchen

Solid 2 (SSR, start mode) + Hono + PostgreSQL (postgres.js) + Pico CSS, built with Vite.
Node >= 24

    npm install
    createdb chef_sara
    npm run dev        # http://localhost:3000
    npm run db         # psql chef_sara

    npm run build && npm start    # production: dist/server/node.js (PORT, DATABASE_URL)

Without DATABASE_URL it connects to `chef_sara` over the local Unix socket.

Deploying to chef-sara.com: see [DEPLOY.md](DEPLOY.md).

Layout: `src/routes` pages, `src/lib` server functions, `src/server` server-only
code, `src/middleware.ts` Hono routes in front of Solid, `db/schema.sql` schema, `db/sql.ts` connection.

## Sign-in

Reading is public. Signing in (Google) is for people in the `app_user` table,
and anyone signed in can invite others at `/invite`. There are no roles; manage
users in the database directly.

1. In Google Cloud Console → APIs & Services → Credentials, create an OAuth
   client ID (Web application) with the redirect URI
   `http://localhost:3000/auth/callback` (and `https://<domain>/auth/callback`
   for production). On the consent screen, add test users or publish it.
2. Put the credentials in `.env` (gitignored; never prefix them with `VITE_`):

       GOOGLE_CLIENT_ID=...
       GOOGLE_CLIENT_SECRET=...
       SITE_URL=http://localhost:3000

3. Apply the schema and add the first users:

       psql chef_sara -f db/schema.sql
       psql chef_sara -c "insert into app_user (email) values ('you@gmail.com')"

