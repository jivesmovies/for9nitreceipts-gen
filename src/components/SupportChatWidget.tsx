import { useCallback, useEffect, useRef, useState } from "react";
import { X, Send, Paperclip, Check, CheckCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

interface Msg {
  id: string;
  user_id: string;
  sender_id: string;
  is_admin: boolean;
  body: string;
  read: boolean;
  created_at: string;
  attachment_url?: string | null;
}

interface SupportChatWidgetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const SupportChatWidget = ({ open, onOpenChange }: SupportChatWidgetProps) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const userId = user?.id;
  const [messages, setMessages] = useState<Msg[]>([]);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const { data, error } = await supabase
        .from("support_messages")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: true });
      if (error) {
        toast({ title: "Could not load support messages", description: error.message, variant: "destructive" });
        return;
      }
      const msgs = (data as Msg[]) ?? [];
      setMessages(msgs);
    } catch (error) {
      toast({
        title: "Could not load support messages",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      });
    }
  }, [toast, userId]);

  const markRead = useCallback(async () => {
    if (!userId) return;
    try {
      const { error } = await supabase
        .from("support_messages")
        .update({ read: true })
        .eq("user_id", userId)
        .eq("is_admin", true)
        .eq("read", false);
      if (error) toast({ title: "Could not mark messages as read", description: error.message, variant: "destructive" });
    } catch (error) {
      toast({
        title: "Could not mark messages as read",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      });
    }
  }, [toast, userId]);

  useEffect(() => {
    if (!userId) return;
    load();
    const ch = supabase
      .channel(`support-${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "support_messages", filter: `user_id=eq.${userId}` },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const m = payload.new as Msg;
            setMessages((prev) => (prev.some((p) => p.id === m.id) ? prev : [...prev, m]));
            if (m.is_admin) {
              if (open) {
                supabase.from("support_messages").update({ read: true }).eq("id", m.id).then(({ error }) => {
                  if (error) toast({ title: "Could not mark message as read", description: error.message, variant: "destructive" });
                }, (error: unknown) => {
                  toast({
                    title: "Could not mark message as read",
                    description: error instanceof Error ? error.message : "Please try again.",
                    variant: "destructive",
                  });
                });
              }
            }
          } else if (payload.eventType === "UPDATE") {
            const m = payload.new as Msg;
            setMessages((prev) => prev.map((p) => (p.id === m.id ? { ...p, ...m } : p)));
          }
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [userId, open, load, toast]);

  useEffect(() => {
    if (open) {
      markRead();
      setTimeout(() => scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight), 50);
    }
  }, [open, messages.length, markRead]);

  const sendMessage = async (text: string, attachment_url?: string) => {
    if (!user) return false;
    try {
      const { error } = await supabase.from("support_messages").insert({
        user_id: user.id,
        sender_id: user.id,
        is_admin: false,
        body: text,
        attachment_url: attachment_url ?? null,
      });
      if (error) {
        toast({ title: "Failed to send", description: error.message, variant: "destructive" });
        return false;
      }
      return true;
    } catch (error) {
      toast({
        title: "Failed to send",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      });
      return false;
    }
  };

  const send = async () => {
    if (!user || !body.trim() || sending) return;
    setSending(true);
    const text = body.trim();
    try {
      if (await sendMessage(text)) setBody("");
    } finally {
      setSending(false);
    }
  };

  const onPickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid file", description: "Please choose an image.", variant: "destructive" });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "Image too large", description: "Max 5MB", variant: "destructive" });
      return;
    }
    setUploading(true);
    const path = `${user.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.\-_]/g, "_")}`;
    let uploaded = false;
    try {
      const { error: upErr } = await supabase.storage.from("chat-attachments").upload(path, file);
      if (upErr) throw upErr;
      uploaded = true;
      const { data: pub } = supabase.storage.from("chat-attachments").getPublicUrl(path);
      if (await sendMessage(body.trim() || "Photo", pub.publicUrl)) {
        setBody("");
      } else {
        const { error: cleanupError } = await supabase.storage.from("chat-attachments").remove([path]);
        if (cleanupError) console.error("Failed to remove an unsent chat attachment", cleanupError);
      }
    } catch (error) {
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      });
      if (uploaded) {
        const { error: cleanupError } = await supabase.storage.from("chat-attachments").remove([path]);
        if (cleanupError) console.error("Failed to remove an unsent chat attachment", cleanupError);
      }
    } finally {
      setUploading(false);
    }
  };

  if (!user) return null;

  const myMessages = messages.filter((m) => !m.is_admin);
  const lastSeenMine = [...myMessages].reverse().find((m) => m.read);

  return (
    <>
      {open && (
        <div className="fixed bottom-24 right-4 md:bottom-6 md:right-6 z-50 w-[calc(100vw-2rem)] max-w-sm h-[70vh] max-h-[560px] rounded-2xl bg-card border border-border shadow-2xl flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-cyan-500 to-cyan-400 text-white">
            <div>
              <div className="font-semibold text-sm">Support Chat</div>
              <div className="text-[11px] opacity-90">We typically reply within a few hours</div>
            </div>
            <button onClick={() => onOpenChange(false)} aria-label="Close chat" className="rounded-full p-1 hover:bg-white/20">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-2 bg-muted/30">
            {messages.length === 0 && (
              <div className="text-center text-sm text-muted-foreground mt-8 px-4">
                Hi! Send us a message and our team will get back to you shortly.
              </div>
            )}
            {messages.map((m) => {
              const isMine = !m.is_admin;
              return (
                <div key={m.id} className={`flex ${m.is_admin ? "justify-start" : "justify-end"}`}>
                  <div
                    className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${
                      m.is_admin
                        ? "bg-card border border-border rounded-bl-sm text-foreground"
                        : "bg-cyan-500 text-white rounded-br-sm"
                    }`}
                  >
                    {m.attachment_url && (
                      <a href={m.attachment_url} target="_blank" rel="noreferrer">
                        <img
                          src={m.attachment_url}
                          alt="attachment"
                          className="rounded-lg mb-1 max-h-48 object-cover"
                        />
                      </a>
                    )}
                    {m.body && <div className="whitespace-pre-wrap break-words">{m.body}</div>}
                    <div
                      className={`flex items-center gap-1 text-[10px] mt-1 ${
                        m.is_admin ? "text-muted-foreground" : "opacity-80 justify-end"
                      }`}
                    >
                      <span>
                        {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                      {isMine && lastSeenMine && m.id === lastSeenMine.id && (
                        <span className="flex items-center gap-0.5 ml-1">
                          <CheckCheck className="h-3 w-3" /> Seen
                        </span>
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

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="flex items-center gap-2 p-2 border-t border-border bg-background"
          >
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPickFile} />
            <Button
              type="button"
              size="icon"
              variant="ghost"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              aria-label="Attach photo"
            >
              <Paperclip className="h-4 w-4" />
            </Button>
            <Input
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={uploading ? "Uploading…" : "Type a message…"}
              maxLength={1000}
              className="flex-1 text-foreground placeholder:text-muted-foreground"
            />
            <Button
              type="submit"
              size="icon"
              disabled={(!body.trim() && !uploading) || sending}
              className="bg-cyan-500 hover:bg-cyan-400"
            >
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </div>
      )}
    </>
  );
};
