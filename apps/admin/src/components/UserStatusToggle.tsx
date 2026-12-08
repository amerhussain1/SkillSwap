"use client";

// Activate / deactivate a user with a confirmation step. Calls the
// admin_set_user_active() RPC, which verifies admin status server-side
// and writes an audit log row. The admin cannot change their own status
// (the RPC rejects it).
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getBrowserSupabase } from "@/lib/supabase";

interface Props {
  userId: string;
  displayName: string;
  isActive: boolean;
  isSelf: boolean;
}

export default function UserStatusToggle({
  userId,
  displayName,
  isActive,
  isSelf,
}: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (isSelf) {
    return <span className="muted">This is you</span>;
  }

  async function handleClick() {
    const action = isActive ? "deactivate" : "activate";
    const ok = window.confirm(
      `Are you sure you want to ${action} ${displayName}? ` +
        (isActive
          ? "They will no longer be able to use the SkillSwap app until reactivated."
          : "They will be able to use the SkillSwap app again.") +
        " This action is written to the audit log.",
    );
    if (!ok) return;
    setBusy(true);
    setError(null);
    try {
      const supabase = getBrowserSupabase();
      const { error: rpcError } = await supabase.rpc(
        "admin_set_user_active",
        { p_user_id: userId, p_is_active: !isActive },
      );
      if (rpcError) throw new Error(rpcError.message);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="toggle-wrap">
      <button
        type="button"
        className={isActive ? "btn btn-danger" : "btn btn-primary"}
        onClick={handleClick}
        disabled={busy}
      >
        {busy ? "Saving…" : isActive ? "Deactivate" : "Activate"}
      </button>
      {error ? <span className="inline-error">{error}</span> : null}
    </span>
  );
}
