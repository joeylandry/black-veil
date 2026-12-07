import type { Metadata } from "next";
import Link from "next/link";
import { IconArrowRight } from "@/components/icons";
import { AccessFrame } from "@/app/access/access-frame";
import { confirmAction } from "./actions";

export const metadata: Metadata = { title: "Continue" };

/**
 * Email links land here and the token is consumed only when the person presses Continue (a POST), so link
 * scanners that prefetch URLs in email cannot use up the one-time token.
 */
export default async function ConfirmPage({ searchParams }: PageProps<"/auth/confirm">) {
  const { token, expired } = await searchParams;
  return (
    <AccessFrame>
      {expired || !token ? (
        <>
          <h2 className="access-h2">This link has expired</h2>
          <p className="access-lede">Sign-in links work once and expire after 30 minutes. Request a new one to continue.</p>
          <p style={{ marginTop: "2rem" }}>
            <Link className="btn btn-primary" href="/access?signin=1">Request a new link</Link>
          </p>
        </>
      ) : (
        <>
          <h2 className="access-h2">Welcome to the archive</h2>
          <p className="access-lede">Continue to verify your email and enter the investigation.</p>
          <form action={confirmAction} style={{ marginTop: "2rem" }}>
            <input type="hidden" name="token" value={String(token)} />
            <button className="btn btn-primary btn-lg" type="submit" style={{ minWidth: 280 }}>
              <span className="grow">Continue</span> <IconArrowRight />
            </button>
          </form>
        </>
      )}
    </AccessFrame>
  );
}
