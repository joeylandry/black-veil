import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { devLinksEnabled } from "@/lib/email";
import { AccessFrame } from "../access-frame";

export const metadata: Metadata = { title: "Check your email" };

export default async function CheckEmailPage({ searchParams }: PageProps<"/access/check-email">) {
  const { for: purpose } = await searchParams;
  const devLink = devLinksEnabled() ? (await cookies()).get("bv_dev_link")?.value : undefined;
  return (
    <AccessFrame>
      <h2 className="access-h2">Check your email</h2>
      <p className="access-lede">
        {purpose === "register"
          ? "If your details were accepted, we have sent a verification link to your email address. Open it to complete registration."
          : "If that email address is registered, we have sent a secure sign-in link. It expires in 30 minutes."}
      </p>
      <p style={{ marginTop: "2rem" }}>
        <Link className="link-gold" href="/access">Back to sign in</Link>
      </p>
      {devLink && (
        <aside className="dev-panel">
          <strong>Local preview:</strong> no email provider is configured, so here is the link that would have been emailed:
          <br />
          <a href={devLink}>{devLink}</a>
        </aside>
      )}
    </AccessFrame>
  );
}
