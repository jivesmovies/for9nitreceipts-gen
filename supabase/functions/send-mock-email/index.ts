import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function generateDepositEmail(params: {
  platform: string;
  amount: number;
  senderDisplayName: string;
  senderEmail: string;
  recipientEmail: string;
  txDate: string;
  customMessage?: string;
}) {
  const { platform, amount, senderDisplayName, senderEmail, txDate, customMessage } = params;
  const safePlatform = escapeHtml(platform);
  const safeSender = escapeHtml(senderDisplayName || senderEmail || "Unknown");
  const safeDate = escapeHtml(txDate);
  const messageHtml = customMessage
    ? `<div style="white-space:pre-wrap;background:#f9fafb;border-radius:8px;padding:16px;margin-top:24px;color:#111827;">${escapeHtml(customMessage).replace(/\r?\n/g, "<br>")}</div>`
    : "";
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${safePlatform} Deposit Notification</title>
<style>
body { margin:0; padding:0; background:#f4f4f4; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
.container { max-width:480px; margin:0 auto; background:#fff; }
.header { background:#0d1117; padding:24px; text-align:center; }
.header img { height:40px; }
.header h1 { color:#fff; font-size:18px; margin:12px 0 0; }
.body { padding:24px; }
.alert { background:#e6f9ee; border-left:4px solid #22c55e; padding:16px; margin-bottom:24px; border-radius:0 8px 8px 0; }
.alert-title { color:#15803d; font-weight:700; font-size:16px; margin:0 0 4px; }
.alert-text { color:#166534; font-size:14px; margin:0; }
.detail { border-bottom:1px solid #f0f0f0; padding:12px 0; display:flex; justify-content:space-between; }
.detail:last-child { border-bottom:none; }
.label { color:#6b7280; font-size:14px; }
.value { color:#111827; font-size:14px; font-weight:600; }
.amount { font-size:28px; font-weight:800; color:#22c55e; text-align:center; margin:16px 0; }
.footer { background:#f9fafb; padding:16px 24px; text-align:center; font-size:12px; color:#9ca3af; }
</style>
</head>
<body>
<div class="container">
  <div class="header">
    <h1>${safePlatform}</h1>
  </div>
  <div class="body">
    <div class="alert">
      <p class="alert-title">Deposit Received</p>
      <p class="alert-text">You have received a new deposit.</p>
    </div>
    ${messageHtml}
    <div class="amount">+$${amount.toFixed(2)}</div>
    <div class="detail">
      <span class="label">From</span>
      <span class="value">${safeSender}</span>
    </div>
    <div class="detail">
      <span class="label">Date</span>
      <span class="value">${safeDate}</span>
    </div>
    <div class="detail">
      <span class="label">Status</span>
      <span class="value" style="color:#22c55e;">Completed</span>
    </div>
  </div>
  <div class="footer">
    This is a mock transaction notification sent via ${safePlatform}.<br>
    If you did not expect this, please disregard.
  </div>
</div>
</body>
</html>`;
}

function generateWithdrawEmail(params: {
  platform: string;
  amount: number;
  senderDisplayName: string;
  senderEmail: string;
  recipientEmail: string;
  txDate: string;
  customMessage?: string;
}) {
  const { platform, amount, senderDisplayName, senderEmail, txDate, customMessage } = params;
  const safePlatform = escapeHtml(platform);
  const safeSender = escapeHtml(senderDisplayName || senderEmail || "Unknown");
  const safeDate = escapeHtml(txDate);
  const messageHtml = customMessage
    ? `<div style="white-space:pre-wrap;background:#f9fafb;border-radius:8px;padding:16px;margin-top:24px;color:#111827;">${escapeHtml(customMessage).replace(/\r?\n/g, "<br>")}</div>`
    : "";
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${safePlatform} Withdrawal Notification</title>
<style>
body { margin:0; padding:0; background:#f4f4f4; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
.container { max-width:480px; margin:0 auto; background:#fff; }
.header { background:#0d1117; padding:24px; text-align:center; }
.header h1 { color:#fff; font-size:18px; margin:12px 0 0; }
.body { padding:24px; }
.alert { background:#fef2f2; border-left:4px solid #ef4444; padding:16px; margin-bottom:24px; border-radius:0 8px 8px 0; }
.alert-title { color:#b91c1c; font-weight:700; font-size:16px; margin:0 0 4px; }
.alert-text { color:#991b1b; font-size:14px; margin:0; }
.detail { border-bottom:1px solid #f0f0f0; padding:12px 0; display:flex; justify-content:space-between; }
.detail:last-child { border-bottom:none; }
.label { color:#6b7280; font-size:14px; }
.value { color:#111827; font-size:14px; font-weight:600; }
.amount { font-size:28px; font-weight:800; color:#ef4444; text-align:center; margin:16px 0; }
.footer { background:#f9fafb; padding:16px 24px; text-align:center; font-size:12px; color:#9ca3af; }
</style>
</head>
<body>
<div class="container">
  <div class="header">
    <h1>${safePlatform}</h1>
  </div>
  <div class="body">
    <div class="alert">
      <p class="alert-title">Withdrawal Sent</p>
      <p class="alert-text">A withdrawal has been processed from your account.</p>
    </div>
    ${messageHtml}
    <div class="amount">-$${amount.toFixed(2)}</div>
    <div class="detail">
      <span class="label">To</span>
      <span class="value">${safeSender}</span>
    </div>
    <div class="detail">
      <span class="label">Date</span>
      <span class="value">${safeDate}</span>
    </div>
    <div class="detail">
      <span class="label">Status</span>
      <span class="value" style="color:#ef4444;">Completed</span>
    </div>
  </div>
  <div class="footer">
    This is a mock transaction notification sent via ${safePlatform}.<br>
    If you did not expect this, please disregard.
  </div>
</div>
</body>
</html>`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });

  try {
    const auth = req.headers.get("Authorization");
    if (!auth) return new Response(JSON.stringify({ error: "Missing auth" }), { status: 401, headers: cors });

    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(url, anon, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: cors });

    const body = await req.json();
    const recipientEmail = typeof body.recipient_email === "string" ? body.recipient_email.trim() : "";
    const senderEmail = typeof body.sender_email === "string" ? body.sender_email.trim() : "";
    const senderDisplayName = typeof body.sender_display_name === "string" ? body.sender_display_name.trim() : "";
    const amount = Number(body.amount);
    const txType = body.tx_type;
    const platform = typeof body.platform === "string" && body.platform.trim() ? body.platform.trim() : "for9nit";
    const channel = body.channel ?? "email";
    const customMessage = typeof body.custom_message === "string" ? body.custom_message.trim() : "";

    if (channel !== "sms" && channel !== "email") {
      return new Response(JSON.stringify({ error: "Invalid delivery channel" }), { status: 400, headers: cors });
    }
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail);
    const phoneDigits = recipientEmail.replace(/\D/g, "");
    const validPhone = /^\+?[\d\s().-]{7,20}$/.test(recipientEmail) && phoneDigits.length >= 7 && phoneDigits.length <= 15;
    if ((channel === "email" && !validEmail) || (channel === "sms" && !validPhone)) {
      return new Response(JSON.stringify({ error: `Provide a valid ${channel === "email" ? "email address" : "phone number"}.` }), {
        status: 400,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }
    if (!recipientEmail || !Number.isFinite(amount) || amount <= 0 || !["deposit", "withdraw"].includes(txType)) {
      return new Response(JSON.stringify({ error: "Provide a recipient, a positive amount, and a valid transaction type." }), { status: 400, headers: cors });
    }
    if (body.custom_message != null && typeof body.custom_message !== "string") {
      return new Response(JSON.stringify({ error: "Invalid message" }), { status: 400, headers: cors });
    }
    if (customMessage.length > 1000) {
      return new Response(JSON.stringify({ error: "Message must be 1000 characters or fewer." }), { status: 400, headers: cors });
    }
    if (!/^[a-zA-Z0-9 ._-]{1,50}$/.test(platform)) {
      return new Response(JSON.stringify({ error: "Invalid platform name" }), { status: 400, headers: cors });
    }

    const { data: allowed, error: accessError } = await userClient.rpc("can_generate_platform", { _platform: channel });
    if (accessError) {
      return new Response(JSON.stringify({ error: accessError.message }), { status: 500, headers: cors });
    }
    if (!allowed) {
      return new Response(JSON.stringify({ error: "Not available at the moment. Contact admin." }), { status: 403, headers: cors });
    }
    const admin = createClient(url, service);
    const { data: costSetting, error: settingsError } = await admin
      .from("app_settings")
      .select("value")
      .eq("key", "mock_send_cost_credits")
      .maybeSingle();
    if (settingsError) throw settingsError;
    const rawCost = costSetting?.value;
    const sendCost = rawCost == null
      ? 0
      : typeof rawCost === "number"
        ? rawCost
        : typeof rawCost === "string" && rawCost.trim()
          ? Number(rawCost)
          : Number.NaN;
    if (!Number.isSafeInteger(sendCost) || sendCost < 0) {
      throw new Error("The configured mock-send credit cost is invalid.");
    }

    const txDate = new Date().toLocaleString("en-US", {
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    const emailHtml = txType === "deposit"
      ? generateDepositEmail({ platform, amount, senderDisplayName, senderEmail, recipientEmail, txDate, customMessage })
      : generateWithdrawEmail({ platform, amount, senderDisplayName, senderEmail, recipientEmail, txDate, customMessage });

    const { data: record, error: insertErr } = await admin
      .from("mock_transactions")
      .insert({
        user_id: user.id,
        recipient_email: recipientEmail,
        sender_email: senderEmail || null,
        sender_display_name: senderDisplayName || null,
        amount,
        tx_type: txType,
        platform,
        channel,
        message: customMessage || null,
        status: "pending",
      })
      .select("id")
      .single();

    if (insertErr) throw insertErr;

    if (sendCost > 0) {
      const { error: spendError } = await userClient.rpc("spend_platform_credits", {
        _platform: channel,
        _amount: sendCost,
      });
      if (spendError) {
        const { error: cleanupError } = await admin
          .from("mock_transactions")
          .delete()
          .eq("id", record.id)
          .eq("user_id", user.id);
        if (cleanupError) console.error("Failed to remove an uncharged mock transaction", cleanupError);
        return new Response(JSON.stringify({ error: spendError.message }), {
          status: 402,
          headers: { ...cors, "Content-Type": "application/json" },
        });
      }
    }

    let emailSent = false;
    const resendKey = Deno.env.get("RESEND_API_KEY");
    const sendgridKey = Deno.env.get("SENDGRID_API_KEY");
    const platformDomain = platform.toLowerCase().replace(/[^a-z0-9.-]/g, "") || "for9nit";
    const fromEmail = Deno.env.get("EMAIL_FROM") || `noreply@${platformDomain}.com`;
    let deliveryError = channel === "sms"
      ? "SMS provider is not configured."
      : !resendKey && !sendgridKey
        ? "Email provider is not configured."
        : null;

    if (channel === "email" && resendKey) {
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: fromEmail,
            to: recipientEmail,
            subject: `${platform} — ${txType === "deposit" ? "Deposit Received" : "Withdrawal Sent"}`,
            html: emailHtml,
          }),
        });
        if (res.ok) emailSent = true;
        else deliveryError = `Email provider returned HTTP ${res.status}.`;
      } catch (error) {
        console.error("Mock email delivery failed", error);
        deliveryError = "Email provider request failed.";
      }
    } else if (channel === "email" && sendgridKey) {
      try {
        const res = await fetch("https://api.sendgrid.com/v3/mail/send", {
          method: "POST",
          headers: { Authorization: `Bearer ${sendgridKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            personalizations: [{ to: [{ email: recipientEmail }] }],
            from: { email: fromEmail },
            subject: `${platform} — ${txType === "deposit" ? "Deposit Received" : "Withdrawal Sent"}`,
            content: [{ type: "text/html", value: emailHtml }],
          }),
        });
        if (res.ok) emailSent = true;
        else deliveryError = `Email provider returned HTTP ${res.status}.`;
      } catch (error) {
        console.error("Mock email delivery failed", error);
        deliveryError = "Email provider request failed.";
      }
    }

    const deliveryMessage = channel === "sms"
      ? "SMS saved. Connect a phone provider to deliver it."
      : emailSent
        ? "Mock transaction email sent successfully."
        : deliveryError === "Email provider is not configured."
          ? "Mock transaction saved. Configure an email provider to deliver it."
          : "Email delivery failed. The request remains in transaction history.";
    const { error: updateError } = await admin
      .from("mock_transactions")
      .update({
        status: emailSent ? "sent" : "pending",
        sent_at: emailSent ? new Date().toISOString() : null,
        error_message: emailSent ? null : deliveryError,
      })
      .eq("id", record.id);
    if (updateError) console.error("Failed to update mock transaction delivery status", updateError);

    return new Response(
      JSON.stringify({
        ok: true,
        id: record.id,
        status: emailSent ? "sent" : "pending",
        preview_html: channel === "email" ? emailHtml : undefined,
        message: updateError ? `${deliveryMessage} Delivery status could not be refreshed.` : deliveryMessage,
      }),
      { headers: { ...cors, "Content-Type": "application/json" } }
    );
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
  }
});
