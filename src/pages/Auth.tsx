import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { getRoleAccess } from "@/lib/admin-access";
import { useToast } from "@/hooks/use-toast";
import { Receipt, ArrowLeft, Eye, EyeOff } from "lucide-react";

export default function AuthPage() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [identifier, setIdentifier] = useState(""); // email or username (sign in)
  const [email, setEmail] = useState(""); // sign up
  const [username, setUsername] = useState(""); // sign up
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();
  const { user, isAdmin, loading } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    if (!loading && user) navigate(isAdmin ? "/admin" : "/dashboard", { replace: true });
  }, [user, isAdmin, loading, navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const uname = username.trim().toLowerCase();
        if (!/^[a-z0-9_]{3,20}$/.test(uname)) {
          throw new Error("Username must be 3-20 chars (letters, numbers, underscore).");
        }
        const normalizedEmail = email.trim().toLowerCase();
        const { error: signupError } = await supabase.functions.invoke("instant-signup", {
          body: {
            email: normalizedEmail,
            password,
            display_name: displayName || uname,
            username: uname,
          },
        });
        if (signupError) throw signupError;

        const { error: signinError } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (signinError) throw signinError;
        toast({ title: "Account created", description: "You're signed in." });
      } else {
        const id = identifier.trim();
        let loginEmail = id;
        if (!id.includes("@")) {
          const { data, error } = await supabase.rpc("get_email_for_username", {
            _username: id,
          });
          if (error) throw error;
          if (!data) throw new Error("No account found with that username.");
          loginEmail = data as string;
        }
        const { error } = await supabase.auth.signInWithPassword({
          email: loginEmail,
          password,
        });
        if (error) throw error;
      }
      // Send administrators directly to the admin console after sign-in.
      const { data: { user: signedInUser }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!signedInUser) throw new Error("Unable to load signed-in user.");
      const roleAccess = await getRoleAccess(signedInUser.id);
      navigate(roleAccess.isAdmin ? "/admin" : "/dashboard", { replace: true });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#0B0F19] via-[#0f1525] to-[#0B0F19] p-4">
      <div className="w-full max-w-md">
        {/* Back to home */}
        <div className="mb-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-cyan-400 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to home
          </Link>
        </div>

        <Link to="/" className="flex items-center justify-center gap-2 mb-6 text-foreground">
          <img src="/app-icon-192.png" alt="for9nit" className="h-8 w-8 rounded-lg" />
          <span className="text-xl font-bold text-white">for9nit</span>
        </Link>

        <Card className="bg-[#111827]/80 border-white/5 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="text-white">
              {mode === "signin" ? "Welcome back" : "Create your account"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-4">
              {mode === "signup" && (
                <>
                  <div>
                    <Label htmlFor="dn" className="text-gray-300">Display name</Label>
                    <Input
                      id="dn"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="mt-1 bg-[#0B0F19] border-white/10 text-white focus:border-cyan-400/50"
                    />
                  </div>
                  <div>
                    <Label htmlFor="un" className="text-gray-300">Username</Label>
                    <Input
                      id="un"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g. john_doe"
                      className="mt-1 bg-[#0B0F19] border-white/10 text-white focus:border-cyan-400/50"
                    />
                  </div>
                  <div>
                    <Label htmlFor="em" className="text-gray-300">Email</Label>
                    <Input
                      id="em"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="mt-1 bg-[#0B0F19] border-white/10 text-white focus:border-cyan-400/50"
                    />
                  </div>
                </>
              )}
              {mode === "signin" && (
                <div>
                  <Label htmlFor="id" className="text-gray-300">Email or username</Label>
                  <Input
                    id="id"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="you@example.com or username"
                    className="mt-1 bg-[#0B0F19] border-white/10 text-white focus:border-cyan-400/50"
                  />
                </div>
              )}
              <div>
                <Label htmlFor="pw" className="text-gray-300">Password</Label>
                <div className="relative mt-1">
                  <Input
                    id="pw"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="bg-[#0B0F19] border-white/10 text-white focus:border-cyan-400/50 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-400 hover:text-cyan-400 transition-colors"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>


              <Button
                type="submit"
                className="w-full bg-cyan-400 hover:bg-cyan-500 text-[#0B0F19] font-bold"
                disabled={busy}
              >
                {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Sign up"}
              </Button>
            </form>
            <button
              onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
              className="text-sm text-gray-400 mt-4 w-full text-center hover:text-cyan-400 transition-colors"
            >
              {mode === "signin" ? "Need an account? Sign up" : "Already have an account? Sign in"}
            </button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
