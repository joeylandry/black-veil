import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/current-user";
import { signOutAction } from "@/app/actions/session";
import { trackLabel } from "@/lib/tracks";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requireUser();
  return (
    <div className="content">
      <header className="banner">
        <div>
          <h1 className="page-title">Profile</h1>
          <p className="page-lede">Your registration for the Fidelity LEAP Investigative Initiative.</p>
        </div>
      </header>
      <section className="panel panel-pad" style={{ maxWidth: 640 }}>
        <dl className="kv">
          <dt>Name</dt>
          <dd>{user.fullName}</dd>
          <dt>Email</dt>
          <dd>{user.email}</dd>
          <dt>Office</dt>
          <dd>{user.regionLabel ?? "Not assigned"}</dd>
          <dt>Track</dt>
          <dd>{trackLabel(user.track) ?? "Not chosen"}</dd>
        </dl>
        <p className="faint" style={{ margin: "1.2rem 0 1.4rem", fontSize: ".93rem" }}>
          Your office is assigned from your regional access code, and your track is the one you chose when you registered. If either is wrong, ask a Game Master to correct it.
        </p>
        <form action={signOutAction}>
          <button className="btn" type="submit">Sign out</button>
        </form>
      </section>
    </div>
  );
}
