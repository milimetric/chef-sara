import 'server-only';
import { Google, OAuth2RequestError, decodeIdToken, generateCodeVerifier, generateState } from 'arctic';

// Configured from GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and SITE_URL (see README).
let client: Google | undefined;
function google() {
    if (!client) {
        const { GOOGLE_CLIENT_ID: id, GOOGLE_CLIENT_SECRET: secret, SITE_URL: site } = process.env;
        if (!id || !secret || !site) {
            throw new Error('Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and SITE_URL (in .env locally)');
        }
        client = new Google(id, secret, new URL('/auth/callback', site).href);
    }
    return client;
}

export const newLoginRequest = () => ({ state: generateState(), verifier: generateCodeVerifier() });

export const authorizationUrl = (state: string, verifier: string) =>
    google().createAuthorizationURL(state, verifier, ['openid', 'email']).href;

// The user's email, lowercased, if Google says it's verified; otherwise null.
// The ID token comes straight from Google's token endpoint over TLS, so its
// claims can be read without checking the signature (OIDC Core 3.1.3.7).
export async function verifiedEmail(code: string, verifier: string) {
    try {
        const tokens = await google().validateAuthorizationCode(code, verifier);
        const claims = decodeIdToken(tokens.idToken()) as { email?: string; email_verified?: boolean };
        return claims.email && claims.email_verified ? claims.email.toLowerCase() : null;
    } catch (e) {
        if (e instanceof OAuth2RequestError) return null; // bad or reused code
        throw e;
    }
}
