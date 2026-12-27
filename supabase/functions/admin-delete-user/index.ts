import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const errorMessage = (error: unknown) => error instanceof Error ? error.message : String(error);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const auth = req.headers.get("Authorization");
    if (!auth) return new Response(JSON.stringify({ error: "Missing auth" }), { status: 401, headers: cors });

    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(url, anon, { global: { headers: { Authorization: auth } } });
    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError) throw userError;
    if (!user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: cors });

    const admin = createClient(url, service);
    const { data: roles, error: roleError } = await admin.from("user_roles").select("role").eq("user_id", user.id);
    if (roleError) throw roleError;
    if (!roles?.some((r) => r.role === "admin" || r.role === "super_admin"))
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: cors });

    const { target_user_id } = await req.json();
    if (!target_user_id) return new Response(JSON.stringify({ error: "Missing target_user_id" }), { status: 400, headers: cors });

    const removeBucketFiles = async (bucket: string) => {
      const storage = admin.storage.from(bucket);
      const collectFiles = async (prefix: string): Promise<string[]> => {
        const paths: string[] = [];
        let offset = 0;
        while (true) {
          const { data, error } = await storage.list(prefix, { limit: 1000, offset });
          if (error) throw error;
          const entries = data ?? [];
          for (const entry of entries) {
            const path = `${prefix}/${entry.name}`;
            if (entry.id) paths.push(path);
            else paths.push(...await collectFiles(path));
          }
          if (entries.length < 1000) break;
          offset += 1000;
        }
        return paths;
      };

      const paths = await collectFiles(target_user_id);
      for (let index = 0; index < paths.length; index += 100) {
        const { error } = await storage.remove(paths.slice(index, index + 100));
        if (error) throw error;
      }
    };

    for (const bucket of ["avatars", "deposit-receipts", "receipt-snapshots", "chat-attachments"]) {
      await removeBucketFiles(bucket);
    }

    const deletions = await Promise.all([
      admin.from("user_roles").delete().eq("user_id", target_user_id),
      admin.from("credit_transactions").delete().eq("user_id", target_user_id),
      admin.from("support_messages").delete().eq("user_id", target_user_id),
      admin.from("deposits").delete().eq("user_id", target_user_id),
      admin.from("receipt_history").delete().eq("user_id", target_user_id),
      admin.from("notifications").delete().eq("user_id", target_user_id),
      admin.from("mock_transactions").delete().eq("user_id", target_user_id),
      admin.from("user_platform_access").delete().eq("user_id", target_user_id),
      admin.from("profiles").delete().eq("id", target_user_id),
    ]);
    const deletionError = deletions.find(({ error }) => error)?.error;
    if (deletionError) throw deletionError;

    const { error: delErr } = await admin.auth.admin.deleteUser(target_user_id);
    if (delErr) throw delErr;

    return new Response(JSON.stringify({ ok: true }), { headers: { ...cors, "Content-Type": "application/json" } });
  } catch (error: unknown) {
    return new Response(JSON.stringify({ error: errorMessage(error) }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
  }
});
