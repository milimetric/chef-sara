// target="_self" sends this to the server's /auth routes instead of the router.
export default function SignInFirst(props: { what: string; next: string }) {
    return (
        <article>
            <p>Sign in to {props.what}.</p>
            <a href={`/auth/login?next=${encodeURIComponent(props.next)}`} target="_self" role="button">Sign in with Google</a>
        </article>
    );
}
