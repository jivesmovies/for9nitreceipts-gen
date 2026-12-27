import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const jsonResponse = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  if (!body || typeof body !== "object") {
    return jsonResponse({ error: "Invalid signup details" }, 400);
  }

  const input = body as Record<string, unknown>;
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const password = typeof input.password === "string" ? input.password : "";
  const username = typeof input.username === "string" ? input.username.trim().toLowerCase() : "";
  const displayName = typeof input.display_name === "string" ? input.display_name.trim() : username;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return jsonResponse({ error: "Enter a valid email address." }, 400);
  }
  if (password.length < 6) {
    return jsonResponse({ error: "Password must be at least 6 characters." }, 400);
  }
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    return jsonResponse({ error: "Username must be 3-20 chars (letters, numbers, underscore)." }, 400);
  }
  if (displayName.length > 100) {
    return jsonResponse({ error: "Display name must be 100 characters or fewer." }, 400);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("Signup function is missing Supabase service configuration.");
    return jsonResponse({ error: "Signup is temporarily unavailable." }, 500);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: existingUsername, error: usernameError } = await admin
    .from("profiles")
    .select("id")
    .eq("username", username)
    .maybeSingle();
  if (usernameError) {
    console.error("Failed to check signup username:", usernameError.message);
    return jsonResponse({ error: "Could not verify username availability." }, 500);
  }
  if (existingUsername) return jsonResponse({ error: "That username is already taken." }, 409);

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      display_name: displayName || username,
      username,
    },
  });
  if (error) {
    console.error("Failed to create signup user:", error.message);
    return jsonResponse({ error: error.message }, 400);
  }

  return jsonResponse({ user_id: data.user.id }, 201);
});
