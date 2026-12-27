import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldAlert, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

const BACKUP_KEY = "f9-impersonation-backup";

export const getImpersonationBackup = (): { access_token: string; refresh_token: string } | null => {
  try {
    const raw = sessionStorage.getItem(BACKUP_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const ImpersonationBanner = ({ email }: { email?: string | null }) => {
  const [backup, setBackup] = useState(getImpersonationBackup);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  if (!backup) return null;

  const returnToAdmin = async () => {
    setBusy(true);
    const { error } = await supabase.auth.setSession({
      access_token: backup.access_token,
      refresh_token: backup.refresh_token,
    });
    if (error) {
      // Backup session is no longer valid — drop it and send the admin to sign in.
      sessionStorage.removeItem(BACKUP_KEY);
      await supabase.auth.signOut();
      navigate("/auth", { replace: true });
      return;
    }
    sessionStorage.removeItem(BACKUP_KEY);
    setBackup(null);
    // Full reload so the admin role is loaded before the admin console renders.
    window.location.assign("/admin");
  };

  return (
    <div className="sticky top-0 z-50 flex items-center justify-center gap-3 bg-amber-500 px-4 py-2 text-sm font-medium text-amber-950">
      <ShieldAlert className="h-4 w-4 shrink-0" />
      <span className="truncate">
        You're viewing this account as admin{email ? ` (${email})` : ""}.
      </span>
      <button
        onClick={returnToAdmin}
        disabled={busy}
        className="inline-flex shrink-0 items-center gap-1 rounded-md bg-amber-950 px-3 py-1 text-xs font-semibold text-amber-50 hover:bg-amber-900 disabled:opacity-60"
      >
        <LogOut className="h-3 w-3" />
        {busy ? "Returning…" : "Return to admin"}
      </button>
    </div>
  );
};
