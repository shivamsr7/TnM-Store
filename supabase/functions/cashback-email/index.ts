// Supabase Edge Function: process-cashback-credited-emails
// Deploy as: supabase/functions/process-cashback-credited-emails/index.ts
// Invoke after admin_process_order_cashback_credits, and/or schedule it
// periodically to retry failed/pending outbox records.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")!;
const CASHBACK_CRON_SECRET = Deno.env.get("CASHBACK_CRON_SECRET")!;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function moneyFromPaise(paise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(paise / 100);
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  })[char]!);
}

async function sendThroughResend(to: string, subject: string, html: string, idempotencyKey: string) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "User-Agent": "TnM-Jewels-Cashback-Email-Worker",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({
      from: "T&M Jewels <orders@tnmonline.in>",
      to: [to],
      subject,
      html,
    }),
  });

  const responseBody = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(`Resend API failed (${response.status}): ${JSON.stringify(responseBody)}`);
  }
  return responseBody;
}

function cashbackEmailHtml({
  customerName,
  orderNumber,
  amount,
  newBalance,
}: {
  customerName: string;
  orderNumber: string;
  amount: number;
  newBalance: number | null;
}) {
  const safeName = escapeHtml(customerName || "there");
  const safeOrder = escapeHtml(orderNumber || "—");
  const amountText = moneyFromPaise(amount);
  const balanceText = newBalance === null ? null : moneyFromPaise(newBalance);

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px 12px;background:#f7f5f1;font-family:Arial,Helvetica,sans-serif;color:#29251f;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #eee8df;border-radius:16px;overflow:hidden;">
    <div style="padding:28px 24px;text-align:center;background:#211d19;color:#ffffff;">
      <div style="font-size:22px;font-weight:700;letter-spacing:1px;">T&amp;M JEWELS</div>
      <div style="margin-top:8px;font-size:12px;letter-spacing:2px;color:#d9c5a2;">A LITTLE REWARD, JUST FOR YOU</div>
    </div>
    <div style="padding:32px 26px;">
      <p style="margin:0 0 14px;font-size:16px;">Hi ${safeName},</p>
      <h1 style="margin:0 0 12px;font-size:25px;line-height:1.3;color:#30271e;">Your cashback is now in your wallet!</h1>
      <p style="margin:0;color:#6f675e;font-size:14px;line-height:1.7;">The cashback for your order has been successfully credited to your T&amp;M Jewels Main Wallet.</p>
      <div style="margin:24px 0;padding:22px;border:1px solid #eadcc5;border-radius:12px;background:#fbf8f2;text-align:center;">
        <div style="font-size:12px;letter-spacing:1px;color:#8a7558;text-transform:uppercase;">Cashback credited</div>
        <div style="margin-top:8px;font-size:34px;font-weight:700;color:#7a5b2d;">${amountText}</div>
        <div style="margin-top:12px;font-size:12px;color:#81786e;">Order ${safeOrder}</div>
      </div>
      ${balanceText ? `<p style="margin:0 0 18px;font-size:14px;color:#514a42;">Your Main Wallet balance is now <strong>${balanceText}</strong>.</p>` : ""}
      <p style="margin:0;font-size:13px;line-height:1.7;color:#777067;">You can view your wallet balance and transaction history by signing in to your T&amp;M Jewels account.</p>
    </div>
    <div style="padding:18px 24px;text-align:center;border-top:1px solid #eeeae4;color:#8a837c;font-size:11px;line-height:18px;">Thank you for shopping with T&amp;M Jewels.<br><span style="color:#aaa39c;">T&amp;M Jewels</span></div>
  </div>
</body></html>`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // Only the scheduled worker with the dedicated cron secret may invoke this function.
  // The service-role key remains server-side for Supabase database access only.
  const providedCronSecret = req.headers.get("x-cashback-cron-secret");
  if (!CASHBACK_CRON_SECRET || !providedCronSecret || providedCronSecret !== CASHBACK_CRON_SECRET) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const result = { checked: 0, sent: 0, skipped: 0, failed: 0 };

  try {
    const { data: queued, error: queueError } = await supabase
      .from("cashback_email_outbox")
      .select("id, order_cashback_id, order_id, customer_id")
      .in("status", ["pending", "failed"])
      .lt("attempts", 10)
      .order("created_at", { ascending: true })
      .limit(50);

    if (queueError) throw queueError;

    for (const item of queued ?? []) {
      result.checked += 1;

      // Atomic conditional claim: only one concurrent worker can own this row.
      const { data: claimed, error: claimError } = await supabase
        .from("cashback_email_outbox")
        .update({ status: "processing", attempts: (await getAttempts(item.id)) + 1, updated_at: new Date().toISOString(), last_error: null })
        .eq("id", item.id)
        .in("status", ["pending", "failed"])
        .select("id")
        .maybeSingle();

      if (claimError) throw claimError;
      if (!claimed) {
        result.skipped += 1;
        continue;
      }

      try {
        const [{ data: order, error: orderError }, { data: cashback, error: cashbackError }] = await Promise.all([
          supabase.from("orders").select("order_number, customer_name, customer_email").eq("id", item.order_id).single(),
          supabase.from("order_cashback").select("status, credited_amount_paise, wallet_transaction_id").eq("id", item.order_cashback_id).single(),
        ]);
        if (orderError) throw orderError;
        if (cashbackError) throw cashbackError;
        if (!order || cashback?.status !== "credited" || !(cashback.credited_amount_paise > 0)) {
          throw new Error("Order or credited cashback details are unavailable");
        }

        const recipient = order.customer_email?.trim();
        if (!recipient) throw new Error("Order customer_email is missing");

        let newBalance: number | null = null;
        if (cashback.wallet_transaction_id) {
          const { data: transaction, error: transactionError } = await supabase
            .from("wallet_transactions")
            .select("balance_after_paise")
            .eq("id", cashback.wallet_transaction_id)
            .maybeSingle();
          if (transactionError) throw transactionError;
          newBalance = transaction?.balance_after_paise ?? null;
        }

        const html = cashbackEmailHtml({
          customerName: order.customer_name ?? "there",
          orderNumber: order.order_number ?? "",
          amount: cashback.credited_amount_paise,
          newBalance,
        });
        const providerResponse = await sendThroughResend(
          recipient,
          `Your ${moneyFromPaise(cashback.credited_amount_paise)} cashback has been credited! | T&M Jewels`,
          html,
          `cashback-credited-${item.order_cashback_id}`,
        );

        const { error: sentError } = await supabase
          .from("cashback_email_outbox")
          .update({ status: "sent", sent_at: new Date().toISOString(), provider_response: providerResponse, updated_at: new Date().toISOString(), last_error: null })
          .eq("id", item.id)
          .eq("status", "processing");
        if (sentError) throw sentError;
        result.sent += 1;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error("Cashback credited email failed", { outboxId: item.id, error: message });
        await supabase.from("cashback_email_outbox").update({ status: "failed", last_error: message.slice(0, 2000), updated_at: new Date().toISOString() }).eq("id", item.id).eq("status", "processing");
        result.failed += 1;
      }
    }

    return new Response(JSON.stringify({ success: true, ...result }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Cashback email worker failed:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : String(error), ...result }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

async function getAttempts(id: string): Promise<number> {
  const { data, error } = await supabase
    .from("cashback_email_outbox")
    .select("attempts")
    .eq("id", id)
    .single();
  if (error) throw error;
  return data?.attempts ?? 0;
}
