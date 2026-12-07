import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { devLinksEnabled } from "@/lib/email";
import { PREVIEW_CODES, PREVIEW_GM_EMAIL } from "@/lib/db/seed";
import { AccessFrame } from "./access-frame";
import { RegisterForm, SignInPanel, SwitchToSignIn } from "./access-forms";

export const metadata: Metadata = { title: "Access the Investigation" };

export default async function AccessPage({ searchParams }: PageProps<"/access">) {
  if (await getCurrentUser()) redirect("/");
  const params = await searchParams;
  const localPreview = devLinksEnabled() && !process.env.DATABASE_URL;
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
        <aside className="dev-panel" aria-label="Local preview">
          <strong>Local preview only.</strong> Access codes:{" "}
          {Object.values(PREVIEW_CODES).map((c, i) => (
            <span key={c}>{i > 0 && ", "}<code>{c}</code></span>
          ))}
          . Game Master email: <code>{PREVIEW_GM_EMAIL}</code>. With no email provider configured, sign-in links appear on the next screen.
        </aside>
      )}
    </AccessFrame>
  );
}
