import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { login, signup } from "../actions";

// One page, two modes: /login shows "Log in", /login?mode=signup shows "Join the group".
export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getUser()) redirect("/feed");
  const { error, mode } = await searchParams;
  const isSignup = mode === "signup";

  return (
    <div className="auth">
      <h1>Group Hub</h1>
      <p className="muted">
        {isSignup ? "Got an invite code? Create your account." : "Welcome back. Log in to continue."}
      </p>

      {typeof error === "string" && <p className="error">{error}</p>}

      {isSignup ? (
        <form action={signup} className="card">
          <h2 className="card-title">Join the group</h2>
          <input name="name" placeholder="Your name" autoComplete="name" required />
          <input name="email" type="email" placeholder="Email" autoComplete="email" required />
          <input
            name="password"
            type="password"
            placeholder="Password (6+)"
            autoComplete="new-password"
            minLength={6}
            required
          />
          <input name="code" placeholder="Invite code" required />
          <button className="btn">Sign up</button>
        </form>
      ) : (
        <form action={login} className="card">
          <h2 className="card-title">Log in</h2>
          <input name="email" type="email" placeholder="Email" autoComplete="email" required />
          <input
            name="password"
            type="password"
            placeholder="Password"
            autoComplete="current-password"
            required
          />
          <button className="btn">Log in</button>
        </form>
      )}

      <p className="switch">
        {isSignup ? (
          <>
            Already a member? <Link href="/login">Log in</Link>
          </>
        ) : (
          <>
            New here? <Link href="/login?mode=signup">Join with an invite code</Link>
          </>
        )}
      </p>
    </div>
  );
}
