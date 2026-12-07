import { defineConfig } from 'vite';
import solid from '@solidjs/vite-plugin';

export default defineConfig({
    plugins: [
        solid({
            ssr: true,
            serverFunctions: true,
            start: {
                // Hono handles the non-page routes (images, auth) in front of Solid.
                middleware: './src/middleware.ts',
                // Send one complete document instead of streaming, so pages work
                // fully without JavaScript.
                renderMode: 'async',
                // Emit dist/server/node.js, the production server.
                nodeServer: true,
            },
        }),
    ],
    server: { port: 3000 },
});
