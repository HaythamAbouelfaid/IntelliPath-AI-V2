export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/supabase/server";
import { openai } from "@/lib/openai";
import { buildChatSystemPrompt } from "@/lib/prompts/chat";

const BodySchema = z.object({
  conversationId: z.string().uuid(),
  message: z.string().min(1),
  videoId: z.string().min(5).optional(),
});

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = BodySchema.parse(await req.json());

  const { data: convo } = await supabase
    .from("conversations")
    .select("goal, keyword")
    .eq("id", body.conversationId)
    .maybeSingle();

  const goal = convo?.goal || "";
  const keyword = convo?.keyword || "";

  const { data: settings } = await supabase
    .from("user_settings")
    .select("ai_personality")
    .eq("user_id", user.id)
    .maybeSingle();

  const personality = settings?.ai_personality || "mentor";

  // Load last 12 messages for context
  const { data: msgs } = await supabase
    .from("conversation_messages")
    .select("role, content")
    .eq("conversation_id", body.conversationId)
    .order("created_at", { ascending: true })
    .limit(12);

  // Optional video context
  let videoContext = "";
  if (body.videoId) {
    const { data: notes } = await supabase
      .from("video_notes")
      .select("transcript_text, notes_markdown")
      .eq("conversation_id", body.conversationId)
      .eq("youtube_video_id", body.videoId)
      .maybeSingle();

    if (notes?.notes_markdown) {
      videoContext += `\n\nNOTES:\n${notes.notes_markdown}\n`;
    } else if (notes?.transcript_text) {
      videoContext += `\n\nTRANSCRIPT:\n${notes.transcript_text}\n`;
    }
  }

  // Save user message
  await supabase.from("conversation_messages").insert({
    conversation_id: body.conversationId,
    role: "user",
    content: body.message,
  });

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content: buildChatSystemPrompt({ goal, keyword, personality }) + videoContext,
      },
      ...(msgs || []).map((m: any) => ({ role: m.role, content: m.content })),
      { role: "user", content: body.message },
    ],
    temperature: 0.4,
  });

  const reply = completion.choices?.[0]?.message?.content?.trim() || "";

  if (!reply) return NextResponse.json({ error: "EMPTY_REPLY" }, { status: 500 });

  // Save assistant reply
  await supabase.from("conversation_messages").insert({
    conversation_id: body.conversationId,
    role: "assistant",
    content: reply,
  });

  return NextResponse.json({ reply });
}
