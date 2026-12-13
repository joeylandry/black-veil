import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { PREVIEW_CODES } from "@/lib/db/seed";
import { demoMode, demoSharedDatabase } from "@/lib/demo";
import { DEMO_ACCOUNTS, DEMO_PASSWORD, demoLoginsEnabled } from "@/lib/demo-logins";
import { AccessFrame } from "./access-frame";
import { DemoSignInForm, RegisterForm, SignInPanel, SwitchToSignIn } from "./access-forms";

export const metadata: Metadata = { title: "Access the Investigation" };

export default async function AccessPage({ searchParams }: PageProps<"/access">) {
  if (await getCurrentUser()) redirect("/");
  const params = await searchParams;
  const localPreview = demoLoginsEnabled();
  const demo = demoMode();
  return (
    <AccessFrame>
      <h2 className="access-h2">Access the Investigation</h2>
      <p className="access-lede">Enter your regional access code and details to join the archive restoration initiative.</p>
      <div className="access-grid">
        <div className="access-card">
          <RegisterForm />
          <p style={{ margin: "1.2rem 0 0", textAlign: "center" }}>
            <SwitchToSignIn />
          </p>
        </div>
        <div className="access-divider" aria-hidden />
        <SignInPanel initiallyOpen={params.signin === "1"} />
      </div>
      {localPreview && (
        <aside className="dev-panel" aria-label={demo ? "Demo mode" : "Local preview"}>
          <p style={{ marginTop: 0 }}>
            <strong>{demo ? "Demo mode." : "Local preview only."}</strong>{" "}
            {demo && demoSharedDatabase()
              ? "This demo saves to a shared sample database, so folders, notes and new registrations are kept. No email is sent: after registering, the sign-in link appears on the next screen."
              : demo
              ? "This preview runs on a temporary sample database: no email is sent and anything you change may reset at any time."
              : "With no email provider configured, sign-in links appear on the next screen."}{" "}
            Regional access codes:{" "}
            {Object.values(PREVIEW_CODES).map((c, i) => (
              <span key={c}>{i > 0 && ", "}<code>{c}</code></span>
            ))}
            .
          </p>
          <DemoSignInForm
            password={DEMO_PASSWORD}
            accounts={DEMO_ACCOUNTS.map((a) => ({ email: a.email, fullName: a.fullName, note: a.note }))}
          />
        </aside>
      )}
    </AccessFrame>
  );
}
