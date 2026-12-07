// The one Postgres connection pool, shared by the app and scripts.
// Set DATABASE_URL in production; locally it uses the Unix socket and peer auth.
import postgres from 'postgres';

const options = {
    // Every session in UTC, whatever the server's own timezone is.
    connection: { TimeZone: 'UTC' },
    types: {
        // Read bigint as a number: datastore ids top out around 5.8e15, still
        // exact in a JS number (and counts are small).
        bigint: { to: 20, from: [20], serialize: (x: number) => String(x), parse: (x: string) => Number(x) },
    },
};

const url = process.env.DATABASE_URL;
export const sql = url
    ? postgres(url, options)
    : postgres({ host: '/var/run/postgresql', database: 'chef_sara', ...options });
