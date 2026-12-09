import "server-only";

/**
 * WhatsApp Business Cloud API (Meta). Business-initiated messages must use a
 * pre-approved template. Without credentials we run in dev mode: nothing is
 * sent, the message is logged as "skipped".
 * Docs: https://developers.facebook.com/docs/whatsapp/cloud-api/guides/send-message-templates
 */
export type SendResult =
  | { status: "sent"; providerMessageId: string }
  | { status: "skipped"; error: string }
  | { status: "failed"; error: string };

export function whatsappConfigured() {
  return Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}

export async function sendWhatsAppTemplate(input: {
  to: string; // E.164
  template: string;
  language?: string;
  bodyParams: string[];
}): Promise<SendResult> {
  if (!whatsappConfigured()) {
    console.info(`[whatsapp:dev] → ${input.to} ${input.template}`, input.bodyParams);
    return { status: "skipped", error: "WhatsApp not configured (dev mode)" };
  }
  const version = process.env.WHATSAPP_API_VERSION ?? "v23.0";
  try {
    const res = await fetch(`https://graph.facebook.com/${version}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: input.to.replace(/^\+/, ""),
        type: "template",
        template: {
          name: input.template,
          language: { code: input.language ?? "en" },
          components: [{ type: "body", parameters: input.bodyParams.map((text) => ({ type: "text", text })) }],
        },
      }),
      cache: "no-store",
    });
    const body = await res.json();
    if (!res.ok) return { status: "failed", error: body?.error?.message ?? res.statusText };
    return { status: "sent", providerMessageId: body?.messages?.[0]?.id ?? "" };
  } catch (e) {
    return { status: "failed", error: e instanceof Error ? e.message : String(e) };
  }
}
