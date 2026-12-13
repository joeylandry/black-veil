"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { IconArrowRight, IconKey, IconMail, IconUser } from "@/components/icons";
import { TRACKS } from "@/lib/tracks";
import { demoSignInAction, registerAction, signInAction, type AccessFormState } from "./actions";

export function RegisterForm() {
  const [state, action, pending] = useActionState<AccessFormState, FormData>(registerAction, {});
  const err = (f: string) => (state.field === f ? state.error : undefined);
  return (
    <form action={action} noValidate>
      <p className="eyebrow" style={{ letterSpacing: ".28em", marginBottom: ".4rem" }}>Join the Initiative</p>
      <div className="field">
        <label className="field-label" htmlFor="accessCode">Regional access code</label>
        <div className="input-wrap">
          <IconKey />
          <input className="input" id="accessCode" name="accessCode" autoComplete="off" spellCheck={false} placeholder="Enter your access code" required aria-invalid={!!err("accessCode")} aria-describedby={err("accessCode") ? "accessCode-err" : undefined} />
        </div>
        {err("accessCode") && <p className="field-error" id="accessCode-err">{err("accessCode")}</p>}
      </div>
      <div className="field">
        <label className="field-label" htmlFor="fullName">Full name</label>
        <div className="input-wrap">
          <IconUser />
          <input className="input" id="fullName" name="fullName" autoComplete="name" placeholder="Your first and last name" required defaultValue={state.values?.fullName} aria-invalid={!!err("fullName")} />
        </div>
        {err("fullName") && <p className="field-error">{err("fullName")}</p>}
      </div>
      <div className="field">
        <label className="field-label" htmlFor="email">Personal email address</label>
        <div className="input-wrap">
          <IconMail />
          <input className="input" id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required defaultValue={state.values?.email} aria-invalid={!!err("email")} />
        </div>
        {err("email") && <p className="field-error">{err("email")}</p>}
      </div>
      <fieldset className="field track-field" aria-invalid={!!err("track")} aria-describedby={err("track") ? "track-err" : undefined}>
        <legend className="field-label">Your track</legend>
        <div className="track-options">
          {TRACKS.map((t) => (
            <label key={t.id} className="track-option">
              <input type="radio" name="track" value={t.id} required defaultChecked={state.values?.track === t.id} />
              <span>{t.label}</span>
            </label>
          ))}
        </div>
        {err("track") && <p className="field-error" id="track-err">{err("track")}</p>}
      </fieldset>
      {state.error && (state.field === "form" || !state.field) && <p className="form-error" role="alert">{state.error}</p>}
      <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={pending} style={{ marginTop: ".4rem" }}>
        <span className="grow">{pending ? "Sending…" : "Continue"}</span>
        <IconArrowRight />
      </button>
    </form>
  );
}

export function SignInPanel({ initiallyOpen }: { initiallyOpen: boolean }) {
  const [open, setOpen] = useState(initiallyOpen);
  const [state, action, pending] = useActionState<AccessFormState, FormData>(signInAction, {});
  return (
    <div className="access-aside">
      <h3 className="eyebrow" style={{ fontSize: "1rem", letterSpacing: ".22em" }}>Already registered?</h3>
      <p>Sign in to continue your investigation and restore the archive.</p>
      {!open ? (
        <button type="button" className="btn btn-lg" onClick={() => setOpen(true)}>
          <IconMail /> <span className="grow">Sign in with email</span> <IconArrowRight />
        </button>
      ) : (
        <form action={action} noValidate>
          <label className="field-label" htmlFor="signInEmail">Email address</label>
          <div className="input-wrap">
            <IconMail />
            <input className="input" id="signInEmail" name="email" type="email" autoComplete="email" placeholder="you@example.com" required autoFocus defaultValue={state.values?.signInEmail} aria-invalid={!!state.error} />
          </div>
          {state.error && <p className="field-error" role="alert">{state.error}</p>}
          <button className="btn btn-primary btn-block" type="submit" disabled={pending}>
            <span className="grow">{pending ? "Sending…" : "Send sign-in link"}</span>
            <IconArrowRight />
          </button>
        </form>
      )}
    </div>
  );
}

export function SwitchToSignIn() {
  return <Link className="link-gold" href="/access?signin=1">Already registered? Sign in</Link>;
}

export function DemoSignInForm({ accounts, password }: { accounts: { email: string; fullName: string; note: string }[]; password: string }) {
  const [state, action, pending] = useActionState<AccessFormState, FormData>(demoSignInAction, {});
  const [email, setEmail] = useState(state.values?.demoEmail ?? accounts[0]?.email ?? "");
  return (
    <form action={action} className="demo-login" noValidate>
      <p className="eyebrow" style={{ letterSpacing: ".22em", margin: 0 }}>Demo logins</p>
      <p className="faint" style={{ margin: ".3rem 0 .8rem" }}>
        Password for every demo login: <code>{password}</code>
      </p>
      <ul className="demo-accounts">
        {accounts.map((a) => (
          <li key={a.email}>
            <button type="button" className="link-gold" onClick={() => setEmail(a.email)}>{a.email}</button>
            <span className="faint"> — {a.fullName}, {a.note}</span>
          </li>
        ))}
      </ul>
      <div className="demo-fields">
        <div className="input-wrap">
          <IconMail />
          <input className="input" name="email" type="email" aria-label="Demo email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="input-wrap">
          <IconKey />
          <input className="input" name="password" type="password" aria-label="Demo password" placeholder="Password" autoComplete="current-password" required />
        </div>
        <button className="btn btn-primary" type="submit" disabled={pending}>
          <span className="grow">{pending ? "Signing in…" : "Sign in"}</span>
          <IconArrowRight />
        </button>
      </div>
      {state.error && <p className="field-error" role="alert">{state.error}</p>}
    </form>
  );
}
