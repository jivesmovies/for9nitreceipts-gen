import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import ReceiptGenerator from "@/components/ReceiptGenerator";
import {
  Receipt, Coins, LogOut, Shield, ArrowLeft, LayoutDashboard,
  Wand2, CreditCard, History, User as UserIcon, Check, Sparkles,
  TrendingUp, Calendar, Wallet, DollarSign, Copy, MoreHorizontal, X,
  Mail, Send, Banknote, ArrowDownLeft, ArrowUpRight, Zap, Eye, Bell, MessageCircle,
} from "lucide-react";
import { BottomNav } from "@/components/BottomNav";
import { NotificationsView, useNotifications } from "@/components/Notifications";
import { SupportChatWidget } from "@/components/SupportChatWidget";
import { ImpersonationBanner } from "@/components/ImpersonationBanner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Wallet as WalletIcon, ListOrdered } from "lucide-react";
import { BalanceGenerator, HistoryGenerator } from "@/components/BalanceHistoryGenerator";
import { TrackingGenerator } from "@/components/TrackingGenerator";
import { FlightGenerator } from "@/components/FlightGenerator";
import { FlashTestnetClaim } from "@/components/FlashTestnetClaim";
import { Plane } from "lucide-react";
import { Activity, Camera } from "lucide-react";
import { PLATFORM_UNAVAILABLE_MESSAGE } from '@/lib/platform-access';
import { isPaymentMethodEnabled, PAYMENT_METHODS } from "@/lib/payment-methods";
import { persistView, readPersistedView } from "@/lib/route-view-state";

type Tab = "overview" | "generate" | "credits" | "history" | "profile" | "mock" | "notifications";
type GeneratorPage = null | "receipts" | "balance" | "history" | "tracking" | "flight" | "messages" | "flash";
const DASHBOARD_TABS: readonly Tab[] = ["overview", "generate", "credits", "history", "profile", "mock", "notifications"];
const GENERATOR_PAGES = ["none", "receipts", "balance", "history", "tracking", "flight", "messages", "flash"] as const;

function getActiveFlashNetworkLabel(settings: {
  multi_wallet_enabled: boolean;
  is_active: boolean;
  enabled_networks: unknown;
} | undefined): string {
  if (!settings) return "Unavailable";
  if (!settings.multi_wallet_enabled) return settings.is_active ? "Sepolia" : "Unavailable";
  if (typeof settings.enabled_networks !== "object" || settings.enabled_networks === null || Array.isArray(settings.enabled_networks)) {
    return "No network";
  }
  const networks = settings.enabled_networks as Record<string, unknown>;
  const labels: Record<string, string> = {
    sepolia: "Sepolia",
    ethereum: "Ethereum",
    tron_usdt: "TRON",
    bnb: "BNB",
  };
  for (const key of ["sepolia", "ethereum", "tron_usdt", "bnb"]) {
    const network = networks[key];
    if (typeof network === "object" && network !== null && !Array.isArray(network) && "enabled" in network && network.enabled === true) {
      return labels[key];
    }
  }
  return "No network";
}

type Tx = {
  id: string;
  amount: number;
  reason: string | null;
  created_at: string;
};

type ReceiptRecord = {
  id: string;
  image_url: string;
  platform: string | null;
  method: string | null;
  amount: string | null;
  created_at: string;
  signedUrl?: string;
};

type Plan = {
  id: string;
  name: string;
  price: number;     // USD
  credits: number;
  receipts: number;  // approx
  highlight?: boolean;
  perks: string[];
};

const PLANS: Plan[] = [
  { id: "pro",      name: "Pro",      price: 29,  credits: 320,  receipts: 40,  perks: ["320 credits", "~40 receipts", "Priority queue", "Live chat support"], highlight: true },
  { id: "studio",   name: "Studio",   price: 79,  credits: 880,  receipts: 110, perks: ["880 credits", "~110 receipts", "All platforms", "Premium support"] },
  { id: "business", name: "Business", price: 99,  credits: 1200, receipts: 150, perks: ["1,200 credits", "~150 receipts", "Bulk export", "Dedicated support"] },
];

const MOCK_PLATFORMS = [
  "Cash App", "PayPal", "Coinbase", "Crypto.com", "Zelle", "Venmo",
  "Apple Pay", "Chase", "Wells Fargo", "Bank of America", "Bitcoin Wallet",
];

function generateMockMessage(opts: {
  platform: string;
  type: "deposit" | "withdraw";
  amount: number;
  sender: string;
  channel: "sms" | "email";
}): string {
  const { platform, type, amount, sender, channel } = opts;
  const who = sender || "John Doe";
  const amt = isFinite(amount) ? amount.toFixed(2) : "0.00";
  const last4 = Math.floor(1000 + Math.random() * 9000);
  const sms = (() => {
    switch (platform) {
      case "Cash App":
        return type === "deposit"
          ? `Cash App: ${who} sent you $${amt}. Open the app to accept or it will be returned in 14 days.`
          : `Cash App: You sent $${amt} to ${who}. Reply HELP for help.`;
      case "PayPal":
        return type === "deposit"
          ? `PayPal: You received $${amt} USD from ${who}. Log in to paypal.com to view details.`
          : `PayPal: You sent $${amt} USD to ${who}. Transaction ID 5XR${last4}.`;
      case "Coinbase":
        return type === "deposit"
          ? `Coinbase: Your account was credited $${amt}. Sign in at coinbase.com to view this transaction.`
          : `Coinbase: A withdrawal of $${amt} was sent to ${who}. If this wasn't you, secure your account.`;
      case "Crypto.com":
        return type === "deposit"
          ? `Crypto.com: You received $${amt}. Open the app to view your new balance.`
          : `Crypto.com: Withdrawal of $${amt} to ${who} confirmed. Ref #CR${last4}.`;
      case "Zelle":
        return type === "deposit"
          ? `Zelle: ${who} sent you $${amt}. The money is available in your account.`
          : `Zelle: You sent $${amt} to ${who}. Conf #${last4}.`;
      case "Venmo":
        return type === "deposit"
          ? `Venmo: ${who} paid you $${amt}. Open Venmo to transfer to your bank.`
          : `Venmo: You paid ${who} $${amt}. View it on Venmo.`;
      case "Apple Pay":
        return type === "deposit"
          ? `Apple Pay: You received $${amt} from ${who}. Tap to view in Wallet.`
          : `Apple Pay: $${amt} sent to ${who}. View receipt in Wallet.`;
      case "Chase":
        return type === "deposit"
          ? `Chase: A deposit of $${amt} posted to your account ending in ${last4}. Available now.`
          : `Chase: A withdrawal of $${amt} posted to your account ending in ${last4}.`;
      case "Wells Fargo":
        return type === "deposit"
          ? `Wells Fargo: $${amt} deposit posted to acct ...${last4}. Reply STOP to opt out.`
          : `Wells Fargo: $${amt} withdrawal posted to acct ...${last4}. Reply STOP to opt out.`;
      case "Bank of America":
        return type === "deposit"
          ? `BofA Alert: A deposit of $${amt} was credited to your account ending in ${last4}.`
          : `BofA Alert: A withdrawal of $${amt} was debited from your account ending in ${last4}.`;
      case "Bitcoin Wallet":
        return type === "deposit"
          ? `Bitcoin Wallet: +$${amt} received. 1 confirmation. Tx ${last4}...a9f`
          : `Bitcoin Wallet: -$${amt} sent to ${who}. Awaiting confirmations.`;
      default:
        return type === "deposit"
          ? `${platform}: You received $${amt} from ${who}.`
          : `${platform}: You sent $${amt} to ${who}.`;
    }
  })();
  if (channel === "sms") return sms;
  // email-style: subject + body
  const subject = type === "deposit"
    ? `${platform} — You received $${amt}`
    : `${platform} — You sent $${amt}`;
  return `${subject}\n\n${sms}`;
}

export default function Dashboard() {
  const { profile, isAdmin, signOut, refreshProfile, user } = useAuth();
  const { toast } = useToast();
  const { unread: unreadNotifs } = useNotifications(user?.id);
  const [tab, setTab] = useState<Tab>(() => readPersistedView("dashboard-tab", DASHBOARD_TABS, "overview"));
  const [generatorPage, setGeneratorPage] = useState<GeneratorPage>(() => {
    const savedPage = readPersistedView("dashboard-generator-page", GENERATOR_PAGES, "none");
    return savedPage === "none" ? null : savedPage;
  });
  const [moreOpen, setMoreOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [genOpen, setGenOpen] = useState(false);
  const [txs, setTxs] = useState<Tx[]>([]);
  const [loadingTx, setLoadingTx] = useState(false);
  const [receipts, setReceipts] = useState<ReceiptRecord[]>([]);
  const [loadingReceipts, setLoadingReceipts] = useState(false);
  const [viewReceipt, setViewReceipt] = useState<ReceiptRecord | null>(null);

  // profile edit
  const [displayName, setDisplayName] = useState(profile?.display_name ?? "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // credits form
  const [selectedPlan, setSelectedPlan] = useState<Plan>(PLANS[0]);
  const [payMethod, setPayMethod] = useState<string>(PAYMENT_METHODS[0].id);
  const [payNote, setPayNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [wallets, setWallets] = useState<Record<string, string>>({});
  const [walletsDisabled, setWalletsDisabled] = useState<Record<string, boolean>>({});

  // mock transaction form
  const [mockRecipient, setMockRecipient] = useState("");
  const [mockSenderEmail, setMockSenderEmail] = useState("");
  const [mockSenderName, setMockSenderName] = useState("");
  const [mockAmount, setMockAmount] = useState("");
  const [mockType, setMockType] = useState<"deposit" | "withdraw">("deposit");
  const [mockPlatform, setMockPlatform] = useState<string>("Cash App");
  const [mockChannel, setMockChannel] = useState<"sms" | "email">("sms");
  const [mockMessage, setMockMessage] = useState("");
  const [mockMessageEdited, setMockMessageEdited] = useState(false);
  const [mockSending, setMockSending] = useState(false);
  const [mockTxs, setMockTxs] = useState<any[]>([]);
  const [loadingMock, setLoadingMock] = useState(false);
  const [emailPreview, setEmailPreview] = useState<string | null>(null);
  const [flashEnabled, setFlashEnabled] = useState(false);
  const [flashNetworkLabel, setFlashNetworkLabel] = useState("Unavailable");
  const [mockSendCost, setMockSendCost] = useState(0);
  const [receiptCost, setReceiptCost] = useState(8);

  useEffect(() => { persistView("dashboard-tab", tab); }, [tab]);
  useEffect(() => { persistView("dashboard-generator-page", generatorPage ?? "none"); }, [generatorPage]);

  useEffect(() => {
    supabase.from("app_settings").select("value").eq("key", "wallets").maybeSingle()
      .then(({ data }) => setWallets((data?.value as Record<string, string>) ?? {}));
    supabase.from("app_settings").select("value").eq("key", "wallets_disabled").maybeSingle()
      .then(({ data }) => setWalletsDisabled((data?.value as Record<string, boolean>) ?? {}));
    supabase.rpc("get_flash_public_settings")
      .then(({ data, error }) => {
        if (error) {
          toast({ title: "Could not load testnet availability", description: error.message, variant: "destructive" });
          return;
        }
        const settings = data?.[0];
        setFlashEnabled(settings?.is_active === true || settings?.multi_wallet_enabled === true);
        setFlashNetworkLabel(getActiveFlashNetworkLabel(settings));
      });
    supabase.from("app_settings").select("value").eq("key", "mock_send_cost_credits").maybeSingle()
      .then(({ data }) => {
        const v = data?.value as any;
        const n = typeof v === "number" ? v : parseInt(v, 10);
        setMockSendCost(Number.isFinite(n) && n > 0 ? n : 0);
      });
    supabase.from("app_settings").select("value").eq("key", "receipt_cost_credits").maybeSingle()
      .then(({ data }) => {
        const v = data?.value as any;
        const n = typeof v === "number" ? v : parseInt(v, 10);
        setReceiptCost(Number.isFinite(n) && n > 0 ? n : 8);
      });
  }, [toast]);

  useEffect(() => {
    if (!isPaymentMethodEnabled(payMethod, walletsDisabled)) {
      const next = PAYMENT_METHODS.find((method) => isPaymentMethodEnabled(method.id, walletsDisabled));
      setPayMethod(next?.id ?? "");
    }
  }, [walletsDisabled, payMethod]);

  const copyWallet = async () => {
    if (!payMethod || !isPaymentMethodEnabled(payMethod, walletsDisabled)) {
      return toast({ title: "No payment option available", description: "Contact an admin to enable a payment method.", variant: "destructive" });
    }
    const addr = wallets[payMethod];
    if (!addr) return toast({ title: "No address set", description: "Admin hasn't configured this wallet yet.", variant: "destructive" });
    await navigator.clipboard.writeText(addr);
    toast({ title: "Address copied" });
  };

  useEffect(() => {
    setDisplayName(profile?.display_name ?? "");
  }, [profile?.display_name]);

  const loadTx = async () => {
    if (!user) return;
    setLoadingTx(true);
    const { data, error } = await supabase
      .from("credit_transactions")
      .select("id, amount, reason, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) toast({ title: "Could not load account activity", description: error.message, variant: "destructive" });
    setTxs((data ?? []) as Tx[]);
    setLoadingTx(false);
  };

  useEffect(() => { loadTx(); /* eslint-disable-next-line */ }, [user?.id]);

  const loadReceipts = async () => {
    if (!user) return;
    setLoadingReceipts(true);
    const { data, error } = await supabase
      .from("receipt_history")
      .select("id, image_url, platform, method, amount, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) {
      toast({ title: "Could not load receipt history", description: error.message, variant: "destructive" });
      setReceipts([]);
      setLoadingReceipts(false);
      return;
    }
    const records = (data ?? []) as ReceiptRecord[];
    let signedUrlFailed = false;
    const withUrls = await Promise.all(
      records.map(async (r) => {
        const { data: signed, error: signedUrlError } = await supabase.storage
          .from("receipt-snapshots")
          .createSignedUrl(r.image_url, 60 * 60);
        if (signedUrlError) signedUrlFailed = true;
        return { ...r, signedUrl: signed?.signedUrl };
      })
    );
    if (signedUrlFailed) {
      toast({ title: "Some receipt previews are unavailable", description: "Please try reloading receipt history.", variant: "destructive" });
    }
    setReceipts(withUrls);
    setLoadingReceipts(false);
  };

  useEffect(() => { loadReceipts(); /* eslint-disable-next-line */ }, [user?.id]);

  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel("user-receipts")
      .on("postgres_changes", { event: "*", schema: "public", table: "receipt_history", filter: `user_id=eq.${user.id}` }, () => loadReceipts())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const loadMockTx = async () => {
    if (!user) return;
    setLoadingMock(true);
    const { data, error } = await supabase
      .from("mock_transactions")
      .select("id, recipient_email, sender_email, sender_display_name, amount, tx_type, status, message, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) toast({ title: "Could not load mock transactions", description: error.message, variant: "destructive" });
    setMockTxs(data ?? []);
    setLoadingMock(false);
  };

  useEffect(() => { loadMockTx(); /* eslint-disable-next-line */ }, [user?.id]);

  // Auto-generate mock message when inputs change (unless user edited it)
  useEffect(() => {
    if (mockMessageEdited) return;
    const amt = parseFloat(mockAmount);
    setMockMessage(
      generateMockMessage({
        platform: mockPlatform,
        type: mockType,
        amount: isNaN(amt) ? 0 : amt,
        sender: mockSenderName || mockSenderEmail,
        channel: mockChannel,
      })
    );
  }, [mockPlatform, mockType, mockAmount, mockSenderName, mockSenderEmail, mockChannel, mockMessageEdited]);

  const stats = useMemo(() => {
    const receipts = txs.filter((t) => t.amount < 0).length;
    const spent = txs.filter((t) => t.amount < 0).reduce((a, t) => a + Math.abs(t.amount), 0);
    const earned = txs.filter((t) => t.amount > 0).reduce((a, t) => a + t.amount, 0);
    return { receipts, spent, earned };
  }, [txs]);

  const beforeGenerate = async (platform?: string) => {
    if (platform) {
      const { data: allowed, error } = await supabase.rpc('can_generate_platform', { _platform: platform });
      if (error || !allowed) {
        toast({ title: 'Platform unavailable', description: error ? 'Could not check platform access. Please try again.' : PLATFORM_UNAVAILABLE_MESSAGE, variant: 'destructive' });
        return false;
      }
    }
    if (!profile || profile.credits < receiptCost) {
      toast({ title: "Not enough credits", description: `You need ${receiptCost} credits. Top up in Add Credits.`, variant: "destructive" });
      if (user) {
        await supabase.from("notifications" as any).insert({
          user_id: user.id,
          title: "Insufficient credits",
          body: `You tried to generate a receipt that costs ${receiptCost} credits but only have ${profile?.credits ?? 0}. Top up to continue.`,
          type: "transaction",
        });
      }
      setTab("credits");
      return false;
    }
    const { error } = platform
      ? await supabase.rpc('spend_platform_credits', { _platform: platform, _amount: receiptCost })
      : await supabase.rpc("spend_credits", { _amount: receiptCost, _reason: "Generated receipt" });
    if (error) {
      toast({ title: "Failed", description: error.message, variant: "destructive" });
      return false;
    }
    await refreshProfile();
    loadTx();
    return true;
  };

  const saveProfile = async () => {
    if (!user) return;
    setSavingProfile(true);
    const { error } = await supabase
      .from("profiles")
      .update({ display_name: displayName })
      .eq("id", user.id);
    setSavingProfile(false);
    if (error) return toast({ title: "Failed", description: error.message, variant: "destructive" });
    toast({ title: "Profile updated" });
    refreshProfile();
  };

  const uploadAvatar = async (file: File) => {
    if (!user) return;
    if (!file.type.startsWith("image/")) {
      return toast({ title: "Invalid file", description: "Please choose an image.", variant: "destructive" });
    }
    if (file.size > 5 * 1024 * 1024) {
      return toast({ title: "File too large", description: "Max size is 5MB.", variant: "destructive" });
    }
    setUploadingAvatar(true);
    try {
      const ext = file.name.split(".").pop() || "png";
      const path = `${user.id}/avatar-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
      if (upErr) throw upErr;
      const { data: signed, error: signErr } = await supabase.storage
        .from("avatars")
        .createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
      if (signErr) throw signErr;
      const { error: updErr } = await supabase
        .from("profiles")
        .update({ avatar_url: signed.signedUrl })
        .eq("id", user.id);
      if (updErr) throw updErr;
      toast({ title: "Photo updated" });
      refreshProfile();
    } catch (e: any) {
      toast({ title: "Upload failed", description: e.message, variant: "destructive" });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const removeAvatar = async () => {
    if (!user) return;
    const { error } = await supabase.from("profiles").update({ avatar_url: null }).eq("id", user.id);
    if (error) return toast({ title: "Failed", description: error.message, variant: "destructive" });
    toast({ title: "Photo removed" });
    refreshProfile();
  };

  const submitDeposit = async () => {
    if (!user) return;
    if (!payMethod || !isPaymentMethodEnabled(payMethod, walletsDisabled)) {
      toast({ title: "Choose an enabled payment method", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    let uploadedReceiptPath: string | null = null;
    try {
      let receipt_url: string | null = null;
      if (receiptFile) {
        const path = `${user.id}/${Date.now()}-${receiptFile.name}`;
        const up = await supabase.storage.from("deposit-receipts").upload(path, receiptFile);
        if (up.error) throw up.error;
        uploadedReceiptPath = path;
        const { data } = supabase.storage.from("deposit-receipts").getPublicUrl(path);
        receipt_url = data.publicUrl;
      }
      const { error } = await supabase.from("deposits").insert({
        user_id: user.id,
        amount: selectedPlan.price,
        credits: selectedPlan.credits,
        method: payMethod,
        note: payNote || `${selectedPlan.name} plan`,
        receipt_url,
        status: "pending",
      });
      if (error) throw error;
      toast({ title: "Deposit submitted", description: "An admin will review your payment shortly." });
      setPayNote("");
      setReceiptFile(null);
    } catch (e: any) {
      if (uploadedReceiptPath) {
        const { error: cleanupError } = await supabase.storage.from("deposit-receipts").remove([uploadedReceiptPath]);
        if (cleanupError) console.error("Failed to remove an unsubmitted deposit receipt", cleanupError);
      }
      toast({ title: "Failed", description: e.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const sendMock = async () => {
    if (!user || mockSending) return;
    const amount = parseFloat(mockAmount);
    if (!mockRecipient || isNaN(amount) || amount <= 0) {
      toast({
        title: "Invalid input",
        description: `Please provide a recipient ${mockChannel === "sms" ? "phone number" : "email address"} and a positive amount.`,
        variant: "destructive",
      });
      return;
    }
    if (mockSendCost > 0 && (profile?.credits ?? 0) < mockSendCost) {
      toast({ title: "Not enough credits", description: `This mock send costs ${mockSendCost} credits.`, variant: "destructive" });
      return;
    }
    setMockSending(true);
    try {
      const { data: allowed, error: accessError } = await supabase.rpc('can_generate_platform', { _platform: mockChannel });
      if (accessError || !allowed) {
        toast({ title: 'Unavailable', description: accessError ? 'Could not check platform access. Please try again.' : PLATFORM_UNAVAILABLE_MESSAGE, variant: 'destructive' });
        return;
      }
      const { data: result, error } = await supabase.functions.invoke<{
        ok: boolean;
        status: "sent" | "pending";
        message: string;
        preview_html?: string;
        error?: string;
      }>("send-mock-email", {
        body: {
          recipient_email: mockRecipient,
          sender_email: mockSenderEmail || undefined,
          sender_display_name: mockSenderName || undefined,
          amount,
          tx_type: mockType,
          platform: mockPlatform,
          channel: mockChannel,
          custom_message: mockMessage,
        },
      });
      if (error) {
        let message = error.message;
        if ("context" in error && error.context instanceof Response) {
          const payload: unknown = await error.context.clone().json().catch((parseError: unknown) => {
            console.error("Could not read the mock-send error response", parseError);
            return null;
          });
          if (payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string") {
            message = payload.error;
          }
        }
        throw new Error(message);
      }
      if (!result?.ok) throw new Error(result?.error || "Failed to send");
      await refreshProfile();
      toast({ title: result.status === "sent" ? "Email sent" : "Queued", description: result.message });
      if (mockChannel === "email" && result.preview_html) setEmailPreview(result.preview_html);
      else setEmailPreview(null);
      setMockRecipient("");
      setMockSenderEmail("");
      setMockSenderName("");
      setMockAmount("");
      setMockMessageEdited(false);
      await loadMockTx();
    } catch (error) {
      toast({
        title: "Failed",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setMockSending(false);
    }
  };

  const NAV: { id: Tab | "support"; label: string; icon: any }[] = [
    { id: "overview", label: "Overview",  icon: LayoutDashboard },
    { id: "generate", label: "Generate",  icon: Wand2 },
    { id: "credits",  label: "Add Credits", icon: CreditCard },
    { id: "history",  label: "History",   icon: History },
    { id: "support",  label: "Support",   icon: MessageCircle },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "profile",  label: "Profile",   icon: UserIcon },
  ];

  const initials = (profile?.display_name || profile?.email || "U").slice(0, 2).toUpperCase();
  const avatarUrl = profile?.avatar_url || null;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <ImpersonationBanner email={profile?.email} />
      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-bold">
            <img src="/f9-logo-transparent.png" alt="for9nit" className="h-9 w-9 object-contain" />
            <span className="text-lg">for9nit</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-gradient-to-r from-cyan-500/20 to-blue-500/20 border border-cyan-500/40 text-cyan-700 text-sm font-semibold">
              <Coins className="h-4 w-4" /> {profile?.credits ?? 0} credits
            </div>
            <button
              onClick={() => { setTab("notifications"); setMoreOpen(false); }}
              className="relative h-9 w-9 rounded-full grid place-items-center text-muted-foreground hover:text-cyan-700 hover:bg-muted transition"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadNotifs > 0 && (
                <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-red-500 text-white text-[9px] font-bold grid place-items-center">
                  {unreadNotifs > 9 ? "9+" : unreadNotifs}
                </span>
              )}
            </button>
            {isAdmin && (
              <Link to="/admin">
                <Button variant="outline" size="sm" className="gap-1 bg-transparent border-border text-foreground hover:bg-muted">
                  <Shield className="h-4 w-4" /> Admin
                </Button>
              </Link>
            )}
            <button
              onClick={() => setTab("profile")}
              className="md:hidden h-9 w-9 rounded-full overflow-hidden bg-gradient-to-br from-cyan-400 to-blue-600 grid place-items-center text-xs font-bold text-white shadow-lg"
              aria-label="Open profile"
            >
              {avatarUrl ? <img src={avatarUrl} alt="Profile" className="h-full w-full object-cover" /> : initials}
            </button>
            <Button variant="ghost" size="sm" onClick={signOut} className="hidden md:inline-flex gap-1 text-muted-foreground hover:text-foreground hover:bg-muted">
              <LogOut className="h-4 w-4" /> Sign out
            </Button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-6 pb-24 lg:pb-6 grid grid-cols-12 gap-6">
        {/* Sidebar (desktop / tablet only — mobile uses bottom nav) */}
        <aside className="hidden lg:block col-span-12 lg:col-span-3">
          <Card className="bg-card border-border p-5">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-full overflow-hidden bg-gradient-to-br from-cyan-400 to-blue-600 grid place-items-center font-bold">
                {avatarUrl ? <img src={avatarUrl} alt="Profile" className="h-full w-full object-cover" /> : initials}
              </div>
              <div className="min-w-0">
                <div className="font-semibold truncate">{profile?.display_name || "User"}</div>
                <div className="text-xs text-muted-foreground truncate">{profile?.email}</div>
              </div>
            </div>
            <div className="mt-4 rounded-xl bg-gradient-to-br from-cyan-500/10 to-blue-600/10 border border-cyan-500/40 p-3">
              <div className="text-xs text-cyan-700">Available balance</div>
              <div className="text-2xl font-bold text-cyan-800">{profile?.credits ?? 0} <span className="text-sm font-normal text-cyan-700">credits</span></div>
              <Button size="sm" className="w-full mt-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:opacity-90" onClick={() => setTab("credits")}>
                <Sparkles className="h-4 w-4" /> Top up
              </Button>
            </div>

            <nav className="mt-5 space-y-1">
              {NAV.map((n) => {
                const Icon = n.icon;
                const active = tab === n.id;
                return (
                  <button
                    key={n.id}
                    onClick={() => {
                      if (n.id === "support") setSupportOpen(true);
                      else setTab(n.id);
                      setGenOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition ${
                      active
                        ? "bg-gradient-to-r from-cyan-500/20 to-blue-600/10 text-cyan-800 border border-cyan-500/40"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                    }`}
                  >
                    <Icon className="h-4 w-4" /> {n.label}
                  </button>
                );
              })}
            </nav>

            {flashEnabled && (
              <button
                onClick={() => { setTab("generate"); setGeneratorPage("flash"); }}
                className="mt-3 w-full group relative overflow-hidden rounded-xl p-[1px] bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400"
              >
                <span className="flex items-center gap-3 rounded-[10px] bg-card px-3 py-2.5 text-sm font-semibold text-emerald-700 group-hover:bg-card transition">
                  <span className="h-7 w-7 rounded-lg bg-gradient-to-br from-emerald-400 to-teal-600 grid place-items-center text-white shadow-md shadow-emerald-500/30">
                    <Zap className="h-4 w-4" />
                  </span>
                  <span className="flex-1 text-left">For9nit Lab</span>
                  <Badge className="border-emerald-300 bg-emerald-100 text-emerald-800">{flashNetworkLabel}</Badge>
                </span>
              </button>
            )}
          </Card>
        </aside>

        {/* Main */}
        <main className="col-span-12 lg:col-span-9 space-y-6">
          {tab === "overview" && (
            <>
              <Card className="order-first bg-card border-border p-6">
                <div className="flex flex-col gap-4">
                  <div className="flex items-start justify-between flex-wrap gap-3">
                    <div className="min-w-0">
                      <h2 className="text-xl font-bold truncate">
                        Welcome back{profile?.display_name ? `, ${profile.display_name.split(" ")[0]}` : ""} 👋
                      </h2>
                      <p className="text-muted-foreground text-sm mt-1">Generate professional receipts in seconds.</p>
                    </div>
                    <div className="flex items-center gap-2 flex-nowrap justify-end">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-emerald-500/15 to-teal-500/10 border border-emerald-500/40 whitespace-nowrap shrink-0">
                        <Wallet className="h-4 w-4 text-emerald-700 shrink-0" />
                        <span className="text-xs text-emerald-700 hidden sm:inline">Total balance</span>
                        <span className="text-sm font-bold text-emerald-800">{profile?.credits ?? 0} credits</span>
                      </div>
                      <Button variant="outline" onClick={() => setTab("credits")} className="bg-transparent border-border text-foreground hover:bg-muted whitespace-nowrap shrink-0">
                        <CreditCard className="h-4 w-4" /> Add credits
                      </Button>
                    </div>
                  </div>
                  <div className="flex">
                    <Button
                      size="lg"
                      onClick={() => { setGeneratorPage(null); setTab("generate"); }}
                      className="bg-gradient-to-r from-cyan-500 to-blue-600 h-12 px-7 text-base font-semibold shadow-lg shadow-cyan-500/20"
                    >
                      <Wand2 className="h-5 w-5" /> New receipt
                    </Button>
                  </div>
                </div>

              </Card>

              <div className="grid grid-cols-3 gap-2 sm:gap-4">
                <StatCard icon={<Receipt className="h-5 w-5" />} label="Receipts" value={stats.receipts} grad="from-cyan-500 to-blue-600" />
                <StatCard icon={<Coins className="h-5 w-5" />} label="Spent" value={stats.spent} grad="from-fuchsia-500 to-pink-600" />
                <StatCard icon={<Wallet className="h-5 w-5" />} label="Balance" value={profile?.credits ?? 0} grad="from-emerald-500 to-teal-600" />
              </div>

              <Card className="bg-card border-border p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold flex items-center gap-2"><History className="h-4 w-4 text-cyan-700" /> Recent activity</h3>
                  <button onClick={() => setTab("history")} className="text-xs text-cyan-700 hover:underline">View all</button>
                </div>
                <TxList txs={txs.slice(0, 6)} loading={loadingTx} />
              </Card>
            </>
          )}

          {tab === "generate" && (
            <>
              <GeneratorAccordion
                receiptCost={receiptCost}
                beforeGenerate={beforeGenerate}
                userId={user?.id}
                onReceiptSaved={loadReceipts}
                activePage={generatorPage}
                onPageChange={setGeneratorPage}
                flashEnabled={flashEnabled}
              />

              {flashEnabled && generatorPage === "flash" && (
                <section className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h2 className="text-2xl font-bold">For9nit Lab</h2>
                      <p className="text-sm text-muted-foreground">Send and receive tokens across enabled networks</p>
                    </div>
                    <Button variant="outline" onClick={() => setGeneratorPage(null)}>Back to tools</Button>
                  </div>
                  {user?.id && <FlashTestnetClaim userId={user.id} />}
                </section>
              )}
            </>
          )}

          {tab === "credits" && (
            <>
              <div>
                <h2 className="text-2xl font-bold">Add credits</h2>
                <p className="text-muted-foreground text-sm mt-1">Pick a plan, send payment, then submit your proof. Admin will approve within minutes.</p>
              </div>

              <div className="grid grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
                {PLANS.map((p) => {
                  const active = selectedPlan.id === p.id;
                  return (
                    <button
                      key={p.id}
                      onClick={() => setSelectedPlan(p)}
                      className={`text-left rounded-2xl p-5 border transition relative overflow-hidden ${
                        active
                          ? "border-cyan-600/60 bg-gradient-to-br from-cyan-500/15 to-blue-600/10 shadow-lg shadow-cyan-500/10"
                          : "border-border bg-card hover:border-foreground/30"
                      }`}
                    >
                      {p.highlight && (
                        <span className="absolute top-3 right-3 text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 text-white">Popular</span>
                      )}
                      <div className="text-sm text-muted-foreground">{p.name}</div>
                      <div className="mt-2 flex items-baseline gap-1">
                        <span className="text-3xl font-extrabold">${p.price}</span>
                      </div>
                      <div className="text-xs text-cyan-700 mt-0.5">{p.credits} credits</div>
                      <ul className="mt-4 space-y-1.5">
                        {p.perks.map((perk) => (
                          <li key={perk} className="text-xs text-muted-foreground flex items-center gap-2">
                            <Check className="h-3.5 w-3.5 text-cyan-700" /> {perk}
                          </li>
                        ))}
                      </ul>
                    </button>
                  );
                })}
              </div>

              <Card className="bg-card border-border p-6 space-y-4">
                <h3 className="font-semibold">Payment details</h3>

                <div>
                  <Label className="text-muted-foreground">Payment method</Label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
                    {PAYMENT_METHODS.filter((method) => isPaymentMethodEnabled(method.id, walletsDisabled)).map((m) => (
                      <button
                        key={m.id}
                        onClick={() => setPayMethod(m.id)}
                        className={`p-3 rounded-lg border text-left text-sm transition ${
                          payMethod === m.id
                            ? "border-cyan-600/60 bg-cyan-500/10 text-cyan-800"
                            : "border-border bg-card text-muted-foreground hover:border-foreground/30"
                        }`}
                      >
                        <div className="font-medium">{m.label}</div>
                        <div className="text-[11px] text-muted-foreground">{m.hint}</div>
                      </button>
                    ))}
                  </div>
                  {!PAYMENT_METHODS.some((method) => isPaymentMethodEnabled(method.id, walletsDisabled)) && (
                    <p className="mt-2 text-sm text-muted-foreground">No payment methods are currently available. Contact an admin.</p>
                  )}
                  {payMethod === "sepolia" && (
                    <p className="mt-2 text-xs text-amber-700">
                      Sepolia is a test network. Sepolia ETH has no real-world value and should not be used for paid credit purchases.
                    </p>
                  )}
                </div>

                <div className="rounded-lg border border-cyan-500/40 bg-cyan-500/5 p-3">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <Label className="text-cyan-700 text-xs uppercase tracking-wider">Send payment to</Label>
                    <button
                      type="button"
                      onClick={copyWallet}
                      className="inline-flex items-center gap-1 text-xs text-cyan-700 hover:text-cyan-800 px-2 py-1 rounded-md border border-cyan-500/40 bg-cyan-500/10"
                    >
                      <Copy className="h-3.5 w-3.5" /> Copy
                    </button>
                  </div>
                  <div className="font-mono text-xs sm:text-sm text-foreground break-all select-all">
                    {wallets[payMethod] || <span className="text-muted-foreground">No address configured yet — contact admin.</span>}
                  </div>
                </div>


                <div>
                  <Label className="text-muted-foreground">Upload payment receipt (optional)</Label>
                  <Input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                    className="mt-2 bg-card border-border text-foreground file:text-foreground"
                  />
                </div>

                <div>
                  <Label className="text-muted-foreground">Note for admin</Label>
                  <Textarea
                    value={payNote}
                    onChange={(e) => setPayNote(e.target.value)}
                    placeholder="Transaction hash / sender name / reference…"
                    className="mt-2 bg-card border-border text-foreground"
                  />
                </div>

                <div className="flex items-center justify-between flex-wrap gap-3 pt-2 border-t border-border">
                  <div className="text-sm text-muted-foreground">
                    <span className="text-muted-foreground">You'll receive</span>{" "}
                    <span className="font-bold text-cyan-700">{selectedPlan.credits} credits</span>{" "}
                    <span className="text-muted-foreground">for</span>{" "}
                    <span className="font-bold">${selectedPlan.price}</span>
                  </div>
                  <Button
                    disabled={submitting || !payMethod}
                    onClick={submitDeposit}
                    className="bg-gradient-to-r from-cyan-500 to-blue-600"
                  >
                    <DollarSign className="h-4 w-4" /> {submitting ? "Submitting…" : "Submit deposit"}
                  </Button>
                </div>
              </Card>
            </>
          )}

          {tab === "generate" && generatorPage === "messages" && (
            <>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold">Email &amp; SMS mockup</h2>
                  <p className="text-sm text-muted-foreground">Create a message preview and manage recent mock sends.</p>
                </div>
                <Button variant="outline" onClick={() => setGeneratorPage(null)}>Back to tools</Button>
              </div>
              <div className="grid gap-6 xl:grid-cols-[minmax(340px,1.1fr)_minmax(300px,0.8fr)]">
              <Card className="bg-card border-border p-6 space-y-5 max-w-2xl">
                <div>
                  <h2 className="text-lg font-bold flex items-center gap-2"><Mail className="h-5 w-5 text-cyan-700" /> Send Email / SMS</h2>
                  <p className="text-xs text-muted-foreground mt-1">Send a mock deposit or withdrawal email notification.</p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setMockType("deposit")}
                    className={`flex items-center justify-center gap-2 py-3 rounded-xl border text-sm font-medium transition ${
                      mockType === "deposit"
                        ? "border-emerald-600/60 bg-emerald-500/10 text-emerald-800"
                        : "border-border bg-card text-muted-foreground hover:border-foreground/30"
                    }`}
                  >
                    <ArrowDownLeft className="h-4 w-4" /> Deposit
                  </button>
                  <button
                    onClick={() => setMockType("withdraw")}
                    className={`flex items-center justify-center gap-2 py-3 rounded-xl border text-sm font-medium transition ${
                      mockType === "withdraw"
                        ? "border-rose-600/60 bg-rose-500/10 text-rose-700"
                        : "border-border bg-card text-muted-foreground hover:border-foreground/30"
                    }`}
                  >
                    <ArrowUpRight className="h-4 w-4" /> Withdraw
                  </button>
                </div>

                <div>
                  <Label className="text-muted-foreground">Recipient email or phone</Label>
                  <Input
                    value={mockRecipient}
                    onChange={(e) => setMockRecipient(e.target.value)}
                    placeholder="e.g. receiver@example.com"
                    className="mt-2 bg-card border-border text-foreground"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-muted-foreground">Sender display name</Label>
                    <Input
                      value={mockSenderName}
                      onChange={(e) => setMockSenderName(e.target.value)}
                      placeholder="John Doe"
                      className="mt-2 bg-card border-border text-foreground"
                    />
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Sender email or phone</Label>
                    <Input
                      value={mockSenderEmail}
                      onChange={(e) => setMockSenderEmail(e.target.value)}
                      placeholder="sender@example.com"
                      className="mt-2 bg-card border-border text-foreground"
                    />
                  </div>
                </div>

                <div>
                  <Label className="text-muted-foreground">Amount (USD)</Label>
                  <div className="relative mt-2">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                    <Input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={mockAmount}
                      onChange={(e) => setMockAmount(e.target.value)}
                      placeholder="0.00"
                      className="pl-7 bg-card border-border text-foreground"
                    />
                  </div>
                </div>

                <div>
                  <Label className="text-muted-foreground">Platform</Label>
                  <select
                    value={mockPlatform}
                    onChange={(e) => { setMockPlatform(e.target.value); setMockMessageEdited(false); }}
                    className="mt-2 w-full bg-card border border-border text-foreground rounded-md h-10 px-3 text-sm"
                  >
                    {MOCK_PLATFORMS.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <Label className="text-muted-foreground">Channel</Label>
                  <div className="grid grid-cols-2 gap-3 mt-2">
                    <button
                      onClick={() => { setMockChannel("sms"); setMockMessageEdited(false); }}
                      className={`py-2.5 rounded-xl border text-sm font-medium transition ${
                        mockChannel === "sms"
                          ? "border-cyan-600/60 bg-cyan-500/10 text-cyan-800"
                          : "border-border bg-card text-muted-foreground hover:border-foreground/30"
                      }`}
                    >SMS</button>
                    <button
                      onClick={() => { setMockChannel("email"); setMockMessageEdited(false); }}
                      className={`py-2.5 rounded-xl border text-sm font-medium transition ${
                        mockChannel === "email"
                          ? "border-cyan-600/60 bg-cyan-500/10 text-cyan-800"
                          : "border-border bg-card text-muted-foreground hover:border-foreground/30"
                      }`}
                    >Email</button>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <Label className="text-muted-foreground">Message {mockChannel === "sms" ? "(SMS text)" : "(Email body)"}</Label>
                    <button
                      type="button"
                      onClick={() => setMockMessageEdited(false)}
                      className="text-xs text-cyan-700 hover:text-cyan-700"
                    >Regenerate</button>
                  </div>
                  <Textarea
                    value={mockMessage}
                    onChange={(e) => { setMockMessage(e.target.value); setMockMessageEdited(true); }}
                    rows={mockChannel === "sms" ? 4 : 7}
                    className="mt-2 bg-card border-border text-foreground font-mono text-xs"
                  />
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Auto-generated for {mockPlatform}. Edit freely — your text is what gets sent.
                  </p>
                </div>

                <div className="pt-2 border-t border-border flex items-center justify-between flex-wrap gap-3">
                  <div className="text-sm text-muted-foreground">
                    {mockChannel === "sms"
                      ? "SMS sends once a phone provider is connected."
                      : "Emails send once an email domain is configured."}
                  </div>
                  <Button
                    disabled={mockSending}
                    onClick={sendMock}
                    className={`${
                      mockType === "deposit"
                        ? "bg-gradient-to-r from-emerald-500 to-teal-600"
                        : "bg-gradient-to-r from-rose-500 to-orange-600"
                    }`}
                  >
                    <Send className="h-4 w-4" /> {mockSending ? "Sending…" : `Send mock ${mockChannel === "sms" ? "SMS" : "email"}${mockSendCost > 0 ? ` · ${mockSendCost} cr` : ""}`}
                  </Button>
                </div>
              </Card>

              {/* Phone preview */}
              <Card className="bg-card border-border p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-sm flex items-center gap-2">
                    📱 Phone preview
                  </h3>
                  <span className="text-xs text-muted-foreground">{mockChannel === "sms" ? "iMessage" : "Mail"}</span>
                </div>
                <div className="mx-auto" style={{ maxWidth: 320 }}>
                  <div className="relative rounded-[2.5rem] bg-black border-[10px] border-slate-800 shadow-2xl overflow-hidden" style={{ aspectRatio: "9/17" }}>
                    {/* notch */}
                    <div className="absolute top-2 left-1/2 -translate-x-1/2 w-24 h-5 bg-black rounded-full z-10" />
                    <div className="h-full w-full bg-[#f5f5f7] flex flex-col">
                      {/* status bar */}
                      <div className="pt-7 pb-2 px-5 flex items-center justify-between text-[11px] text-black font-semibold">
                        <span>9:41</span>
                        <span>● ● ●</span>
                      </div>
                      {/* header */}
                      <div className="px-3 py-2 border-b border-black/10 flex items-center gap-2 bg-[#f5f5f7]">
                        <div className="h-9 w-9 rounded-full bg-gradient-to-br from-slate-300 to-slate-500 grid place-items-center text-white text-xs font-bold">
                          {mockPlatform.slice(0, 2)}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-black truncate">{mockPlatform}</div>
                          <div className="text-[10px] text-muted-foreground truncate">
                            {mockChannel === "sms" ? "Text Message" : (mockSenderEmail || "no-reply")}
                          </div>
                        </div>
                      </div>
                      {/* content */}
                      <div className="flex-1 overflow-y-auto p-3 space-y-2">
                        {mockChannel === "sms" ? (
                          <div className="max-w-[85%] bg-white text-black text-[13px] leading-snug rounded-2xl rounded-bl-md px-3 py-2 shadow-sm whitespace-pre-wrap break-words">
                            {mockMessage || "Your message will appear here…"}
                          </div>
                        ) : (
                          <div className="bg-white rounded-xl shadow-sm p-3 text-black text-[12px] leading-snug whitespace-pre-wrap break-words">
                            {mockMessage || "Your email will appear here…"}
                          </div>
                        )}
                        <div className="text-center text-[10px] text-muted-foreground pt-1">
                          {new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </Card>
              </div>

              {emailPreview && (
                <Card className="bg-card border-border p-6">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold text-sm">Rich email preview</h3>
                    <button onClick={() => setEmailPreview(null)} className="text-xs text-muted-foreground hover:text-foreground">Hide</button>
                  </div>
                  <iframe
                    srcDoc={emailPreview}
                    className="w-full h-96 rounded-lg border border-border bg-white"
                    title="Email preview"
                  />
                </Card>
              )}

              <Card className="bg-card border-border p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold flex items-center gap-2"><Banknote className="h-4 w-4 text-cyan-700" /> Recent mock transactions</h3>
                </div>
                {loadingMock ? (
                  <div className="text-sm text-muted-foreground">Loading…</div>
                ) : mockTxs.length === 0 ? (
                  <div className="text-sm text-muted-foreground">No mock transactions yet.</div>
                ) : (
                  <ul className="divide-y divide-border">
                    {mockTxs.map((t) => (
                      <li key={t.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`h-9 w-9 rounded-lg grid place-items-center ${t.tx_type === "deposit" ? "bg-emerald-500/15 text-emerald-700" : "bg-rose-500/15 text-rose-600"}`}>
                            {t.tx_type === "deposit" ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm truncate">{t.recipient_email}</div>
                            <div className="text-xs text-muted-foreground">{new Date(t.created_at).toLocaleString()}</div>
                            {t.message && <div className="text-xs text-muted-foreground truncate">{t.message}</div>}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`text-xs px-2 py-0.5 rounded-full ${t.status === "sent" ? "bg-emerald-500/10 text-emerald-700" : "bg-amber-500/10 text-amber-700"}`}>
                            {t.status}
                          </span>
                          <span className={`text-sm font-semibold ${t.tx_type === "deposit" ? "text-emerald-700" : "text-rose-600"}`}>
                            {t.tx_type === "deposit" ? "+" : "-"}${parseFloat(t.amount).toFixed(2)}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </>
          )}

          {tab === "history" && (
            <div className="space-y-6">
              <Card className="bg-card border-border p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-lg font-bold flex items-center gap-2"><Receipt className="h-5 w-5 text-cyan-700" /> Generated receipts</h2>
                    <p className="text-xs text-muted-foreground mt-1">{receipts.length} saved receipts — tap the eye to preview</p>
                  </div>
                </div>
                {loadingReceipts ? (
                  <div className="text-sm text-muted-foreground">Loading…</div>
                ) : receipts.length === 0 ? (
                  <div className="text-sm text-muted-foreground">No saved receipts yet. Generate one to see it here.</div>
                ) : (
                  <ul className="divide-y divide-border">
                    {receipts.map((r) => (
                      <li key={r.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="h-10 w-10 rounded-lg bg-cyan-500/15 text-cyan-700 grid place-items-center overflow-hidden">
                            {r.signedUrl ? <img src={r.signedUrl} alt="receipt" className="h-full w-full object-cover" /> : <Receipt className="h-4 w-4" />}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm truncate capitalize">{(r.platform || "Receipt").replace(".", " ")} {r.method ? `· ${r.method}` : ""}</div>
                            <div className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}{r.amount ? ` · ${r.amount}` : ""}</div>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setViewReceipt(r)}
                          className="bg-transparent border-cyan-500/40 text-cyan-700 hover:bg-cyan-500/10 hover:text-cyan-800 gap-1"
                        >
                          <Eye className="h-4 w-4" /> View
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card className="bg-card border-border p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-lg font-bold flex items-center gap-2"><History className="h-5 w-5 text-cyan-700" /> Activity</h2>
                    <p className="text-xs text-muted-foreground mt-1">{stats.receipts} receipts generated all-time</p>
                  </div>
                  <Badge className="bg-fuchsia-500/15 text-fuchsia-700 border border-fuchsia-500/40">
                    <TrendingUp className="h-3 w-3" /> {stats.spent} spent
                  </Badge>
                </div>
                <TxList txs={txs} loading={loadingTx} />
              </Card>
            </div>
          )}

          {tab === "notifications" && (
            <Card className="bg-card border-border p-6">
              <NotificationsView userId={user?.id} variant="light" />
            </Card>
          )}

          {tab === "profile" && (
            <Card className="bg-card border-border p-6 space-y-5 max-w-xl">
              <div className="flex items-center gap-4">
                <div className="relative group">
                  <div className="h-16 w-16 rounded-full overflow-hidden bg-gradient-to-br from-cyan-400 to-blue-600 grid place-items-center text-xl font-bold">
                    {avatarUrl ? <img src={avatarUrl} alt="Profile" className="h-full w-full object-cover" /> : initials}
                  </div>
                  <label className="absolute -bottom-1 -right-1 h-7 w-7 rounded-full bg-cyan-600 hover:bg-cyan-500 grid place-items-center cursor-pointer shadow-lg border-2 border-background" title="Change photo">
                    <Camera className="h-3.5 w-3.5 text-white" />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploadingAvatar}
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadAvatar(f); e.target.value = ""; }}
                    />
                  </label>
                </div>
                <div>
                  <div className="font-semibold text-lg">{profile?.display_name || "User"}</div>
                  <div className="text-sm text-muted-foreground">{profile?.email}</div>
                  <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                    <Calendar className="h-3 w-3" /> Member since {profile && (profile as any).created_at ? new Date((profile as any).created_at).toLocaleDateString() : "—"}
                  </div>
                  <div className="mt-2 flex gap-3 text-xs">
                    {uploadingAvatar && <span className="text-cyan-700">Uploading…</span>}
                    {avatarUrl && !uploadingAvatar && (
                      <button onClick={removeAvatar} className="text-red-600 hover:text-red-700">Remove photo</button>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <Label className="text-muted-foreground">Display name</Label>
                <Input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="mt-2 bg-card border-border text-foreground"
                />
              </div>
              <div>
                <Label className="text-muted-foreground">Email</Label>
                <Input value={profile?.email ?? ""} disabled className="mt-2 bg-card border-border text-muted-foreground" />
              </div>

              <div className="pt-4 border-t border-border flex flex-wrap gap-3">
                <Button onClick={saveProfile} disabled={savingProfile} className="bg-gradient-to-r from-cyan-500 to-blue-600">
                  {savingProfile ? "Saving…" : "Save changes"}
                </Button>
                <Button variant="outline" onClick={signOut} className="bg-transparent border-red-500/30 text-red-600 hover:bg-red-500/10 hover:text-red-700">
                  <LogOut className="h-4 w-4" /> Sign out
                </Button>
              </div>
            </Card>
          )}
        </main>
      </div>

      <Dialog open={!!viewReceipt} onOpenChange={(o) => !o && setViewReceipt(null)}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader>
            <DialogTitle className="capitalize">
              {(viewReceipt?.platform || "Receipt").replace(".", " ")} {viewReceipt?.method ? `· ${viewReceipt.method}` : ""}
            </DialogTitle>
            <DialogDescription>
              {viewReceipt ? new Date(viewReceipt.created_at).toLocaleString() : ""}
            </DialogDescription>
          </DialogHeader>
          {viewReceipt?.signedUrl ? (
            <img src={viewReceipt.signedUrl} alt="Generated receipt" className="w-full rounded-lg border border-border" />
          ) : (
            <div className="text-sm text-muted-foreground py-8 text-center">Preview unavailable.</div>
          )}
        </DialogContent>
      </Dialog>


      <BottomNav
        active={moreOpen ? "more" : (["credits", "mock", "profile", "notifications"].includes(tab) ? "more" : tab)}
        onChange={(id) => {
          if (id === "more") { setMoreOpen(true); return; }
          if (id === "support") { setSupportOpen(true); setMoreOpen(false); return; }
          setMoreOpen(false);
          setTab(id as Tab);
        }}
        items={[
          { id: "overview", label: "Overview", icon: LayoutDashboard },
          { id: "generate", label: "Generate", icon: Wand2 },
          { id: "history",  label: "History",  icon: History },
          { id: "support",  label: "Support",  icon: MessageCircle },
          { id: "more",     label: "More",     icon: MoreHorizontal },
        ]}
      />

      <SupportChatWidget open={supportOpen} onOpenChange={setSupportOpen} />





      {/* Mobile "More" sheet */}
      {moreOpen && (
        <div className="md:hidden fixed inset-0 z-50">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setMoreOpen(false)}
          />
          <div
            className="absolute bottom-0 inset-x-0 rounded-t-2xl border-t border-border bg-card p-4 pb-6 shadow-2xl"
            style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 1rem)" }}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="text-sm font-semibold text-foreground">Menu</div>
              <button
                onClick={() => setMoreOpen(false)}
                className="h-8 w-8 grid place-items-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Quick balance */}
            <div className="rounded-xl bg-gradient-to-br from-cyan-500/10 to-blue-600/10 border border-cyan-500/40 p-3 mb-3 flex items-center justify-between">
              <div>
                <div className="text-[11px] text-cyan-700 uppercase tracking-wider">Balance</div>
                <div className="text-xl font-bold text-cyan-800">{profile?.credits ?? 0} <span className="text-xs font-normal text-cyan-700">credits</span></div>
              </div>
              <div className="h-10 w-10 rounded-full overflow-hidden bg-gradient-to-br from-cyan-400 to-blue-600 grid place-items-center text-xs font-bold text-white">
                {avatarUrl ? <img src={avatarUrl} alt="Profile" className="h-full w-full object-cover" /> : initials}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {NAV.map((n) => {
                const Icon = n.icon;
                const active = tab === n.id;
                return (
                  <button
                    key={n.id}
                    onClick={() => {
                      if (n.id === "support") setSupportOpen(true);
                      else setTab(n.id);
                      setMoreOpen(false);
                    }}
                    className={`flex flex-col items-center justify-center gap-1.5 py-3 rounded-xl border text-xs font-medium transition ${
                      active
                        ? "bg-gradient-to-br from-cyan-500/20 to-blue-600/10 border-cyan-500/40 text-cyan-800"
                        : "bg-muted/60 border-border text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    {n.label}
                  </button>
                );
              })}
            </div>

            {isAdmin && (
              <Link
                to="/admin"
                onClick={() => setMoreOpen(false)}
                className="mt-3 flex items-center gap-2 w-full px-3 py-2.5 rounded-xl bg-muted/60 border border-border text-sm text-foreground hover:bg-muted"
              >
                <Shield className="h-4 w-4 text-cyan-700" /> Admin console
              </Link>
            )}

            <button
              onClick={() => { setMoreOpen(false); signOut(); }}
              className="mt-3 flex items-center justify-center gap-2 w-full px-3 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/40 text-sm text-rose-700 hover:bg-rose-500/20"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ icon, label, value, grad }: { icon: React.ReactNode; label: string; value: number; grad: string }) {
  return (
    <Card className="bg-card border-border p-3 sm:p-5">
      <div className="flex sm:items-start sm:justify-between flex-col sm:flex-row gap-2">
        <div className={`h-8 w-8 sm:h-10 sm:w-10 rounded-lg sm:rounded-xl bg-gradient-to-br ${grad} grid place-items-center text-white shadow-lg order-1 sm:order-2 [&_svg]:h-4 [&_svg]:w-4 sm:[&_svg]:h-5 sm:[&_svg]:w-5`}>
          {icon}
        </div>
        <div className="order-2 sm:order-1 min-w-0">
          <div className="text-[10px] sm:text-xs text-muted-foreground uppercase tracking-wider truncate">{label}</div>
          <div className="text-xl sm:text-3xl font-extrabold mt-1 sm:mt-2">{value}</div>
        </div>
      </div>
    </Card>
  );
}

function TxList({ txs, loading }: { txs: Tx[]; loading: boolean }) {
  if (loading) return <div className="text-sm text-muted-foreground">Loading…</div>;
  if (txs.length === 0) return <div className="text-sm text-muted-foreground">No activity yet.</div>;
  return (
    <ul className="divide-y divide-border">
      {txs.map((t) => {
        const neg = t.amount < 0;
        return (
          <li key={t.id} className="py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className={`h-9 w-9 rounded-lg grid place-items-center ${neg ? "bg-fuchsia-500/15 text-fuchsia-700" : "bg-emerald-500/15 text-emerald-700"}`}>
                {neg ? <Receipt className="h-4 w-4" /> : <Coins className="h-4 w-4" />}
              </div>
              <div className="min-w-0">
                <div className="text-sm truncate">{t.reason || (neg ? "Receipt generated" : "Credits added")}</div>
                <div className="text-xs text-muted-foreground">{new Date(t.created_at).toLocaleString()}</div>
              </div>
            </div>
            <div className={`text-sm font-semibold ${neg ? "text-fuchsia-700" : "text-emerald-700"}`}>
              {neg ? "" : "+"}{t.amount}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function GeneratorAccordion({
  receiptCost, beforeGenerate, userId, onReceiptSaved, activePage, onPageChange, flashEnabled,
}: {
  receiptCost: number;
  beforeGenerate: (platform?: string) => Promise<boolean>;
  userId?: string;
  onReceiptSaved?: () => void;
  activePage: GeneratorPage;
  onPageChange: (page: GeneratorPage) => void;
  flashEnabled: boolean;
}) {
  const sections: { id: "receipts" | "balance" | "history" | "tracking" | "flight"; title: string; icon: any; desc: string; node: React.ReactNode }[] = [
    {
      id: "receipts", title: "Receipts / Invoices", icon: Receipt,
      desc: `Generate transfer, deposit, withdrawal, invoice receipts. Costs ${receiptCost} credits each.`,
      node: <div className="bg-background text-foreground"><ReceiptGenerator beforeGenerate={beforeGenerate} userId={userId} onSaved={onReceiptSaved} /></div>,
    },
    {
      id: "balance", title: "Account Balance", icon: WalletIcon,
      desc: `Create a balance screenshot for any platform. Costs ${receiptCost} credits each.`,
      node: <div className="p-4 bg-muted/30"><BalanceGenerator beforeGenerate={beforeGenerate} /></div>,
    },
    {
      id: "history", title: "Transaction History", icon: ListOrdered,
      desc: `Build a custom activity / history screen. Costs ${receiptCost} credits each.`,
      node: <div className="p-4 bg-muted/30"><HistoryGenerator beforeGenerate={beforeGenerate} /></div>,
    },
    {
      id: "tracking", title: "Tracking Page", icon: Activity,
      desc: `Generate PayPal / Cash App payment tracking pages. Costs ${receiptCost} credits each.`,
      node: <div className="p-4 bg-muted/30"><TrackingGenerator beforeGenerate={beforeGenerate} /></div>,
    },
    {
      id: "flight", title: "Flight Ticket / Boarding Pass", icon: Plane,
      desc: `Create airline e-ticket receipts and boarding passes. Costs ${receiptCost} credits each.`,
      node: <div className="p-4 bg-muted/30"><FlightGenerator beforeGenerate={beforeGenerate} userId={userId} onSaved={onReceiptSaved} /></div>,
    },
  ];

  const tools = [
    ...sections.map((section) => ({ ...section, icon: section.icon })),
    { id: "messages" as const, title: "Email & SMS", icon: Mail, desc: "Compose a message and preview it on a phone." },
    ...(flashEnabled ? [{ id: "flash" as const, title: "For9nit Lab", icon: Zap, desc: "Claim practice tokens and transfer assets on enabled networks." }] : []),
  ];
  const selected = sections.find((section) => section.id === activePage);
  if (!activePage) {
    return (
      <section className="space-y-5">
        <div>
          <h2 className="text-2xl font-bold">Choose a generator</h2>
          <p className="mt-1 text-sm text-muted-foreground">Open one workspace at a time. Your other tools stay out of the way.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {tools.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onPageChange(tool.id)}
                className="group rounded-2xl border border-border bg-card p-5 text-left transition hover:-translate-y-0.5 hover:border-cyan-600/50 hover:shadow-lg"
              >
                <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl border border-cyan-600/30 bg-cyan-500/10 text-cyan-700 transition group-hover:bg-cyan-600 group-hover:text-white">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-foreground">{tool.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{tool.desc}</p>
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  if (!selected) return null;
  const Icon = selected.icon;
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl border border-cyan-600/30 bg-cyan-500/10 text-cyan-700">
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-2xl font-bold">{selected.title}</h2>
            <p className="text-sm text-muted-foreground">{selected.desc}</p>
          </div>
        </div>
        <Button type="button" variant="outline" onClick={() => onPageChange(null)}>Back to tools</Button>
      </div>
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        {selected.node}
      </div>
    </section>
  );
}
