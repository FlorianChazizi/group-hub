import { redirect } from "next/navigation";
import { requireUserId } from "@/lib/auth";
import { db } from "@/lib/db";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { InstallCard, ReminderToggle } from "@/components/Pwa";
import { changePassword, logout, updateProfile } from "../actions";

export default async function Profile() {
  const id = await requireUserId(); // cookie only, no database trip
  const user = await db.user.findUnique({
    where: { id },
    select: { name: true, email: true, playEmail: true },
  });
  if (!user) redirect("/login"); // account was deleted

  return (
    <>
      <section className="hero">
        <h1>Profile</h1>
        <p className="muted">Signed in as {user.email}</p>
      </section>

      <InstallCard alwaysShow />
      <ReminderToggle />

      <ActionForm action={updateProfile} success="Profile saved" className="card">
        <h2 className="card-title">About you</h2>
        <label className="field">
          <span>Name</span>
          <input name="name" defaultValue={user.name} maxLength={60} required autoComplete="name" />
        </label>
        <label className="field">
          <span>Play Store email</span>
          <input
            name="playEmail"
            type="email"
            defaultValue={user.playEmail ?? ""}
            placeholder={user.email}
            autoComplete="email"
          />
          <small className="muted">
            The Gmail signed in on your Android phone. App owners add this to their tester list. Leave
            empty to use your login email.
          </small>
        </label>
        <SubmitButton>Save</SubmitButton>
      </ActionForm>

      <details className="card">
        <summary className="card-title">Change password</summary>
        <ActionForm action={changePassword} success="Password changed" reset className="stack">
          <input
            name="current"
            type="password"
            placeholder="Current password"
            autoComplete="current-password"
            required
          />
          <input
            name="next"
            type="password"
            placeholder="New password (6+)"
            minLength={6}
            autoComplete="new-password"
            required
          />
          <SubmitButton>Change password</SubmitButton>
        </ActionForm>
      </details>

      <form action={logout}>
        <button className="btn secondary full">Log out</button>
      </form>
    </>
  );
}
