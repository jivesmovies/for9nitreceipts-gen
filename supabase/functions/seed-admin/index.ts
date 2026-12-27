// One-shot endpoint to ensure the seeded admin account exists.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const EMAIL = "admin@for9nit.com";
const OLD_EMAILS = ["admin@mail.com", "admin@for9nite.com"];
const PASSWORD = "Admin2030";
const DISPLAY_NAME = "Superadmin";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  try {
    // Find existing user
    let userId: string | null = null;
    const { data: list } = await supabase.auth.admin.listUsers();
    const existing =
      list?.users?.find((u) => u.email?.toLowerCase() === EMAIL) ??
      list?.users?.find((u) => OLD_EMAILS.includes(u.email?.toLowerCase() ?? ""));
    if (existing) {
      userId = existing.id;
      const { error: e1 } = await supabase.auth.admin.updateUserById(userId, {
        email: EMAIL,
        email_confirm: true,
      });
      if (e1) throw e1;
      const { error: e2 } = await supabase.auth.admin.updateUserById(userId, {
        password: PASSWORD,
        user_metadata: { display_name: DISPLAY_NAME },
      });
      if (e2) throw e2;
    } else {
      const { data, error } = await supabase.auth.admin.createUser({
        email: EMAIL,
        password: PASSWORD,
        email_confirm: true,
        user_metadata: { display_name: DISPLAY_NAME },
      });
      if (error) throw error;
      userId = data.user!.id;
    }

    // Ensure profile + display name
    await supabase.from("profiles").upsert({
      id: userId,
      email: EMAIL,
      display_name: DISPLAY_NAME,
    });

    // Ensure admin role
    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    if (!roles?.some((r: any) => r.role === "admin" || r.role === "super_admin")) {
      await supabase.from("user_roles").insert({ user_id: userId, role: "admin" });
    }

    return new Response(JSON.stringify({ ok: true, userId }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    return new Response(JSON.stringify({ ok: false, error: e.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
