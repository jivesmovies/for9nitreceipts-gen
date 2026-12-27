import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Bell, Coins, ArrowLeftRight, Megaphone, Info, Trash2, Check, CheckCheck,
} from "lucide-react";

export type NotificationRow = {
  id: string;
  user_id: string;
  title: string;
  body: string | null;
  type: string;
  read: boolean;
  created_at: string;
};

const TYPE_META: Record<string, { icon: LucideIcon; color: string }> = {
  credit: { icon: Coins, color: "text-emerald-600 bg-emerald-500/10" },
  transaction: { icon: ArrowLeftRight, color: "text-cyan-600 bg-cyan-500/10" },
  announcement: { icon: Megaphone, color: "text-amber-400 bg-amber-500/10" },
  info: { icon: Info, color: "text-muted-foreground bg-muted/60" },
};

export function useNotifications(userId: string | undefined) {
  const [rows, setRows] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) {
      setRows([]);
      setLoading(false);
      setLoadError(null);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from("notifications")
      .select("id, user_id, title, body, type, read, created_at")
      .order("created_at", { ascending: false })
      .limit(200);
    setLoadError(error?.message ?? null);
    setRows((data ?? []) as NotificationRow[]);
    setLoading(false);
  }, [userId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!userId) return;
    const ch = supabase
      .channel(`user-notifications-${userId}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        () => load(),
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [userId, load]);

  const unread = rows.filter((r) => !r.read).length;
  return { rows, loading, unread, loadError, reload: load, setRows };
}

export function NotificationsView({
  userId,
  variant = "dark",
}: {
  userId: string | undefined;
  variant?: "dark" | "light";
}) {
  const { toast } = useToast();
  const { rows, loading, unread, loadError, reload, setRows } = useNotifications(userId);
  const dark = variant === "dark";

  const markRead = async (id: string) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, read: true } : r)));
    const { error } = await supabase.from("notifications").update({ read: true }).eq("id", id);
    if (error) {
      toast({ title: "Failed to update notification", description: error.message, variant: "destructive" });
      reload();
    }
  };

  const markAll = async () => {
    if (!userId) return;
    setRows((prev) => prev.map((r) => ({ ...r, read: true })));
    const { error } = await supabase.from("notifications").update({ read: true }).eq("user_id", userId).eq("read", false);
    if (error) {
      toast({ title: "Failed to update notifications", description: error.message, variant: "destructive" });
      reload();
    }
  };

  const remove = async (id: string) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
    const { error } = await supabase.from("notifications").delete().eq("id", id);
    if (error) { toast({ title: "Failed to delete", description: error.message, variant: "destructive" }); reload(); }
  };

  const clearAll = async () => {
    if (!userId) return;
    setRows([]);
    const { error } = await supabase.from("notifications").delete().eq("user_id", userId);
    if (error) {
      toast({ title: "Failed to clear notifications", description: error.message, variant: "destructive" });
      reload();
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className={`text-xl font-bold ${dark ? "" : "text-slate-900"}`}>Notifications</h2>
          <p className={`text-sm mt-0.5 ${dark ? "text-muted-foreground" : "text-muted-foreground"}`}>
            {loadError ? "Notifications could not be loaded" : unread > 0 ? `${unread} unread` : "You're all caught up"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {unread > 0 && (
            <Button size="sm" variant="outline" className={dark ? "bg-transparent border-border text-foreground hover:bg-muted" : ""} onClick={markAll}>
              <CheckCheck className="h-4 w-4" /> Mark all read
            </Button>
          )}
          {rows.length > 0 && (
            <Button size="sm" variant="outline" className="text-rose-500 border-rose-300/40 hover:bg-rose-500/10 bg-transparent" onClick={clearAll}>
              <Trash2 className="h-4 w-4" /> Clear all
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className={`h-20 rounded-xl animate-pulse ${dark ? "bg-muted/60" : "bg-slate-100"}`} />
          ))}
        </div>
      ) : loadError ? (
        <div className={`rounded-xl border p-10 text-center ${dark ? "border-border text-muted-foreground" : "border-slate-200 text-muted-foreground"}`}>
          Could not load notifications: {loadError}
        </div>
      ) : rows.length === 0 ? (
        <div className={`rounded-xl border p-10 text-center ${dark ? "border-border text-muted-foreground" : "border-slate-200 text-muted-foreground"}`}>
          <Bell className="h-8 w-8 mx-auto mb-3 opacity-50" />
          No notifications yet.
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((n) => {
            const meta = TYPE_META[n.type] || TYPE_META.info;
            const Icon = meta.icon;
            return (
              <div
                key={n.id}
                className={`relative flex gap-3 rounded-xl border p-4 transition ${
                  dark
                    ? `border-border ${n.read ? "bg-muted/50" : "bg-gradient-to-r from-cyan-500/10 to-blue-600/5 border-cyan-500/40"}`
                    : `border-slate-200 ${n.read ? "bg-white" : "bg-cyan-50 border-cyan-200"}`
                }`}
              >
                <div className={`h-10 w-10 shrink-0 rounded-lg grid place-items-center ${meta.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className={`text-sm font-semibold ${dark ? "" : "text-slate-900"}`}>{n.title}</div>
                  {n.body && <div className={`text-sm mt-0.5 ${dark ? "text-muted-foreground" : "text-slate-600"}`}>{n.body}</div>}
                  <div className={`text-xs mt-1 ${dark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                    {new Date(n.created_at).toLocaleString()}
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  {!n.read && (
                    <button onClick={() => markRead(n.id)} title="Mark as read" className={`p-1.5 rounded-md ${dark ? "text-muted-foreground hover:text-cyan-700 hover:bg-muted" : "text-muted-foreground hover:text-cyan-600 hover:bg-slate-100"}`}>
                      <Check className="h-4 w-4" />
                    </button>
                  )}
                  <button onClick={() => remove(n.id)} title="Delete" className={`p-1.5 rounded-md text-rose-500 hover:bg-rose-500/10`}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
