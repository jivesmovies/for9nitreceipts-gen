import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
  BarChart, Bar,
} from "recharts";
import {
  Receipt, Plus, Minus, Users, Shield, MessageSquare, Settings as SettingsIcon,
  LayoutDashboard, Pencil, Trash2, Ban, CheckCircle2, Send, UserPlus, Bell, Search,
  ArrowUpRight, TrendingUp, Coins, FileText, LogOut, ExternalLink, LogIn, Mail, Calendar,
  CreditCard, X, Clock, DollarSign, Zap, Paperclip, Check, CheckCheck,
} from "lucide-react";
import { BottomNav } from "@/components/BottomNav";
import { PlatformAccessDialog } from '@/components/PlatformAccessDialog';

interface UserRow {
  id: string;
  email: string | null;
  display_name: string | null;
  credits: number;
  created_at: string;
  suspended: boolean;
  role: "admin" | "super_admin" | "user";
  spent: number;
  receipts: number;
}
interface Msg {
  id: string; user_id: string; sender_id: string; is_admin: boolean;
  body: string; read: boolean; created_at: string; attachment_url?: string | null;
}

const NAV = [
  { id: "overview", label: "Dashboard", icon: LayoutDashboard },
  { id: "users", label: "Users", icon: Users },
  { id: "admins", label: "Admins", icon: Shield },
  { id: "payments", label: "Payments", icon: CreditCard },
  { id: "receipts", label: "Receipts", icon: Receipt },
  { id: "flash", label: "Flash USDT", icon: Zap },
  { id: "announcements", label: "Announcements", icon: Bell },
  { id: "chat", label: "Live Chat", icon: MessageSquare },
  { id: "settings", label: "Settings", icon: SettingsIcon },
];

export default function Admin() {
  const { signOut, user, profile, isSuperAdmin } = useAuth();
  const { toast } = useToast();
  const [tab, setTab] = useState("overview");
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<any>(null);
  const [txAll, setTxAll] = useState<any[]>([]);
  const [deltas, setDeltas] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<UserRow | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<UserRow | null>(null);
  const [query, setQuery] = useState("");

  const load = async () => {
    setLoading(true);
    const [{ data: profs }, { data: roles }, { data: s }, { data: tx }] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("user_id, role"),
      supabase.rpc("admin_stats"),
      supabase.from("credit_transactions").select("user_id, amount, created_at").order("created_at", { ascending: false }).limit(1000),
    ]);
    const roleMap = new Map<string, UserRow["role"]>();
    roles?.forEach((r: any) => roleMap.set(r.user_id, r.role));
    const spentMap = new Map<string, { spent: number; receipts: number }>();
    (tx ?? []).filter((t: any) => t.amount < 0).forEach((t: any) => {
      const cur = spentMap.get(t.user_id) ?? { spent: 0, receipts: 0 };
      cur.spent += -t.amount; cur.receipts += 1;
      spentMap.set(t.user_id, cur);
    });
    setUsers((profs ?? []).map((p: any) => ({
      ...p, role: roleMap.get(p.id) ?? "user",
      spent: spentMap.get(p.id)?.spent ?? 0,
      receipts: spentMap.get(p.id)?.receipts ?? 0,
    })));
    setStats(s); setTxAll(tx ?? []); setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const admins = useMemo(() => users.filter(u => u.role !== "user"), [users]);
  const filteredUsers = useMemo(() => {
    if (!query) return users;
    const q = query.toLowerCase();
    return users.filter(u => (u.email || "").toLowerCase().includes(q) || (u.display_name || "").toLowerCase().includes(q));
  }, [users, query]);

  // chart data: receipts per day (last 14 days)
  const chartData = useMemo(() => {
    const days = 14;
    const out: { date: string; receipts: number; credits: number }[] = [];
    const now = new Date(); now.setHours(0, 0, 0, 0);
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now); d.setDate(d.getDate() - i);
      out.push({ date: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }), receipts: 0, credits: 0 });
    }
    txAll.forEach((t: any) => {
      const d = new Date(t.created_at); d.setHours(0, 0, 0, 0);
      const diff = Math.floor((now.getTime() - d.getTime()) / 86400000);
      if (diff >= 0 && diff < days) {
        const idx = days - 1 - diff;
        if (t.amount < 0) { out[idx].receipts += 1; out[idx].credits += -t.amount; }
      }
    });
    return out;
  }, [txAll]);

  const topUsers = useMemo(() => [...users].sort((a, b) => b.receipts - a.receipts).slice(0, 7), [users]);

  // mutations
  const adjust = async (userId: string, sign: 1 | -1) => {
    const raw = parseInt(deltas[userId] || "0", 10);
    if (!raw || raw <= 0) return toast({ title: "Enter an amount", variant: "destructive" });
    const { error } = await supabase.rpc("admin_adjust_credits", {
      _target_user: userId, _delta: raw * sign,
      _reason: sign === 1 ? "Admin added credits" : "Admin deducted credits",
    });
    if (error) return toast({ title: "Failed", description: error.message, variant: "destructive" });
    toast({ title: "Credits updated" });
    setDeltas(d => ({ ...d, [userId]: "" })); load();
  };
  const toggleSuspend = async (u: UserRow) => {
    const { error } = await supabase.rpc("admin_set_suspended", { _target_user: u.id, _suspended: !u.suspended });
    if (error) return toast({ title: "Failed", description: error.message, variant: "destructive" });
    toast({ title: u.suspended ? "User unsuspended" : "User suspended" }); load();
  };
  const setRole = async (u: UserRow, role: "admin" | "user") => {
    const { error } = await supabase.rpc("admin_set_role", { _target_user: u.id, _role: role });
    if (error) return toast({ title: "Failed", description: error.message, variant: "destructive" });
    toast({ title: `Role set to ${role}` }); load();
  };
  const saveEdit = async () => {
    if (!editing) return;
    const { error } = await supabase.rpc("admin_update_profile", {
      _target_user: editing.id, _display_name: editing.display_name, _email: editing.email,
    });
    if (error) return toast({ title: "Failed", description: error.message, variant: "destructive" });
    toast({ title: "User updated" }); setEditing(null); load();
  };
  const deleteUser = async () => {
    if (!confirmDelete) return;
    const { error } = await supabase.functions.invoke("admin-delete-user", { body: { target_user_id: confirmDelete.id } });
    if (error) return toast({ title: "Failed", description: error.message, variant: "destructive" });
    toast({ title: "User deleted" }); setConfirmDelete(null); load();
  };
  const resetPassword = async () => {
    if (!editing) return;
    if (!newPassword || newPassword.length < 6) return toast({ title: "Password must be at least 6 characters", variant: "destructive" });
    const { error } = await supabase.functions.invoke("admin-update-password", {
      body: { target_user_id: editing.id, password: newPassword },
    });
    if (error) return toast({ title: "Failed", description: error.message, variant: "destructive" });
    toast({ title: "Password updated" }); setNewPassword("");
  };
  const impersonate = async (u: UserRow) => {
    toast({ title: "Generating session…", description: `Logging in as ${u.email}` });
    // Stash the admin session so the impersonated tab can hand the shared
    // storage back to the admin once its own in-memory session is established.
    const { data: { session: adminSession } } = await supabase.auth.getSession();
    if (adminSession) localStorage.setItem("f9-admin-session-backup", JSON.stringify(adminSession));
    const { data, error } = await supabase.functions.invoke("admin-impersonate-user", {
      body: { target_user_id: u.id },
    });
    if (error || !data?.token_hash) {
      return toast({ title: "Failed", description: error?.message || "Could not generate session", variant: "destructive" });
    }
    window.open(`${window.location.origin}/impersonate?token_hash=${encodeURIComponent(data.token_hash)}`, "_blank", "noopener,noreferrer");
  };

  const pageTitle = NAV.find(n => n.id === tab)?.label ?? "Dashboard";

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* SIDEBAR */}
      <aside className="hidden md:flex flex-col w-64 bg-[#0B1733] text-slate-100">
        <div className="h-20 flex items-center gap-2 px-6 border-b border-white/5">
          <img src="/f9-logo-transparent.png" alt="for9nit" className="h-9 w-9 object-contain" />
          <div>
            <div className="font-bold text-base leading-tight">for9nit</div>
            <div className="text-[10px] uppercase tracking-widest text-cyan-400">Admin Console</div>
          </div>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {NAV.map(item => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button key={item.id} onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm transition-colors ${
                  active ? "bg-cyan-500 text-[#0B1733] font-semibold shadow-lg shadow-cyan-500/20"
                         : "text-slate-300 hover:bg-white/5"}`}>
                <Icon className="h-4 w-4" />{item.label}
                {item.id === "chat" && stats?.unread_messages > 0 && (
                  <span className={`ml-auto text-[10px] rounded-full px-1.5 py-0.5 ${active ? "bg-[#0B1733] text-cyan-400" : "bg-red-500 text-white"}`}>
                    {stats.unread_messages}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
        <div className="p-3 border-t border-white/5 space-y-1">
          <Link to={isSuperAdmin ? "/" : "/dashboard"} className="flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm text-slate-300 hover:bg-white/5">
            <ExternalLink className="h-4 w-4" /> Open app
          </Link>
          <button onClick={signOut} className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm text-slate-300 hover:bg-white/5">
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </aside>

      {/* MAIN */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="h-16 md:h-20 bg-white border-b border-slate-200 flex items-center px-4 sm:px-6 gap-3 sm:gap-4 sticky top-0 z-10">
          <div>
            <h1 className="text-xl font-bold">{pageTitle}</h1>
            <p className="text-xs text-slate-500">Welcome back, {profile?.display_name || "Admin"}</p>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <div className="relative hidden sm:block">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input value={query} onChange={(e) => setQuery(e.target.value)}
                placeholder="Search users…"
                className="h-10 pl-9 pr-3 w-64 rounded-lg border border-slate-200 bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/30" />
            </div>
            <button className="relative h-10 w-10 grid place-items-center rounded-lg hover:bg-slate-100">
              <Bell className="h-5 w-5 text-slate-600" />
              {stats?.unread_messages > 0 && (
                <span className="absolute top-1 right-1 h-4 min-w-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold grid place-items-center">
                  {stats.unread_messages}
                </span>
              )}
            </button>
            <div className="flex items-center gap-2 pl-3 border-l border-slate-200">
              <div className="h-9 w-9 rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 grid place-items-center text-white text-sm font-bold">
                {(profile?.display_name || "A").charAt(0).toUpperCase()}
              </div>
              <div className="hidden sm:block">
                <div className="text-sm font-semibold leading-tight">{profile?.display_name || "Admin"}</div>
                <div className="text-[11px] text-slate-500">{profile?.email}</div>
              </div>
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 p-4 sm:p-6 overflow-auto pb-24 md:pb-6">
          {tab === "overview" && (
            <Overview stats={stats} chartData={chartData} topUsers={topUsers} onJump={setTab} />
          )}
          {tab === "users" && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold">User management</h2>
                  <p className="text-xs text-slate-500">{filteredUsers.length} {filteredUsers.length === 1 ? "user" : "users"} • manage credits, access, and impersonate</p>
                </div>
              </div>
              <UsersGrid variant="user" rows={filteredUsers} loading={loading} deltas={deltas} setDeltas={setDeltas}
                onAdjust={adjust} onEdit={setEditing} onDelete={setConfirmDelete}
                onToggleSuspend={toggleSuspend} onSetRole={setRole} onImpersonate={impersonate} />
            </section>
          )}
          {tab === "admins" && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold">Admin management</h2>
                  <p className="text-xs text-slate-500">{admins.length} {admins.length === 1 ? "admin" : "admins"} • promote / demote from the Users tab</p>
                </div>
              </div>
              <UsersGrid variant="admin" rows={admins} loading={loading} deltas={deltas} setDeltas={setDeltas}
                onAdjust={adjust} onEdit={setEditing} onDelete={setConfirmDelete}
                onToggleSuspend={toggleSuspend} onSetRole={setRole} onImpersonate={impersonate} />
            </section>
          )}
          {tab === "payments" && <Payments users={users} onChanged={load} />}
          {tab === "receipts" && <ReceiptsPanel users={users} />}
          {tab === "flash" && <FlashUsdtPanel users={users} onChanged={load} />}
          {tab === "announcements" && <AnnouncementsPanel users={users} />}
          {tab === "chat" && <LiveChat users={users} currentAdminId={user!.id} onChanged={load} />}
          {tab === "settings" && <SettingsPanel />}
        </main>
      </div>

      {/* Mobile bottom nav */}
      <BottomNav
        variant="light"
        active={tab}
        onChange={setTab}
        items={NAV.map((n) => ({
          id: n.id,
          label: n.label,
          icon: n.icon,
          badge: n.id === "chat" ? stats?.unread_messages : undefined,
        }))}
      />


      {/* Edit dialog */}
      <Dialog open={!!editing} onOpenChange={(o) => { if (!o) { setEditing(null); setNewPassword(""); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit user</DialogTitle></DialogHeader>
          {editing && (
            <div className="space-y-4">
              <div>
                <Label>Display name</Label>
                <Input value={editing.display_name ?? ""} onChange={(e) => setEditing({ ...editing, display_name: e.target.value })} />
              </div>
              <div>
                <Label>Email</Label>
                <Input value={editing.email ?? ""} onChange={(e) => setEditing({ ...editing, email: e.target.value })} />
                <p className="text-xs text-slate-500 mt-1">Updates the profile record only.</p>
              </div>
              <div className="border-t pt-4">
                <Label>Reset password</Label>
                <div className="flex gap-2 mt-1">
                  <Input type="text" placeholder="New password (min 6 chars)" value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)} />
                  <Button variant="outline" onClick={resetPassword}>Update</Button>
                </div>
                <p className="text-xs text-slate-500 mt-1">Sets a new login password immediately.</p>
              </div>
              <div className="grid grid-cols-3 gap-2 border-t pt-4 text-center">
                <Stat label="Credits" value={editing.credits} />
                <Stat label="Spent" value={editing.spent} />
                <Stat label="Receipts" value={editing.receipts} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setEditing(null); setNewPassword(""); }}>Close</Button>
            <Button onClick={saveEdit}>Save profile</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog open={!!confirmDelete} onOpenChange={(o) => !o && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete user?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes {confirmDelete?.email} and all their data. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={deleteUser} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: any }) {
  return (
    <div className="rounded-lg bg-slate-50 p-3">
      <div className="text-[11px] uppercase text-slate-500 tracking-wide">{label}</div>
      <div className="text-lg font-bold">{value}</div>
    </div>
  );
}

function MetricCard({ label, value, icon: Icon, accent, sub }: {
  label: string; value: any; icon: any; accent: string; sub?: string;
}) {
  return (
    <Card className="rounded-xl border-slate-200 hover:shadow-md transition-shadow">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-xs text-slate-500 uppercase tracking-wide">{label}</div>
            <div className="text-3xl font-bold mt-2 text-slate-900">{value}</div>
            {sub && <div className="text-xs text-slate-500 mt-1 flex items-center gap-1">
              <ArrowUpRight className="h-3 w-3 text-emerald-500" />{sub}
            </div>}
          </div>
          <div className={`h-11 w-11 rounded-xl grid place-items-center ${accent}`}>
            <Icon className="h-5 w-5 text-white" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function Overview({ stats, chartData, topUsers, onJump }: {
  stats: any; chartData: any[]; topUsers: UserRow[]; onJump: (t: string) => void;
}) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard label="Total users" value={stats?.total_users ?? "—"} icon={Users}
          accent="bg-gradient-to-br from-cyan-400 to-blue-600"
          sub={stats?.new_users_7d ? `+${stats.new_users_7d} this week` : undefined} />
        <MetricCard label="Receipts generated" value={stats?.receipts_generated ?? "—"} icon={FileText}
          accent="bg-gradient-to-br from-violet-500 to-indigo-600" />
        <MetricCard label="Credits spent" value={stats?.credits_spent ?? "—"} icon={Coins}
          accent="bg-gradient-to-br from-amber-400 to-orange-600" />
        <MetricCard label="Suspended" value={stats?.suspended_users ?? "—"} icon={Ban}
          accent="bg-gradient-to-br from-rose-500 to-red-600" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 rounded-xl border-slate-200">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Activity — last 14 days</CardTitle>
              <p className="text-xs text-slate-500 mt-1">Receipts generated and credits spent per day</p>
            </div>
            <Badge variant="outline" className="gap-1 text-emerald-600 border-emerald-200 bg-emerald-50">
              <TrendingUp className="h-3 w-3" /> Live
            </Badge>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="c1" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#06b6d4" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="#06b6d4" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="c2" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366f1" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }} />
                <Area type="monotone" dataKey="receipts" stroke="#06b6d4" strokeWidth={2} fill="url(#c1)" name="Receipts" />
                <Area type="monotone" dataKey="credits" stroke="#6366f1" strokeWidth={2} fill="url(#c2)" name="Credits" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-slate-200">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Top users</CardTitle>
            <button onClick={() => onJump("users")} className="text-xs text-cyan-600 hover:underline">View all</button>
          </CardHeader>
          <CardContent className="space-y-3">
            {topUsers.length === 0 && <p className="text-sm text-slate-500">No activity yet.</p>}
            {topUsers.map((u, i) => (
              <div key={u.id} className="flex items-center gap-3">
                <div className={`h-7 w-7 rounded-full grid place-items-center text-xs font-bold ${
                  i === 0 ? "bg-cyan-500 text-white" : i < 3 ? "bg-slate-700 text-white" : "bg-slate-200 text-slate-600"
                }`}>{i + 1}</div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{u.display_name || u.email}</div>
                  <div className="text-xs text-slate-500 truncate">{u.email}</div>
                </div>
                <div className="text-sm font-semibold tabular-nums">{u.receipts}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-xl border-slate-200">
        <CardHeader>
          <CardTitle className="text-base">Daily receipts</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }} />
              <Bar dataKey="receipts" fill="#06b6d4" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}

function UsersGrid({
  rows, loading, deltas, setDeltas, onAdjust, onEdit, onDelete, onToggleSuspend, onSetRole, onImpersonate, variant,
}: {
  rows: UserRow[]; loading: boolean; variant: "user" | "admin";
  deltas: Record<string, string>;
  setDeltas: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  onAdjust: (id: string, sign: 1 | -1) => void;
  onEdit: (u: UserRow) => void;
  onDelete: (u: UserRow) => void;
  onToggleSuspend: (u: UserRow) => void;
  onSetRole: (u: UserRow, role: "admin" | "user") => void;
  onImpersonate: (u: UserRow) => void;
}) {
  if (loading) {
    return (
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        ))}
      </div>
    );
  }
  if (rows.length === 0) {
    return (
      <Card className="rounded-2xl border-dashed border-slate-300 bg-white/50">
        <CardContent className="py-16 text-center text-slate-500">
          <Users className="h-10 w-10 mx-auto mb-3 opacity-30" />
          No {variant === "admin" ? "admins" : "users"} found.
        </CardContent>
      </Card>
    );
  }
  return (
    <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
      {rows.map(u => (
        <UserCard key={u.id} u={u} variant={variant}
          delta={deltas[u.id] ?? ""}
          setDelta={(v) => setDeltas(d => ({ ...d, [u.id]: v }))}
          onAdjust={onAdjust} onEdit={onEdit} onDelete={onDelete}
          onToggleSuspend={onToggleSuspend} onSetRole={onSetRole} onImpersonate={onImpersonate} />
      ))}
    </div>
  );
}

function UserCard({
  u, variant, delta, setDelta, onAdjust, onEdit, onDelete, onToggleSuspend, onSetRole, onImpersonate,
}: {
  u: UserRow; variant: "user" | "admin";
  delta: string; setDelta: (v: string) => void;
  onAdjust: (id: string, sign: 1 | -1) => void;
  onEdit: (u: UserRow) => void;
  onDelete: (u: UserRow) => void;
  onToggleSuspend: (u: UserRow) => void;
  onSetRole: (u: UserRow, role: "admin" | "user") => void;
  onImpersonate: (u: UserRow) => void;
}) {
  const isAdmin = u.role !== "user";
  const header = isAdmin
    ? "bg-gradient-to-br from-[#0B1733] via-[#13224a] to-[#1d3268]"
    : "bg-gradient-to-br from-cyan-500 via-sky-500 to-blue-600";
  const avatarBg = isAdmin ? "bg-amber-400 text-[#0B1733]" : "bg-white text-blue-600";
  const initial = (u.display_name || u.email || "?").charAt(0).toUpperCase();
  return (
    <Card className={`rounded-2xl overflow-hidden border-slate-200 shadow-sm hover:shadow-lg transition-all ${u.suspended ? "opacity-75" : ""}`}>
      {/* Banner */}
      <div className={`${header} relative px-5 pt-5 pb-12 text-white`}>
        <div className="flex items-start justify-between gap-2">
          <Badge className={`${isAdmin ? "bg-amber-400 text-[#0B1733] hover:bg-amber-400" : "bg-white/20 text-white hover:bg-white/20"} backdrop-blur border-0 gap-1`}>
            {isAdmin ? <Shield className="h-3 w-3" /> : <Users className="h-3 w-3" />}
            {u.role}
          </Badge>
          {u.suspended
            ? <Badge variant="destructive" className="gap-1"><Ban className="h-3 w-3" />Suspended</Badge>
            : <Badge className="bg-emerald-400/90 text-emerald-950 hover:bg-emerald-400/90 border-0 gap-1"><CheckCircle2 className="h-3 w-3" />Active</Badge>}
        </div>
      </div>

      {/* Avatar */}
      <div className="relative z-10 px-5 -mt-9">
        <div className={`h-16 w-16 rounded-2xl ${avatarBg} ring-4 ring-white grid place-items-center text-2xl font-extrabold shadow-md`}>
          {initial}
        </div>
        <div className="mt-2 min-w-0">
          <div className="font-semibold truncate">{u.display_name || "—"}</div>
          <div className="text-xs text-slate-500 flex items-center gap-1 truncate">
            <Mail className="h-3 w-3 shrink-0" />{u.email}
          </div>
        </div>
      </div>

      <CardContent className="px-5 pt-4 pb-5 space-y-4">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg bg-cyan-50 border border-cyan-100 py-2">
            <div className="text-[10px] uppercase text-cyan-700 tracking-wide font-semibold">Credits</div>
            <div className="text-lg font-bold text-slate-900 tabular-nums">{u.credits}</div>
          </div>
          <div className="rounded-lg bg-amber-50 border border-amber-100 py-2">
            <div className="text-[10px] uppercase text-amber-700 tracking-wide font-semibold">Spent</div>
            <div className="text-lg font-bold text-slate-900 tabular-nums">{u.spent}</div>
          </div>
          <div className="rounded-lg bg-violet-50 border border-violet-100 py-2">
            <div className="text-[10px] uppercase text-violet-700 tracking-wide font-semibold">Receipts</div>
            <div className="text-lg font-bold text-slate-900 tabular-nums">{u.receipts}</div>
          </div>
        </div>

        {/* Joined */}
        <div className="text-[11px] text-slate-500 flex items-center gap-1">
          <Calendar className="h-3 w-3" />
          Joined {new Date(u.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
        </div>

        {/* Adjust credits */}
        <div className="space-y-1.5">
          <Label className="text-[11px] uppercase tracking-wide text-slate-500">Adjust credits</Label>
          <div className="flex items-center gap-1.5">
            <Input type="number" min="1" placeholder="Amount" value={delta}
              onChange={(e) => setDelta(e.target.value)} className="h-9 flex-1" />
            <Button size="sm" variant="outline" onClick={() => onAdjust(u.id, 1)} className="h-9 gap-1 text-emerald-600 border-emerald-200 hover:bg-emerald-50">
              <Plus className="h-4 w-4" />Add
            </Button>
            <Button size="sm" variant="outline" onClick={() => onAdjust(u.id, -1)} className="h-9 gap-1 text-rose-600 border-rose-200 hover:bg-rose-50">
              <Minus className="h-4 w-4" />Sub
            </Button>
          </div>
        </div>

        {/* Primary action: Login as user */}
        <Button onClick={() => onImpersonate(u)}
          className="w-full gap-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white shadow-md shadow-cyan-500/20">
          <LogIn className="h-4 w-4" /> Login as {isAdmin ? "admin" : "user"}
        </Button>

        {/* Secondary actions */}
        <PlatformAccessDialog userId={u.id} name={u.display_name || u.email || 'User'} />
        <div className="grid grid-cols-4 gap-1 pt-1 border-t border-slate-100">
          <Button size="sm" variant="ghost" onClick={() => onEdit(u)} className="h-9 flex-col gap-0.5 text-[10px] hover:bg-slate-100">
            <Pencil className="h-4 w-4" />Edit
          </Button>
          <Button size="sm" variant="ghost" onClick={() => onToggleSuspend(u)} className="h-9 flex-col gap-0.5 text-[10px] hover:bg-slate-100">
            {u.suspended ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <Ban className="h-4 w-4 text-amber-600" />}
            {u.suspended ? "Unblock" : "Suspend"}
          </Button>
          {isAdmin ? (
            <Button size="sm" variant="ghost" onClick={() => onSetRole(u, "user")} className="h-9 flex-col gap-0.5 text-[10px] hover:bg-slate-100">
              <Shield className="h-4 w-4 text-slate-400" />Demote
            </Button>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => onSetRole(u, "admin")} className="h-9 flex-col gap-0.5 text-[10px] hover:bg-slate-100">
              <UserPlus className="h-4 w-4 text-cyan-600" />Promote
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => onDelete(u)} className="h-9 flex-col gap-0.5 text-[10px] hover:bg-rose-50 text-rose-600">
            <Trash2 className="h-4 w-4" />Delete
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function LiveChat({ users, currentAdminId, onChanged }: { users: UserRow[]; currentAdminId: string; onChanged: () => void }) {
  const { toast } = useToast();
  const [threads, setThreads] = useState<{ user_id: string; last: string; unread: number; updated_at: string }[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [body, setBody] = useState("");
  const [uploading, setUploading] = useState(false);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadThreads = async () => {
    const { data } = await supabase.from("support_messages").select("*").order("created_at", { ascending: false });
    const map = new Map<string, { last: string; unread: number; updated_at: string }>();
    (data ?? []).forEach((m: any) => {
      const existing = map.get(m.user_id);
      if (!existing) {
        map.set(m.user_id, { last: m.body, unread: !m.read && !m.is_admin ? 1 : 0, updated_at: m.created_at });
      } else if (!m.read && !m.is_admin) existing.unread++;
    });
    setThreads(Array.from(map, ([user_id, v]) => ({ user_id, ...v })).sort((a, b) => b.updated_at.localeCompare(a.updated_at)));
  };
  const loadMessages = async (uid: string) => {
    const { data } = await supabase.from("support_messages").select("*").eq("user_id", uid).order("created_at", { ascending: true });
    setMessages((data as Msg[]) ?? []);
    await supabase.from("support_messages").update({ read: true }).eq("user_id", uid).eq("is_admin", false).eq("read", false);
    loadThreads();
    onChanged();
  };
  useEffect(() => { loadThreads(); }, []);
  useEffect(() => {
    const ch = supabase.channel("admin-chat")
      .on("postgres_changes", { event: "*", schema: "public", table: "support_messages" }, (payload: any) => {
        loadThreads();
        if (!active) return;
        if (payload.eventType === "INSERT") {
          const m = payload.new as Msg;
          if (m.user_id === active) {
            setMessages(prev => prev.some(p => p.id === m.id) ? prev : [...prev, m]);
            if (!m.is_admin) {
              supabase.from("support_messages").update({ read: true }).eq("id", m.id).then();
            }
          }
        } else if (payload.eventType === "UPDATE") {
          const m = payload.new as Msg;
          if (m.user_id === active) setMessages(prev => prev.map(p => p.id === m.id ? { ...p, ...m } : p));
        }
      }).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [active]);
  useEffect(() => { scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight); }, [messages]);

  const sendRow = async (text: string, attachment_url?: string) => {
    if (!active) return;
    const { error } = await supabase.from("support_messages").insert({
      user_id: active, sender_id: currentAdminId, is_admin: true, body: text, attachment_url: attachment_url ?? null,
    });
    if (error) toast({ title: "Failed", description: error.message, variant: "destructive" });
  };

  const send = async () => {
    if (!active || !body.trim()) return;
    const text = body.trim();
    setBody("");
    await sendRow(text);
  };

  const onPickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !active) return;
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "Image too large", description: "Max 5MB", variant: "destructive" });
      return;
    }
    setUploading(true);
    const path = `${active}/admin-${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.\-_]/g, "_")}`;
    const { error: upErr } = await supabase.storage.from("chat-attachments").upload(path, file);
    if (upErr) {
      toast({ title: "Upload failed", description: upErr.message, variant: "destructive" });
      setUploading(false);
      return;
    }
    const { data: pub } = supabase.storage.from("chat-attachments").getPublicUrl(path);
    await sendRow(body.trim() || "📎 Photo", pub.publicUrl);
    setBody("");
    setUploading(false);
  };

  const userOf = (uid: string) => users.find(u => u.id === uid);
  const myMessages = messages.filter(m => m.is_admin);
  const lastSeenMine = [...myMessages].reverse().find(m => m.read);

  const deleteConversation = async (uid: string) => {
    const { error } = await supabase.from("support_messages").delete().eq("user_id", uid);
    if (error) return toast({ title: "Failed", description: error.message, variant: "destructive" });
    toast({ title: "Conversation deleted" });
    if (active === uid) { setActive(null); setMessages([]); }
    setConfirmDeleteUser(null);
    loadThreads();
    onChanged();
  };

  return (
    <Card className="rounded-xl border-slate-200">
      <CardContent className="p-0 grid grid-cols-1 md:grid-cols-[280px_1fr] h-[640px]">
        <div className="border-r border-slate-200 overflow-y-auto bg-slate-50/50">
          <div className="p-4 border-b border-slate-200 font-semibold text-sm">Conversations</div>
          {threads.length === 0 && <div className="p-4 text-sm text-slate-500">No messages yet.</div>}
          {threads.map(t => {
            const u = userOf(t.user_id);
            return (
              <div key={t.user_id}
                className={`group w-full flex items-center gap-2 p-3 border-b border-slate-100 hover:bg-white ${active === t.user_id ? "bg-white border-l-2 border-l-cyan-500" : ""}`}>
                <button onClick={() => { setActive(t.user_id); loadMessages(t.user_id); }} className="flex-1 min-w-0 text-left">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-medium text-sm truncate">{u?.display_name || u?.email || t.user_id.slice(0, 8)}</div>
                    {t.unread > 0 && <Badge className="h-5 bg-red-500">{t.unread}</Badge>}
                  </div>
                  <div className="text-xs text-slate-500 truncate mt-0.5">{t.last}</div>
                </button>
                <button onClick={(e) => { e.stopPropagation(); setConfirmDeleteUser(t.user_id); }}
                  aria-label="Delete conversation"
                  className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded hover:bg-red-50 text-red-500">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
        <div className="flex flex-col">
          {!active ? (
            <div className="flex-1 flex items-center justify-center text-slate-400">
              <div className="text-center">
                <MessageSquare className="h-12 w-12 mx-auto mb-2 opacity-30" />
                Select a conversation
              </div>
            </div>
          ) : (
            <>
              <div className="border-b border-slate-200 px-4 py-2.5 flex items-center justify-between bg-white">
                <div className="font-semibold text-sm truncate">
                  {userOf(active)?.display_name || userOf(active)?.email || active.slice(0, 8)}
                </div>
                <Button variant="ghost" size="sm" className="text-red-500 hover:text-red-600 hover:bg-red-50 gap-1"
                  onClick={() => setConfirmDeleteUser(active)}>
                  <Trash2 className="h-4 w-4" /> Delete
                </Button>
              </div>
              <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-2 bg-slate-50/30">
                {messages.map(m => {
                  const isMine = m.is_admin;
                  return (
                    <div key={m.id} className={`flex ${m.is_admin ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm ${m.is_admin ? "bg-cyan-500 text-white rounded-br-sm" : "bg-white border border-slate-200 rounded-bl-sm"}`}>
                        {m.attachment_url && (
                          <a href={m.attachment_url} target="_blank" rel="noreferrer">
                            <img src={m.attachment_url} alt="attachment" className="rounded-lg mb-1 max-h-56 object-cover" />
                          </a>
                        )}
                        {m.body && <div className="whitespace-pre-wrap break-words">{m.body}</div>}
                        <div className={`flex items-center gap-1 text-[10px] mt-1 ${m.is_admin ? "opacity-80 justify-end" : "text-slate-400"}`}>
                          <span>{new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                          {isMine && lastSeenMine && m.id === lastSeenMine.id && (
                            <span className="flex items-center gap-0.5 ml-1"><CheckCheck className="h-3 w-3" /> Seen</span>
                          )}
                          {isMine && (!lastSeenMine || m.created_at > lastSeenMine.created_at) && (
                            <Check className="h-3 w-3 ml-1" />
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="border-t border-slate-200 p-3 flex gap-2 bg-white">
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPickFile} />
                <Button type="button" variant="outline" size="icon" disabled={uploading} onClick={() => fileRef.current?.click()} aria-label="Attach photo">
                  <Paperclip className="h-4 w-4" />
                </Button>
                <Input value={body} onChange={(e) => setBody(e.target.value)} placeholder={uploading ? "Uploading…" : "Type a reply…"}
                  className="text-slate-900 placeholder:text-slate-400"
                  onKeyDown={(e) => e.key === "Enter" && send()} />
                <Button onClick={send} className="gap-1 bg-cyan-500 hover:bg-cyan-600"><Send className="h-4 w-4" />Send</Button>
              </div>
            </>
          )}
        </div>
      </CardContent>
      <AlertDialog open={!!confirmDeleteUser} onOpenChange={(o) => !o && setConfirmDeleteUser(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this conversation?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes all messages with this user. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-red-500 hover:bg-red-600"
              onClick={() => confirmDeleteUser && deleteConversation(confirmDeleteUser)}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

function SettingsPanel() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const { data } = await supabase.from("app_settings").select("*");
    const obj: Record<string, any> = {};
    (data ?? []).forEach((r: any) => { obj[r.key] = r.value; });
    setSettings(obj); setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async (key: string, value: any) => {
    const { error } = await supabase.from("app_settings").upsert({ key, value, updated_at: new Date().toISOString() });
    if (error) return toast({ title: "Failed", description: error.message, variant: "destructive" });
    toast({ title: "Saved" }); load();
  };

  const regBonusEnabled = !!settings.registration_bonus_enabled?.enabled;
  const trialEnabled = !!settings.trial_credits_enabled?.enabled;

  if (loading) return <div>Loading…</div>;

  return (
    <Card className="rounded-xl border-slate-200 max-w-2xl">
      <CardHeader className="border-b border-slate-100"><CardTitle>App settings</CardTitle></CardHeader>
      <CardContent className="space-y-6 pt-6">
        {/* Registration bonus */}
        <div className="border rounded-lg p-4 space-y-4 bg-slate-50">
          <div className="flex items-center justify-between gap-3">
            <div>
              <Label>Registration bonus</Label>
              <p className="text-xs text-slate-500">Credits granted to new users on signup.</p>
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="reg-bonus-enabled" className="text-sm">Enabled</Label>
              <Switch id="reg-bonus-enabled" checked={regBonusEnabled}
                onCheckedChange={(v) => save("registration_bonus_enabled", { enabled: v })} />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label className="text-xs">Amount (credits)</Label>
              <Input type="number" min={0}
                defaultValue={settings.signup_bonus_credits ?? 16}
                className="mt-1"
                onBlur={(e) => save("signup_bonus_credits", Math.max(0, parseInt(e.target.value, 10) || 0))} />
            </div>
          </div>
        </div>

        {/* Trial credits (first user) */}
        <div className="border rounded-lg p-4 space-y-4 bg-slate-50">
          <div className="flex items-center justify-between gap-3">
            <div>
              <Label>Trial credits (first user)</Label>
              <p className="text-xs text-slate-500">Credits for the very first account that signs up.</p>
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="trial-enabled" className="text-sm">Enabled</Label>
              <Switch id="trial-enabled" checked={trialEnabled}
                onCheckedChange={(v) => save("trial_credits_enabled", { enabled: v })} />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label className="text-xs">Amount (credits)</Label>
              <Input type="number" min={0}
                defaultValue={settings.trial_credits_amount ?? 100}
                className="mt-1"
                onBlur={(e) => save("trial_credits_amount", Math.max(0, parseInt(e.target.value, 10) || 0))} />
            </div>
          </div>
        </div>

        <div>
          <Label>Receipt cost (credits)</Label>
          <Input type="number" defaultValue={settings.receipt_cost_credits} className="mt-1"
            onBlur={(e) => save("receipt_cost_credits", parseInt(e.target.value, 10))} />
          <p className="text-xs text-slate-500 mt-1">Credits charged per receipt generated.</p>
        </div>
        <div>
          <Label>Mock send cost (credits)</Label>
          <Input
            type="number"
            min={0}
            defaultValue={settings.mock_send_cost_credits ?? 0}
            className="mt-1"
            onBlur={(e) => save("mock_send_cost_credits", Math.max(0, parseInt(e.target.value, 10) || 0))}
          />
          <p className="text-xs text-slate-500 mt-1">Credits charged per mock SMS / email sent. Set to 0 to keep it free.</p>
        </div>
        <div className="flex items-center justify-between border rounded-lg p-4 bg-slate-50">
          <div>
            <Label>Maintenance mode</Label>
            <p className="text-xs text-slate-500">Temporarily block non-admin actions.</p>
          </div>
          <Switch checked={!!settings.maintenance_mode}
            onCheckedChange={(v) => save("maintenance_mode", v)} />
        </div>

        <WalletAddresses
          wallets={settings.wallets ?? {}}
          disabled={settings.wallets_disabled ?? {}}
          onSaveAddress={(id, addr) =>
            save("wallets", { ...(settings.wallets ?? {}), [id]: addr })
          }
          onToggle={(id, on) =>
            save("wallets_disabled", { ...(settings.wallets_disabled ?? {}), [id]: !on })
          }
        />
      </CardContent>
    </Card>
  );
}

const WALLET_DEFS = [
  { id: "btc",  label: "Bitcoin (BTC)" },
  { id: "usdt", label: "USDT (TRC20)" },
  { id: "eth",  label: "Ethereum (ERC20)" },
  { id: "ltc",  label: "Litecoin (LTC)" },
];

function WalletAddresses({
  wallets,
  disabled,
  onSaveAddress,
  onToggle,
}: {
  wallets: Record<string, string>;
  disabled: Record<string, boolean>;
  onSaveAddress: (id: string, addr: string) => void;
  onToggle: (id: string, on: boolean) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  const startEdit = (id: string) => {
    setDraft(wallets[id] ?? "");
    setOpenId(id);
  };

  return (
    <div className="border rounded-lg p-4 space-y-3">
      <div>
        <Label className="text-base">Payment wallet addresses</Label>
        <p className="text-xs text-slate-500">
          Users will see and copy these on the Add credits page. Disabled wallets are hidden from users.
        </p>
      </div>
      {WALLET_DEFS.map((w) => {
        const isOpen = openId === w.id;
        const enabled = !disabled[w.id];
        const addr = wallets[w.id];
        return (
          <div key={w.id} className="border rounded-lg p-3 bg-slate-50 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <Label className="text-xs">{w.label}</Label>
                <div className="font-mono text-xs text-slate-600 truncate">
                  {addr ? addr : <span className="italic text-slate-400">No address set</span>}
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-500">{enabled ? "Enabled" : "Disabled"}</span>
                  <Switch checked={enabled} onCheckedChange={(v) => onToggle(w.id, v)} />
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => (isOpen ? setOpenId(null) : startEdit(w.id))}
                >
                  {isOpen ? <X className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
                </Button>
              </div>
            </div>
            {isOpen && (
              <div className="space-y-2 pt-1">
                <Input
                  value={draft}
                  placeholder={`Enter ${w.label} address`}
                  className="font-mono text-xs"
                  onChange={(e) => setDraft(e.target.value)}
                />
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    className="bg-cyan-500 hover:bg-cyan-600"
                    onClick={() => { onSaveAddress(w.id, draft.trim()); setOpenId(null); }}
                  >
                    Save
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setOpenId(null)}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}



interface Deposit {
  id: string;
  user_id: string;
  amount: number;
  credits: number;
  method: string | null;
  note: string | null;
  receipt_url: string | null;
  status: "pending" | "approved" | "rejected";
  review_note: string | null;
  reviewed_at: string | null;
  created_at: string;
}

function Payments({ users, onChanged }: { users: UserRow[]; onChanged: () => void }) {
  const { toast } = useToast();
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "pending" | "completed">("all");
  const [active, setActive] = useState<Deposit | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [confirmDel, setConfirmDel] = useState<Deposit | null>(null);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("deposits").select("*").order("created_at", { ascending: false });
    setDeposits((data as Deposit[]) ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);
  useEffect(() => {
    const ch = supabase.channel("admin-deposits")
      .on("postgres_changes", { event: "*", schema: "public", table: "deposits" }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  const userOf = (uid: string) => users.find(u => u.id === uid);

  const review = async (approve: boolean) => {
    if (!active) return;
    const { error } = await supabase.rpc("admin_review_deposit", {
      _deposit_id: active.id, _approve: approve, _note: reviewNote || null,
    });
    if (error) return toast({ title: "Failed", description: error.message, variant: "destructive" });
    toast({ title: approve ? "Deposit approved" : "Deposit rejected" });
    setActive(null); setReviewNote(""); load(); onChanged();
  };
  const remove = async () => {
    if (!confirmDel) return;
    const { error } = await supabase.from("deposits").delete().eq("id", confirmDel.id);
    if (error) return toast({ title: "Failed", description: error.message, variant: "destructive" });
    toast({ title: "Transaction deleted" });
    setConfirmDel(null); load();
  };

  const filtered = deposits.filter(d => {
    if (filter === "all") return true;
    if (filter === "pending") return d.status === "pending";
    return d.status === "approved" || d.status === "rejected";
  });

  const counts = {
    all: deposits.length,
    pending: deposits.filter(d => d.status === "pending").length,
    completed: deposits.filter(d => d.status !== "pending").length,
  };

  const totalApproved = deposits.filter(d => d.status === "approved").reduce((s, d) => s + Number(d.amount), 0);
  const pendingAmt = deposits.filter(d => d.status === "pending").reduce((s, d) => s + Number(d.amount), 0);

  return (
    <section className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard label="Pending review" value={counts.pending} icon={Clock} accent="bg-gradient-to-br from-amber-400 to-orange-600" />
        <MetricCard label="Pending value" value={`$${pendingAmt.toFixed(2)}`} icon={DollarSign} accent="bg-gradient-to-br from-rose-500 to-pink-600" />
        <MetricCard label="Approved total" value={`$${totalApproved.toFixed(2)}`} icon={CheckCircle2} accent="bg-gradient-to-br from-emerald-500 to-teal-600" />
        <MetricCard label="All deposits" value={counts.all} icon={CreditCard} accent="bg-gradient-to-br from-cyan-400 to-blue-600" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(["all", "pending", "completed"] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-colors ${
              filter === f ? "bg-[#0B1733] text-white shadow" : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"}`}>
            {f} <span className="ml-1 opacity-70">({counts[f]})</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-32 rounded-xl bg-white border animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="rounded-2xl border-dashed border-slate-300 bg-white/50">
          <CardContent className="py-16 text-center text-slate-500">
            <CreditCard className="h-10 w-10 mx-auto mb-3 opacity-30" />
            No {filter !== "all" ? filter : ""} deposits.
          </CardContent>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(d => {
            const u = userOf(d.user_id);
            const initial = (u?.display_name || u?.email || "?").charAt(0).toUpperCase();
            const statusStyle =
              d.status === "approved" ? "bg-emerald-100 text-emerald-700 border-emerald-200" :
              d.status === "rejected" ? "bg-rose-100 text-rose-700 border-rose-200" :
              "bg-amber-100 text-amber-700 border-amber-200";
            return (
              <button key={d.id} onClick={() => { setActive(d); setReviewNote(""); }}
                className="text-left rounded-2xl bg-white border border-slate-200 hover:border-cyan-400 hover:shadow-lg transition-all overflow-hidden group">
                <div className="p-5">
                  <div className="flex items-start gap-3">
                    <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 text-white grid place-items-center font-bold shadow">
                      {initial}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold truncate group-hover:text-cyan-600">{u?.display_name || u?.email || "Unknown user"}</div>
                      <div className="text-xs text-slate-500 truncate">{u?.email}</div>
                    </div>
                    <span className={`text-[10px] uppercase tracking-wide font-semibold px-2 py-1 rounded-full border ${statusStyle}`}>
                      {d.status}
                    </span>
                  </div>
                  <div className="mt-4 flex items-end justify-between">
                    <div>
                      <div className="text-[10px] uppercase tracking-wide text-slate-500">Amount</div>
                      <div className="text-2xl font-bold tabular-nums">${Number(d.amount).toFixed(2)}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] uppercase tracking-wide text-slate-500">Credits</div>
                      <div className="text-sm font-semibold text-cyan-600">+{d.credits}</div>
                    </div>
                  </div>
                  <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                    <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{new Date(d.created_at).toLocaleDateString()}</span>
                    {d.method && <span className="px-2 py-0.5 rounded-full bg-slate-100">{d.method}</span>}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Deposit detail dialog */}
      <Dialog open={!!active} onOpenChange={(o) => !o && setActive(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-cyan-500" />
              {userOf(active?.user_id || "")?.display_name || userOf(active?.user_id || "")?.email || "Deposit"}
            </DialogTitle>
          </DialogHeader>
          {active && (
            <div className="space-y-4">
              <div className="rounded-xl bg-gradient-to-br from-[#0B1733] to-[#1d3268] p-5 text-white">
                <div className="text-[11px] uppercase tracking-widest text-cyan-300/80">Deposit amount</div>
                <div className="text-4xl font-extrabold tabular-nums mt-1">${Number(active.amount).toFixed(2)}</div>
                <div className="mt-3 flex items-center gap-3 text-xs">
                  <span className="px-2 py-0.5 rounded-full bg-white/10">+{active.credits} credits</span>
                  {active.method && <span className="px-2 py-0.5 rounded-full bg-white/10">{active.method}</span>}
                  <span className="ml-auto opacity-80">{new Date(active.created_at).toLocaleString()}</span>
                </div>
              </div>

              {active.note && (
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <div className="text-[10px] uppercase text-slate-500 tracking-wide font-semibold">User note</div>
                  <div className="text-sm mt-1">{active.note}</div>
                </div>
              )}

              <div>
                <div className="text-[10px] uppercase text-slate-500 tracking-wide font-semibold mb-2">Transaction receipt</div>
                {active.receipt_url ? (
                  <a href={active.receipt_url} target="_blank" rel="noreferrer"
                    className="block rounded-lg overflow-hidden border border-slate-200 bg-slate-50 hover:border-cyan-400">
                    <img src={active.receipt_url} alt="Receipt" className="w-full max-h-72 object-contain" />
                  </a>
                ) : (
                  <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-400">
                    No receipt attached
                  </div>
                )}
              </div>

              {active.status === "pending" ? (
                <div>
                  <Label className="text-[11px] uppercase tracking-wide text-slate-500">Review note (optional)</Label>
                  <Input className="mt-1" value={reviewNote} onChange={(e) => setReviewNote(e.target.value)}
                    placeholder="Reason or message to keep on file" />
                </div>
              ) : (
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-sm">
                  <span className={`font-semibold ${active.status === "approved" ? "text-emerald-600" : "text-rose-600"}`}>
                    {active.status === "approved" ? "Approved" : "Rejected"}
                  </span>
                  {active.reviewed_at && <span className="text-slate-500"> · {new Date(active.reviewed_at).toLocaleString()}</span>}
                  {active.review_note && <div className="text-slate-600 mt-1">{active.review_note}</div>}
                </div>
              )}
            </div>
          )}
          <DialogFooter className="flex-row gap-2">
            <Button variant="outline" onClick={() => active && setConfirmDel(active)}
              className="gap-1 text-rose-600 border-rose-200 hover:bg-rose-50 mr-auto">
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
            {active?.status === "pending" ? (
              <>
                <Button variant="outline" onClick={() => review(false)} className="gap-1 text-rose-600 border-rose-200 hover:bg-rose-50">
                  <X className="h-4 w-4" /> Reject
                </Button>
                <Button onClick={() => review(true)} className="gap-1 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700">
                  <CheckCircle2 className="h-4 w-4" /> Confirm
                </Button>
              </>
            ) : (
              <Button variant="outline" onClick={() => setActive(null)}>Close</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!confirmDel} onOpenChange={(o) => !o && setConfirmDel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete transaction?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the deposit record. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { remove(); setActive(null); }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

// ===================== Generated receipts admin panel =====================
interface ReceiptRow {
  id: string;
  user_id: string;
  image_url: string;
  platform: string | null;
  method: string | null;
  amount: string | null;
  created_at: string;
  signedUrl?: string;
}

function ReceiptsPanel({ users }: { users: UserRow[] }) {
  const { toast } = useToast();
  const [rows, setRows] = useState<ReceiptRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [view, setView] = useState<ReceiptRow | null>(null);
  const [confirmDel, setConfirmDel] = useState<ReceiptRow | null>(null);
  const [selectedUid, setSelectedUid] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("receipt_history")
      .select("id, user_id, image_url, platform, method, amount, created_at")
      .order("created_at", { ascending: false })
      .limit(500);
    const records = (data as ReceiptRow[]) ?? [];
    const withUrls = await Promise.all(
      records.map(async (r) => {
        const { data: signed } = await supabase.storage
          .from("receipt-snapshots")
          .createSignedUrl(r.image_url, 60 * 60);
        return { ...r, signedUrl: signed?.signedUrl };
      })
    );
    setRows(withUrls);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);
  useEffect(() => {
    const ch = supabase.channel("admin-receipts")
      .on("postgres_changes", { event: "*", schema: "public", table: "receipt_history" }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  const userOf = (uid: string) => users.find(u => u.id === uid);

  const remove = async () => {
    if (!confirmDel) return;
    // Remove stored image first (best-effort), then the history row.
    await supabase.storage.from("receipt-snapshots").remove([confirmDel.image_url]);
    const { error } = await supabase.from("receipt_history").delete().eq("id", confirmDel.id);
    if (error) return toast({ title: "Failed", description: error.message, variant: "destructive" });
    setRows(prev => prev.filter(r => r.id !== confirmDel.id));
    toast({ title: "Receipt deleted", description: "Removed from the user's history instantly." });
    setConfirmDel(null);
  };

  const q = query.toLowerCase();
  const groups = Array.from(rows.reduce((m, r) => {
    const g = m.get(r.user_id) ?? []; g.push(r); m.set(r.user_id, g); return m;
  }, new Map<string, ReceiptRow[]>())).map(([uid, list]) => ({ uid, list, user: userOf(uid) }))
    .filter(g => !q || (g.user?.email || "").toLowerCase().includes(q) || (g.user?.display_name || "").toLowerCase().includes(q));
  const selectedUser = selectedUid ? userOf(selectedUid) : undefined;
  const filtered = rows.filter(r => r.user_id === selectedUid && (!q || (r.platform || "").toLowerCase().includes(q) || (r.method || "").toLowerCase().includes(q)));

  return (
    <section className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          {selectedUid && (
            <Button size="sm" variant="outline" onClick={() => { setSelectedUid(null); setQuery(""); }}>← Users</Button>
          )}
          <div>
            <h2 className="text-lg font-semibold">{selectedUid ? (selectedUser?.display_name || selectedUser?.email || "Unknown user") : "Generated receipts"}</h2>
            <p className="text-xs text-slate-500">{selectedUid ? `${rows.filter(r => r.user_id === selectedUid).length} receipts${selectedUser?.email ? ` • ${selectedUser.email}` : ""}` : `${groups.length} users • ${rows.length} saved receipts`}</p>
          </div>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <Input value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder={selectedUid ? "Search by platform…" : "Search users…"} className="pl-9" />
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-28 rounded-xl bg-white border animate-pulse" />)}
        </div>
      ) : !selectedUid ? (
        groups.length === 0 ? (
          <div className="text-sm text-slate-500 py-10 text-center">No users found.</div>
        ) : (
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {groups.map(g => (
              <Button key={g.uid} variant="outline" onClick={() => { setSelectedUid(g.uid); setQuery(""); }} className="h-auto w-full justify-start whitespace-normal p-4 text-left">
                  <div className="w-full flex items-center gap-3">
                    <div className="h-11 w-11 shrink-0 rounded-full bg-primary text-primary-foreground grid place-items-center font-semibold uppercase">
                      {(g.user?.display_name || g.user?.email || "?").charAt(0)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold truncate">{g.user?.display_name || "Unknown user"}</div>
                      <div className="text-xs text-muted-foreground break-all">{g.user?.email || g.uid}</div>
                      <div className="text-xs text-muted-foreground">Last: {new Date(g.list[0].created_at).toLocaleString()}</div>
                    </div>
                    <Badge variant="secondary">{g.list.length}</Badge>
                  </div>
              </Button>
            ))}
          </div>
        )
      ) : filtered.length === 0 ? (
        <div className="text-sm text-slate-500 py-10 text-center">No receipts found.</div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((r) => {
            const u = userOf(r.user_id);
            return (
              <Card key={r.id} className="overflow-hidden">
                <CardContent className="p-4 flex gap-3">
                  <div className="h-16 w-16 shrink-0 rounded-lg bg-slate-100 grid place-items-center overflow-hidden">
                    {r.signedUrl ? <img src={r.signedUrl} alt="receipt" className="h-full w-full object-cover" /> : <Receipt className="h-5 w-5 text-slate-400" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold capitalize truncate">{(r.platform || "Receipt").replace(".", " ")}{r.method ? ` · ${r.method}` : ""}</div>
                    <div className="text-xs text-slate-500 truncate">{u?.display_name || u?.email || "Unknown user"}</div>
                    <div className="text-xs text-slate-400">{new Date(r.created_at).toLocaleString()}{r.amount ? ` · ${r.amount}` : ""}</div>
                    <div className="mt-2 flex items-center gap-2">
                      <Button size="sm" variant="outline" className="h-7 gap-1" onClick={() => setView(r)}>
                        <ExternalLink className="h-3.5 w-3.5" /> View
                      </Button>
                      <Button size="sm" variant="outline" className="h-7 gap-1 text-rose-600 border-rose-200 hover:bg-rose-50" onClick={() => setConfirmDel(r)}>
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={!!view} onOpenChange={(o) => !o && setView(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="capitalize">{(view?.platform || "Receipt").replace(".", " ")}{view?.method ? ` · ${view.method}` : ""}</DialogTitle>
          </DialogHeader>
          {view?.signedUrl ? (
            <img src={view.signedUrl} alt="Generated receipt" className="w-full rounded-lg border" />
          ) : (
            <div className="text-sm text-slate-500 py-8 text-center">Preview unavailable.</div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!confirmDel} onOpenChange={(o) => !o && setConfirmDel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this receipt?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the receipt and its image. It will disappear from the user's history immediately.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={remove} className="bg-rose-600 hover:bg-rose-700">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}


// ===================== Announcements admin panel =====================
interface AnnouncementRow {
  id: string;
  user_id: string;
  title: string;
  body: string | null;
  type: string;
  read: boolean;
  created_at: string;
}

function AnnouncementsPanel({ users }: { users: UserRow[] }) {
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [target, setTarget] = useState<string>("all");
  const [sending, setSending] = useState(false);
  const [rows, setRows] = useState<AnnouncementRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [confirmDel, setConfirmDel] = useState<AnnouncementRow | null>(null);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("notifications" as any)
      .select("id, user_id, title, body, type, read, created_at")
      .eq("type", "announcement")
      .order("created_at", { ascending: false })
      .limit(500);
    setRows((((data as any) ?? []) as AnnouncementRow[]));
    setLoading(false);
  };
  useEffect(() => { load(); }, []);
  useEffect(() => {
    const ch = supabase.channel("admin-announcements")
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications" }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  const userOf = (uid: string) => users.find((u) => u.id === uid);

  const send = async () => {
    if (!title.trim()) return toast({ title: "Title required", variant: "destructive" });
    setSending(true);
    const recipients = target === "all" ? users.map((u) => u.id) : [target];
    const payload = recipients.map((uid) => ({
      user_id: uid,
      title: title.trim(),
      body: body.trim() || null,
      type: "announcement",
    }));
    const { error } = await supabase.from("notifications" as any).insert(payload);
    setSending(false);
    if (error) return toast({ title: "Failed to send", description: error.message, variant: "destructive" });
    toast({ title: "Announcement sent", description: `Delivered to ${recipients.length} user${recipients.length === 1 ? "" : "s"}.` });
    setTitle(""); setBody("");
    load();
  };

  const remove = async () => {
    if (!confirmDel) return;
    const { error } = await supabase.from("notifications" as any).delete().eq("id", confirmDel.id);
    if (error) return toast({ title: "Failed", description: error.message, variant: "destructive" });
    setRows((prev) => prev.filter((r) => r.id !== confirmDel.id));
    toast({ title: "Announcement deleted", description: "Removed from the user's notifications instantly." });
    setConfirmDel(null);
  };

  const filtered = rows.filter((r) => {
    if (!query) return true;
    const q = query.toLowerCase();
    const u = userOf(r.user_id);
    return (u?.email || "").toLowerCase().includes(q)
      || (u?.display_name || "").toLowerCase().includes(q)
      || r.title.toLowerCase().includes(q);
  });

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Announcements</h2>
        <p className="text-xs text-slate-500">Send a notification to a single user or everyone.</p>
      </div>

      <Card>
        <CardContent className="p-5 space-y-4 max-w-2xl">
          <div>
            <Label>Recipient</Label>
            <select
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="mt-1.5 w-full h-10 rounded-md border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="all">All users ({users.length})</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>{u.display_name || u.email || u.id}</option>
              ))}
            </select>
          </div>
          <div>
            <Label>Title</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Scheduled maintenance" className="mt-1.5" />
          </div>
          <div>
            <Label>Message</Label>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write your announcement…"
              rows={4}
              className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm resize-y"
            />
          </div>
          <Button onClick={send} disabled={sending} className="gap-2">
            <Send className="h-4 w-4" /> {sending ? "Sending…" : "Send announcement"}
          </Button>
        </CardContent>
      </Card>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Sent announcements</h3>
          <div className="relative max-w-xs w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by user or title…" className="pl-9" />
          </div>
        </div>

        {loading ? (
          <div className="text-sm text-slate-500 py-6">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="text-sm text-slate-500 py-10 text-center">No announcements sent yet.</div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {filtered.map((r) => {
              const u = userOf(r.user_id);
              return (
                <Card key={r.id}>
                  <CardContent className="p-4 flex gap-3">
                    <div className="h-10 w-10 shrink-0 rounded-lg bg-amber-100 text-amber-600 grid place-items-center">
                      <Bell className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold truncate">{r.title}</div>
                      {r.body && <div className="text-xs text-slate-500 line-clamp-2">{r.body}</div>}
                      <div className="text-xs text-slate-400 mt-1 truncate">
                        {u?.display_name || u?.email || "Unknown"} · {new Date(r.created_at).toLocaleString()} · {r.read ? "Read" : "Unread"}
                      </div>
                    </div>
                    <Button size="sm" variant="outline" className="h-7 gap-1 text-rose-600 border-rose-200 hover:bg-rose-50 shrink-0" onClick={() => setConfirmDel(r)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <AlertDialog open={!!confirmDel} onOpenChange={(o) => !o && setConfirmDel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this announcement?</AlertDialogTitle>
            <AlertDialogDescription>
              It will be removed from the user's notifications immediately.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={remove} className="bg-rose-600 hover:bg-rose-700">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
interface FlashLevel {
  id: string;
  name: string;
  cost_usd: number;
  credits: number;
  description?: string;
}

interface FlashPayCurrency {
  id: string;
  label: string;   // e.g. "Bitcoin (BTC)"
  symbol: string;  // e.g. "BTC"
  address: string; // wallet address users pay to
  rate: number;    // USD value of 1 unit (used to compute amount). 0/empty => show USD
}

function FlashUsdtPanel({ users, onChanged }: { users: UserRow[]; onChanged: () => void }) {
  const { toast } = useToast();
  const [wallet, setWallet] = useState<{ address: string; network: string; memo?: string }>({
    address: "", network: "TRC20", memo: "",
  });
  const [levels, setLevels] = useState<FlashLevel[]>([]);
  const [enabled, setEnabled] = useState(false);
  const [payCurrencies, setPayCurrencies] = useState<FlashPayCurrency[]>([]);
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<Deposit | null>(null);
  const [reviewNote, setReviewNote] = useState("");

  const load = async () => {
    setLoading(true);
    const [{ data: settings }, { data: deps }] = await Promise.all([
      supabase.from("app_settings").select("*").in("key", ["flash_usdt_wallet", "flash_usdt_levels", "flash_usdt_enabled", "flash_payment_wallets"]),
      supabase.from("deposits").select("*").eq("method", "flash_usdt").order("created_at", { ascending: false }),
    ]);
    const map: Record<string, any> = {};
    (settings ?? []).forEach((r: any) => { map[r.key] = r.value; });
    if (map.flash_usdt_wallet) setWallet({ ...wallet, ...map.flash_usdt_wallet });
    setLevels(Array.isArray(map.flash_usdt_levels) ? map.flash_usdt_levels : []);
    setEnabled(map.flash_usdt_enabled?.enabled === true);
    setPayCurrencies(Array.isArray(map.flash_payment_wallets) ? map.flash_payment_wallets : []);
    setDeposits((deps as Deposit[]) ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);
  useEffect(() => {
    const ch = supabase.channel("admin-flash-deposits")
      .on("postgres_changes", { event: "*", schema: "public", table: "deposits" }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  const saveSetting = async (key: string, value: any) => {
    const { error } = await supabase.from("app_settings").upsert({ key, value, updated_at: new Date().toISOString() });
    if (error) return toast({ title: "Failed", description: error.message, variant: "destructive" });
    toast({ title: "Saved" });
  };

  const saveWallet = () => saveSetting("flash_usdt_wallet", wallet);
  const saveLevels = (next: FlashLevel[]) => { setLevels(next); saveSetting("flash_usdt_levels", next); };
  const toggleEnabled = (val: boolean) => { setEnabled(val); saveSetting("flash_usdt_enabled", { enabled: val }); };

  const savePayCurrencies = (next: FlashPayCurrency[]) => { setPayCurrencies(next); saveSetting("flash_payment_wallets", next); };
  const addPayCurrency = () => savePayCurrencies([
    ...payCurrencies,
    { id: crypto.randomUUID(), label: "Bitcoin (BTC)", symbol: "BTC", address: "", rate: 0 },
  ]);
  const updatePayCurrency = (id: string, patch: Partial<FlashPayCurrency>) =>
    savePayCurrencies(payCurrencies.map(c => c.id === id ? { ...c, ...patch } : c));
  const removePayCurrency = (id: string) => savePayCurrencies(payCurrencies.filter(c => c.id !== id));
  const seedPayCurrencies = () => savePayCurrencies([
    { id: crypto.randomUUID(), label: "Bitcoin (BTC)", symbol: "BTC", address: "", rate: 68000 },
    { id: crypto.randomUUID(), label: "Ethereum (ETH)", symbol: "ETH", address: "", rate: 3500 },
    { id: crypto.randomUUID(), label: "USDT (TRC20)", symbol: "USDT", address: "", rate: 1 },
  ]);

  const DEFAULT_TIERS: FlashLevel[] = [
    { id: crypto.randomUUID(), name: "Starter Flash", cost_usd: 25, credits: 100, description: "Try Flash USDT — 100 credits for testing." },
    { id: crypto.randomUUID(), name: "Pro Flash", cost_usd: 75, credits: 350, description: "Best value for active testers. 16% bonus credits." },
    { id: crypto.randomUUID(), name: "Elite Flash", cost_usd: 200, credits: 1000, description: "High-volume tier with 25% bonus credits." },
    { id: crypto.randomUUID(), name: "Whale Flash", cost_usd: 500, credits: 2750, description: "Maximum tier — 37.5% bonus credits for power users." },
  ];
  const seedDefaults = () => saveLevels(DEFAULT_TIERS);

  const addLevel = () => {
    saveLevels([
      ...levels,
      { id: crypto.randomUUID(), name: "New tier", cost_usd: 10, credits: 50, description: "" },
    ]);
  };
  const updateLevel = (id: string, patch: Partial<FlashLevel>) => {
    saveLevels(levels.map(l => l.id === id ? { ...l, ...patch } : l));
  };
  const removeLevel = (id: string) => saveLevels(levels.filter(l => l.id !== id));

  const review = async (approve: boolean) => {
    if (!active) return;
    const { error } = await supabase.rpc("admin_review_deposit", {
      _deposit_id: active.id, _approve: approve, _note: reviewNote || null,
    });
    if (error) return toast({ title: "Failed", description: error.message, variant: "destructive" });
    toast({ title: approve ? "Deposit approved" : "Deposit rejected" });
    setActive(null); setReviewNote(""); load(); onChanged();
  };

  const pending = deposits.filter(d => d.status === "pending");
  const userOf = (uid: string) => users.find(u => u.id === uid);

  if (loading) return <div className="text-slate-500">Loading…</div>;

  return (
    <section className="space-y-6 max-w-5xl">
      {/* Enable toggle */}
      <Card className="rounded-xl border-slate-200">
        <CardContent className="pt-6 flex items-center justify-between gap-4 flex-wrap">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-emerald-500" />
              <h3 className="font-semibold">Flash USDT availability</h3>
              <Badge variant={enabled ? "default" : "secondary"} className={enabled ? "bg-emerald-500" : ""}>
                {enabled ? "Enabled" : "Disabled"}
              </Badge>
            </div>
            <p className="text-sm text-slate-500 mt-1">
              When disabled, users won't see the Flash USDT entry on their dashboard.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Label htmlFor="flash-enabled" className="text-sm">Show to users</Label>
            <Switch id="flash-enabled" checked={enabled} onCheckedChange={toggleEnabled} />
          </div>
        </CardContent>
      </Card>

      {/* Wallet */}
      <Card className="rounded-xl border-slate-200">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="flex items-center gap-2"><Zap className="h-4 w-4 text-emerald-500" /> Deposit wallet</CardTitle>
        </CardHeader>
        <CardContent className="pt-6 space-y-4">
          <div className="grid sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <Label>Wallet address</Label>
              <Input className="mt-1 font-mono text-xs" value={wallet.address}
                onChange={(e) => setWallet({ ...wallet, address: e.target.value })}
                placeholder="e.g. TXYZ…" />
            </div>
            <div>
              <Label>Network</Label>
              <Input className="mt-1" value={wallet.network}
                onChange={(e) => setWallet({ ...wallet, network: e.target.value })}
                placeholder="TRC20 / ERC20 / BEP20" />
            </div>
          </div>
          <div>
            <Label>Memo / note (optional)</Label>
            <Input className="mt-1" value={wallet.memo ?? ""}
              onChange={(e) => setWallet({ ...wallet, memo: e.target.value })}
              placeholder="Shown to users when they send USDT" />
          </div>
          <Button onClick={saveWallet} className="bg-cyan-500 hover:bg-cyan-600">Save wallet</Button>
        </CardContent>
      </Card>

      {/* Payment currencies for Buy Flash USDT */}
      <Card className="rounded-xl border-slate-200">
        <CardHeader className="border-b border-slate-100 flex flex-row items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2"><Zap className="h-4 w-4 text-emerald-500" /> Buy Flash USDT — payment wallets</CardTitle>
          <div className="flex items-center gap-2">
            <Button onClick={seedPayCurrencies} size="sm" variant="outline">Use suggested</Button>
            <Button onClick={addPayCurrency} size="sm" className="gap-1 bg-cyan-500 hover:bg-cyan-600">
              <Plus className="h-4 w-4" /> Add currency
            </Button>
          </div>
        </CardHeader>
        <CardContent className="pt-6 space-y-3">
          <p className="text-sm text-slate-500">
            Wallet addresses users pay to on the Flash USDT payment page. Each currency shows a QR code and a copyable address.
            Set the USD rate (price of 1 unit) so the exact pay amount is calculated; for stablecoins use 1.
          </p>
          {payCurrencies.length === 0 && (
            <p className="text-sm text-slate-500">No payment currencies yet. Click "Use suggested" or "Add currency".</p>
          )}
          {payCurrencies.map(c => (
            <div key={c.id} className="grid grid-cols-12 gap-2 items-end border rounded-lg p-3 bg-slate-50">
              <div className="col-span-12 sm:col-span-3">
                <Label className="text-xs">Label</Label>
                <Input value={c.label} onChange={(e) => updatePayCurrency(c.id, { label: e.target.value })} placeholder="Bitcoin (BTC)" />
              </div>
              <div className="col-span-4 sm:col-span-2">
                <Label className="text-xs">Symbol</Label>
                <Input value={c.symbol} onChange={(e) => updatePayCurrency(c.id, { symbol: e.target.value.toUpperCase() })} placeholder="BTC" />
              </div>
              <div className="col-span-8 sm:col-span-4">
                <Label className="text-xs">Wallet address</Label>
                <Input className="font-mono text-xs" value={c.address} onChange={(e) => updatePayCurrency(c.id, { address: e.target.value.trim() })} placeholder="Address users pay to" />
              </div>
              <div className="col-span-8 sm:col-span-2">
                <Label className="text-xs">USD rate / unit</Label>
                <Input type="number" value={c.rate} onChange={(e) => updatePayCurrency(c.id, { rate: parseFloat(e.target.value) || 0 })} placeholder="0" />
              </div>
              <div className="col-span-4 sm:col-span-1 flex justify-end">
                <Button variant="ghost" size="icon" className="text-rose-600" onClick={() => removePayCurrency(c.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Levels */}
      <Card className="rounded-xl border-slate-200">
        <CardHeader className="border-b border-slate-100 flex flex-row items-center justify-between gap-2">
          <CardTitle>Flash USDT tiers</CardTitle>
          <div className="flex items-center gap-2">
            <Button onClick={seedDefaults} size="sm" variant="outline">
              Use suggested tiers
            </Button>
            <Button onClick={addLevel} size="sm" className="gap-1 bg-cyan-500 hover:bg-cyan-600">
              <Plus className="h-4 w-4" /> Add tier
            </Button>
          </div>
        </CardHeader>
        <CardContent className="pt-6 space-y-3">
          {levels.length === 0 && (
            <p className="text-sm text-slate-500">No tiers yet. Click "Use suggested tiers" to start with a recommended set, or add your own.</p>
          )}
          {levels.map(l => (
            <div key={l.id} className="grid grid-cols-12 gap-2 items-end border rounded-lg p-3 bg-slate-50">
              <div className="col-span-12 sm:col-span-3">
                <Label className="text-xs">Name</Label>
                <Input value={l.name} onChange={(e) => updateLevel(l.id, { name: e.target.value })} />
              </div>
              <div className="col-span-6 sm:col-span-2">
                <Label className="text-xs">Cost (USDT)</Label>
                <Input type="number" value={l.cost_usd}
                  onChange={(e) => updateLevel(l.id, { cost_usd: parseFloat(e.target.value) || 0 })} />
              </div>
              <div className="col-span-6 sm:col-span-2">
                <Label className="text-xs">Credits</Label>
                <Input type="number" value={l.credits}
                  onChange={(e) => updateLevel(l.id, { credits: parseInt(e.target.value, 10) || 0 })} />
              </div>
              <div className="col-span-10 sm:col-span-4">
                <Label className="text-xs">Description</Label>
                <Input value={l.description ?? ""} onChange={(e) => updateLevel(l.id, { description: e.target.value })} />
              </div>
              <div className="col-span-2 sm:col-span-1 flex justify-end">
                <Button variant="ghost" size="icon" className="text-rose-600" onClick={() => removeLevel(l.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Deposits */}
      <Card className="rounded-xl border-slate-200">
        <CardHeader className="border-b border-slate-100">
          <CardTitle>Flash USDT deposits {pending.length > 0 && (
            <span className="ml-2 text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">{pending.length} pending</span>
          )}</CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          {deposits.length === 0 ? (
            <p className="text-sm text-slate-500">No Flash USDT deposits yet.</p>
          ) : (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {deposits.map(d => {
                const u = userOf(d.user_id);
                const style =
                  d.status === "approved" ? "bg-emerald-100 text-emerald-700" :
                  d.status === "rejected" ? "bg-rose-100 text-rose-700" :
                  "bg-amber-100 text-amber-700";
                return (
                  <button key={d.id} onClick={() => { setActive(d); setReviewNote(""); }}
                    className="text-left rounded-xl border bg-white p-4 hover:border-cyan-400 hover:shadow transition">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{u?.display_name || u?.email || "Unknown"}</div>
                        <div className="text-xs text-slate-500 truncate">{u?.email}</div>
                      </div>
                      <span className={`text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full ${style}`}>{d.status}</span>
                    </div>
                    <div className="mt-3 flex items-end justify-between">
                      <div>
                        <div className="text-[10px] uppercase text-slate-500">Paid</div>
                        <div className="text-xl font-bold tabular-nums">${Number(d.amount).toFixed(2)}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] uppercase text-slate-500">Credits</div>
                        <div className="text-sm font-semibold text-cyan-600">+{d.credits}</div>
                      </div>
                    </div>
                    <div className="mt-2 text-[11px] text-slate-500">
                      {new Date(d.created_at).toLocaleString()}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Review dialog */}
      <Dialog open={!!active} onOpenChange={(o) => !o && setActive(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Zap className="h-4 w-4 text-emerald-500" /> Flash USDT deposit</DialogTitle>
          </DialogHeader>
          {active && (
            <div className="space-y-3">
              <div className="rounded-lg bg-slate-50 border p-3 text-sm">
                <div><span className="text-slate-500">User:</span> {userOf(active.user_id)?.email}</div>
                <div><span className="text-slate-500">Amount:</span> ${Number(active.amount).toFixed(2)}</div>
                <div><span className="text-slate-500">Credits:</span> +{active.credits}</div>
                {active.note && <div className="mt-2 text-xs whitespace-pre-wrap"><span className="text-slate-500">Note:</span> {active.note}</div>}
              </div>
              {active.status === "pending" ? (
                <div>
                  <Label className="text-xs">Review note (optional)</Label>
                  <Input value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} />
                </div>
              ) : (
                <div className="text-sm">
                  <span className={active.status === "approved" ? "text-emerald-600 font-semibold" : "text-rose-600 font-semibold"}>
                    {active.status}
                  </span>
                  {active.review_note && <div className="text-slate-600 mt-1">{active.review_note}</div>}
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            {active?.status === "pending" ? (
              <>
                <Button variant="outline" onClick={() => review(false)} className="text-rose-600 border-rose-200 hover:bg-rose-50">
                  <X className="h-4 w-4" /> Decline
                </Button>
                <Button onClick={() => review(true)} className="bg-gradient-to-r from-emerald-500 to-teal-600">
                  <CheckCircle2 className="h-4 w-4" /> Approve
                </Button>
              </>
            ) : (
              <Button variant="outline" onClick={() => setActive(null)}>Close</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
