import { supabase } from "@/integrations/supabase/client";

interface RoleAccess {
  isAdmin: boolean;
  isSuperAdmin: boolean;
}

export const getRoleAccess = async (uid: string): Promise<RoleAccess> => {
  const { data: roles, error } = await supabase.from("user_roles").select("role").eq("user_id", uid);
  const rolesAvailable = !error;
  const isSuperAdmin = !!roles?.some(({ role }) => role === "super_admin");
  const hasAdminRole = !!roles?.some(({ role }) => role === "admin");
  if (isSuperAdmin || hasAdminRole) return { isAdmin: true, isSuperAdmin };

  const roleChecks = await Promise.all([
    supabase.rpc("has_role", { _user_id: uid, _role: "admin" }),
    supabase.rpc("has_role", { _user_id: uid, _role: "super_admin" }),
  ]);
  const hasRoleAdmin = roleChecks[0].data === true;
  const hasRoleSuperAdmin = roleChecks[1].data === true;
  if (roleChecks[1].error && hasRoleAdmin) throw roleChecks[1].error;
  if (hasRoleAdmin || hasRoleSuperAdmin) {
    return { isAdmin: true, isSuperAdmin: isSuperAdmin || hasRoleSuperAdmin };
  }
  if (rolesAvailable) return { isAdmin: false, isSuperAdmin: false };

  const roleCheckError = roleChecks.find(({ error: checkError }) => checkError)?.error;
  if (roleCheckError) throw roleCheckError;
  if (error) throw error;
  return { isAdmin: false, isSuperAdmin: false };
};
