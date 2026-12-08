"use client";

// Admin sign-in: email/password via Supabase Auth, then the am_i_admin()
// RPC verifies the account is in the admin_users allowlist. Non-admins
// are signed straight back out and never reach the dashboard.
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { getBrowserSupabase } from "@/lib/supabase";

const ERROR_MESSAGES: Record<string, string> = {
  "not-admin":
    "This account is signed in, but it is not an admin. Ask the project owner to add it to the admin allowlist (see ADMIN_BOOTSTRAP.md).",
  session: "Your session expired or you are not signed in. Please sign in again.",
  config:
    "The admin app is not configured: NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY are missing. See apps/admin/.env.example.",
};

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const errorParam = searchParams.get("error");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(
    errorParam ? (ERROR_MESSAGES[errorParam] ?? "Something went wrong.") : null,
  );
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const supabase = getBrowserSupabase();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) {
        setError("Sign-in failed: invalid email or password.");
        return;
      }
      const { data: isAdmin, error: adminError } = await supabase.rpc(
        "am_i_admin",
      );
      if (adminError || !isAdmin) {
        await supabase.auth.signOut();
        setError(ERROR_MESSAGES["not-admin"]);
        return;
      }
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Sign-in failed. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      {error ? (
        <p className="error-text" role="alert">
          {error}
        </p>
      ) : null}
      <div className="field">
        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="admin@example.com"
        />
      </div>
      <div className="field">
        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
      <p className="small muted" style={{ marginTop: 14 }}>
        No self-service admin sign-up exists. The project owner adds admins
        with SQL — see ADMIN_BOOTSTRAP.md.
      </p>
    </form>
  );
}
