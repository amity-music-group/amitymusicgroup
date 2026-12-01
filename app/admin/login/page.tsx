"use client";

import Image from "next/image";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createSupabaseBrowserClient } from "@/lib/supabase-browser";

/**
 * Admin sign in with Supabase Auth — email code only, no passwords.
 * Each admin signs in with their own email address:
 * - Enter an email address. Supabase emails a 6-digit code.
 * - Enter the code. Supabase verifies it and signs them in.
 * The emailed code also comes with a sign-in link (via /auth/callback)
 * for anyone who prefers to click instead of typing the code.
 * Only the email addresses on the allowlist can get into /admin —
 * anyone else is turned away after signing in.
 */
type Step = "email" | "code";

export default function AdminLoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  // A sign-in failure lands back here as ?error=… — read it once,
  // as the initial error, rather than setting state in an effect.
  const [error, setError] = useState(() => {
    if (typeof window === "undefined") return "";
    const params = new URLSearchParams(window.location.search);
    if (params.get("error") === "not-allowed") {
      return "That email address is not approved for the admin portal.";
    }
    return params.get("error")
      ? "That sign-in did not work. Please try again."
      : "";
  });
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  // Already signed in? Go straight to the admin.
  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        const params = new URLSearchParams(window.location.search);
        const next = params.get("next") || "/admin";
        router.push(next.startsWith("/") ? next : "/admin");
      }
    });
  }, [router]);

  function callbackUrl(next: string): string {
    return `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
  }

  function nextParam(): string {
    if (typeof window === "undefined") return "/admin";
    const params = new URLSearchParams(window.location.search);
    const next = params.get("next") || "/admin";
    return next.startsWith("/") ? next : "/admin";
  }

  async function sendCode(): Promise<boolean> {
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: callbackUrl(nextParam()) },
    });
    if (error) {
      setError(error.message);
      return false;
    }
    return true;
  }

  async function handleSendCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      if (await sendCode()) {
        setStep("code");
        setInfo(`Check ${email} for your 6-digit sign-in code.`);
      }
    } catch {
      setError("Could not send the code. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setError("");
    setInfo("");
    setLoading(true);
    try {
      if (await sendCode()) {
        setInfo(`Sent a new code to ${email}.`);
      }
    } catch {
      setError("Could not send the code. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.verifyOtp({
        email,
        token: code.trim(),
        type: "email",
      });
      if (error) {
        setError(error.message);
        return;
      }
      router.push(nextParam());
      router.refresh();
    } catch {
      setError("Could not verify the code. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function backToEmail() {
    setStep("email");
    setError("");
    setInfo("");
    setCode("");
  }

  return (
    <div className="mx-auto max-w-md py-16">
      <Image
        src="/amity-logo-tile.png"
        alt="Amity Music Group logo"
        width={48}
        height={48}
        className="h-12 w-12"
      />
      <p className="mt-5 text-xs font-bold uppercase tracking-[0.3em] text-[#111111]">
        Amity Music Group <span className="text-neutral-500">Admin</span>
      </p>
      <h1 className="mt-4 text-3xl font-black tracking-tight">
        {step === "email" ? "Admin sign in" : "Enter your code"}
      </h1>
      <p className="mt-3 text-sm leading-7 text-neutral-600">
        {step === "email"
          ? "Welcome back. Sign in with a code emailed to you — no password to remember. Only approved email addresses can get in."
          : `We emailed a 6-digit code to ${email}. Enter it below to sign in.`}
      </p>

      <div className="mt-8 rounded-xl border border-black/10 bg-[#f5f5f5] p-6">
        {step === "email" ? (
          <form onSubmit={handleSendCode}>
            <label htmlFor="email" className="mb-2 block text-sm text-[#111111]">
              Email address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full rounded-md border border-black/15 bg-white px-4 py-3 text-sm text-[#111111] placeholder:text-neutral-400 outline-none transition focus:border-black"
              placeholder="you@amitymusicgroup.com"
            />

            {error ? (
              <p role="alert" className="mt-4 text-sm text-red-600">
                {error}
              </p>
            ) : null}
            {info ? <p className="mt-4 text-sm text-[#111111]">{info}</p> : null}

            <button
              type="submit"
              disabled={loading}
              className="mt-6 w-full rounded-md bg-[#111111] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Please wait…" : "Email me a code"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyCode}>
            <label htmlFor="code" className="mb-2 block text-sm text-[#111111]">
              6-digit code
            </label>
            <input
              id="code"
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={code}
              onChange={(event) => setCode(event.target.value)}
              className="w-full rounded-md border border-black/15 bg-white px-4 py-3 text-sm tracking-[0.5em] text-[#111111] placeholder:text-neutral-400 outline-none transition focus:border-black"
              placeholder="123456"
            />

            {error ? (
              <p role="alert" className="mt-4 text-sm text-red-600">
                {error}
              </p>
            ) : null}
            {info ? <p className="mt-4 text-sm text-[#111111]">{info}</p> : null}

            <button
              type="submit"
              disabled={loading}
              className="mt-6 w-full rounded-md bg-[#111111] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Please wait…" : "Sign in"}
            </button>
          </form>
        )}

        {step === "code" ? (
          <div className="mt-6 space-y-2 text-center text-sm">
            <p>
              <button
                type="button"
                onClick={handleResend}
                disabled={loading}
                className="text-neutral-600 hover:text-black disabled:opacity-50"
              >
                Send a new code
              </button>
            </p>
            <p>
              <button
                type="button"
                onClick={backToEmail}
                className="text-neutral-600 hover:text-black"
              >
                Use a different email
              </button>
            </p>
          </div>
        ) : null}
      </div>

      <p className="mt-6 text-center text-sm">
        <Link href="/" className="text-neutral-600 transition hover:text-black">
          Back to Amity Music Group ↗
        </Link>
      </p>
    </div>
  );
}
