import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

function b64(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes));
}
function fromB64(value: string) {
  return Uint8Array.from(atob(value), c => c.charCodeAt(0));
}
async function getAesKey() {
  const raw = Deno.env.get("TRACE_CHAT_ENCRYPTION_KEY");
  if (!raw) throw new Error("TRACE_CHAT_ENCRYPTION_KEY is not configured");
  const bytes = fromB64(raw);
  if (bytes.length !== 32) throw new Error("TRACE_CHAT_ENCRYPTION_KEY must be 32 bytes encoded as base64");
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
}
async function encryptMessage(plain: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await getAesKey();
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(plain));
  return { ciphertext: b64(new Uint8Array(encrypted)), iv: b64(iv) };
}
async function decryptMessage(ciphertext: string, iv: string) {
  const key = await getAesKey();
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(iv) }, key, fromB64(ciphertext));
  return new TextDecoder().decode(plain);
}

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Authentication required" }, 401);

    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const authClient = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } } });
    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !authData.user) return json({ error: "Invalid session" }, 401);
    const userId = authData.user.id;
    const db = createClient(url, serviceKey);

    const body = await req.json();
    if (body.action === "open") {
      const missingId = String(body.missingPostId ?? "");
      const foundId = String(body.foundPostId ?? "");
      if (!missingId || !foundId || missingId === foundId) return json({ error: "Invalid report pair" }, 400);
      const { data: pair, error: pairError } = await db.from("posts")
        .select("id,user_id,post_type,status")
        .in("id", [missingId, foundId]);
      if (pairError || !pair || pair.length !== 2) return json({ error: "Reports not found" }, 404);
      const missing = pair.find(p => p.id === missingId);
      const found = pair.find(p => p.id === foundId);
      if (!missing || !found || missing.post_type !== "MISSING" || found.post_type !== "FOUND" ||
          missing.status !== "ACTIVE" || found.status !== "ACTIVE" ||
          missing.user_id === found.user_id ||
          (userId !== missing.user_id && userId !== found.user_id)) {
        return json({ error: "You are not allowed to open this reporter chat" }, 403);
      }
      const row = {
        missing_post_id: missing.id, found_post_id: found.id,
        missing_reporter_id: missing.user_id, found_reporter_id: found.user_id
      };
      const { data: chat, error } = await db.from("trace_chats").upsert(row, {
        onConflict: "missing_post_id,found_post_id", ignoreDuplicates: true
      }).select("id").maybeSingle();
      if (error) return json({ error: error.message }, 500);
      let chatId = chat?.id;
      if (!chatId) {
        const { data: existing, error: readError } = await db.from("trace_chats")
          .select("id").eq("missing_post_id", missingId).eq("found_post_id", foundId).single();
        if (readError) return json({ error: readError.message }, 500);
        chatId = existing.id;
      }
      return json({ chatId });
    }

    const chatId = String(body.chatId ?? "");
    const { data: chat, error: chatError } = await db.from("trace_chats")
      .select("id,missing_reporter_id,found_reporter_id")
      .eq("id", chatId).single();
    if (chatError || !chat || (userId !== chat.missing_reporter_id && userId !== chat.found_reporter_id)) {
      return json({ error: "Chat not found or access denied" }, 403);
    }

    if (body.action === "list") {
      const { data: rows, error } = await db.from("trace_chat_messages")
        .select("id,sender_id,ciphertext,iv,created_at").eq("chat_id", chatId)
        .order("created_at", { ascending: true }).limit(300);
      if (error) return json({ error: error.message }, 500);
      const messages = [];
      for (const row of rows ?? []) {
        try {
          messages.push({ id: row.id, senderId: row.sender_id, text: await decryptMessage(row.ciphertext, row.iv), createdAt: row.created_at });
        } catch {
          return json({ error: "A stored message could not be decrypted. Check the configured chat key." }, 500);
        }
      }
      return json({ messages });
    }

    if (body.action === "send") {
      const message = String(body.message ?? "").trim();
      if (!message || message.length > 4000) return json({ error: "Message must contain 1–4000 characters" }, 400);
      const encrypted = await encryptMessage(message);
      const { error } = await db.from("trace_chat_messages").insert({
        chat_id: chatId, sender_id: userId, ciphertext: encrypted.ciphertext, iv: encrypted.iv
      });
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }
    return json({ error: "Unknown action" }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Unexpected error" }, 500);
  }
});
