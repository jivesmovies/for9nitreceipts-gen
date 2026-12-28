import { createContext, useContext, useEffect, useRef, useState, ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { getRoleAccess } from "@/lib/admin-access";

interface Profile {
  id: string;
  email: string | null;
  display_name: string | null;
  avatar_url: string | null;
  credits: number;
}

interface AuthCtx {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  loading: boolean;
  authError: string | null;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthCtx | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const authRequestId = useRef(0);
  const activeUserId = useRef<string | null>(null);
  const receivedAuthEvent = useRef(false);

  const loadProfile = async (uid: string, requestId?: number) => {
    const { data: p } = await supabase.from("profiles").select("*").eq("id", uid).maybeSingle();
    if (requestId !== undefined && requestId !== authRequestId.current) return;
    setProfile(p as Profile | null);
    const roleAccess = await getRoleAccess(uid);
    if (requestId !== undefined && requestId !== authRequestId.current) return;
    setIsAdmin(roleAccess.isAdmin);
    setIsSuperAdmin(roleAccess.isSuperAdmin);
  };

  useEffect(() => {
    let active = true;
    const applySession = (s: Session | null) => {
      const requestId = ++authRequestId.current;
      activeUserId.current = s?.user.id ?? null;
      setAuthError(null);
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        setLoading(true);
        setProfile(null);
        setIsAdmin(false);
        setIsSuperAdmin(false);
        setTimeout(() => {
          if (!active) return;
          void loadProfile(s.user.id, requestId)
            .catch((error: unknown) => {
              if (requestId !== authRequestId.current) return;
              console.error("Failed to load authenticated user data", error);
              setAuthError("Could not load your account permissions. Reload this page to try again.");
            })
            .finally(() => {
              if (active && requestId === authRequestId.current) setLoading(false);
            });
        }, 0);
      } else {
        setProfile(null);
        setIsAdmin(false);
        setIsSuperAdmin(false);
        setLoading(false);
      }
    };

    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      receivedAuthEvent.current = true;
      if (event === "TOKEN_REFRESHED" && s?.user.id === activeUserId.current) {
        setSession(s);
        setUser(s.user);
        return;
      }
      applySession(s);
    });

    void supabase.auth.getSession()
      .then(({ data: { session: s }, error }) => {
        if (!active || receivedAuthEvent.current) return;
        if (error) {
          console.error("Failed to restore the Supabase session", error);
          setAuthError("Could not restore your session. Reload this page to try again.");
          setLoading(false);
          return;
        }
        applySession(s);
      })
      .catch((error: unknown) => {
        if (!active || receivedAuthEvent.current) return;
        console.error("Failed to restore the Supabase session", error);
        setAuthError("Could not restore your session. Reload this page to try again.");
        setLoading(false);
      });

    return () => {
      active = false;
      authRequestId.current += 1;
      sub.subscription.unsubscribe();
    };
  }, []);

  // Realtime: keep profile (credits, suspension, name) in sync when admin updates it
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`profile-${user.id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "profiles", filter: `id=eq.${user.id}` },
        (payload) => {
          setProfile((prev) => ({ ...(prev as any), ...(payload.new as any) }));
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  const refreshProfile = async () => {
    if (user) await loadProfile(user.id, authRequestId.current);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <Ctx.Provider value={{ user, session, profile, isAdmin, isSuperAdmin, loading, authError, refreshProfile, signOut }}>
      {children}
    </Ctx.Provider>
  );
};

export const useAuth = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth must be used within AuthProvider");
  return c;
};
