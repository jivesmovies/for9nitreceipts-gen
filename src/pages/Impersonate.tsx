import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

// Landing page for admin "Login as user" sessions. The admin-impersonate-user
// edge function returns a one-time token_hash; verifying it here signs this
// tab in as the target user without touching the admin's own tab.
export default function Impersonate() {
  const [message, setMessage] = useState("Signing you in…");
  const navigate = useNavigate();

  useEffect(() => {
    const tokenHash = new URLSearchParams(window.location.search).get("token_hash");
    if (!tokenHash) {
      setMessage("Missing session token. Ask the admin to try again.");
      return;
    }
    // Keep the admin's session backup in this tab only (sessionStorage is
    // tab-scoped) so the shared storage can hold the impersonated session
    // without clobbering the admin's own tab. The dashboard banner uses it
    // for "Return to admin".
    const backup = localStorage.getItem("f9-admin-session-backup");
    localStorage.removeItem("f9-admin-session-backup");
    if (backup) sessionStorage.setItem("f9-impersonation-backup", backup);
    supabase.auth
      .verifyOtp({ type: "magiclink", token_hash: tokenHash })
      .then(({ error }) => {
        if (error) {
          setMessage(error.message || "This sign-in link is invalid or has expired. Ask the admin to try again.");
          return;
        }
        navigate("/dashboard", { replace: true });
      });
  }, [navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background text-foreground p-4">
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}
