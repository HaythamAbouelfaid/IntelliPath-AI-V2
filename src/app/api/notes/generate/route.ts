export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/supabase/server";
import { openai } from "@/lib/openai";
import { buildNotesPrompt } from "@/lib/prompts/notes";
import { getDateKey, getResetAtISO } from "@/lib/usage";

const BodySchema = z.object({
  conversationId: z.string().uuid(),
  videoId: z.string().min(5),
  goal: z.string().min(2),
  keyword: z.string().min(2),
});

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = BodySchema.parse(await req.json());

  // 1) Cache check
  const { data: existing } = await supabase
    .from("video_notes")
    .select("notes_markdown, transcript_text, transcript_source")
    .eq("conversation_id", body.conversationId)
    .eq("youtube_video_id", body.videoId)
    .maybeSingle();

  if (existing?.notes_markdown) {
    return NextResponse.json({
      notesMarkdown: existing.notes_markdown,
      transcriptSource: existing.transcript_source,
      used: null,
      limit: null,
      resetAt: null,
      cached: true,
    });
  }

  // 2) Subscription check
  const { data: sub } = await supabase
    .from("subscriptions")
    .select("status")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const isPremium = sub?.status === "active" || sub?.status === "trialing";

  // 3) Free limit check
  const limit = 5;
  const dateKey = getDateKey();

  if (!isPremium) {
    const { data: usageRow } = await supabase
      .from("daily_usage")
      .select("summaries_used")
      .eq("user_id", user.id)
      .eq("date_key", dateKey)
      .maybeSingle();

    const used = usageRow?.summaries_used || 0;

    if (used >= limit) {
      return NextResponse.json(
        {
          error: "DAILY_LIMIT_REACHED",
          used,
          limit,
          resetAt: getResetAtISO(),
        },
        { status: 429 }
      );
    }
  }

  // 4) Get transcript (from DB first, else YouTube captions)
  let transcript = existing?.transcript_text || "";
  let transcriptSource = existing?.transcript_source || "";

  if (!transcript) {
    const res = await fetch(`${process.env.NEXT_PUBLIC_SITE_URL}/api/transcript/get`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ videoId: body.videoId }),
    });
    const data = await res.json();

    if (data.source === "unavailable") {
      return NextResponse.json(
        { error: "TRANSCRIPT_UNAVAILABLE", source: "unavailable" },
        { status: 409 }
      );
    }

    transcript = data.transcript;
    transcriptSource = data.source;
  }

  // 5) Call OpenAI
  const model = isPremium ? "gpt-4o" : "gpt-4o-mini";

  const prompt = buildNotesPrompt({
    transcript,
    goal: body.goal,
    keyword: body.keyword,
  });

  const completion = await openai.chat.completions.create({
    model,
    messages: [
      { role: "system", content: "You are a precise note-taking assistant." },
      { role: "user", content: prompt },
    ],
    temperature: 0.3,
  });

  const notesMarkdown = completion.choices?.[0]?.message?.content?.trim() || "";

  if (!notesMarkdown) {
    return NextResponse.json({ error: "EMPTY_NOTES" }, { status: 500 });
  }

  // 6) Save notes
  await supabase.from("video_notes").upsert(
    {
      conversation_id: body.conversationId,
      youtube_video_id: body.videoId,
      transcript_source: transcriptSource || "youtube",
      transcript_text: transcript,
      notes_markdown: notesMarkdown,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "conversation_id,youtube_video_id" }
  );

  // 7) Increment usage for free users
  if (!isPremium) {
    const { data: usageRow } = await supabase
      .from("daily_usage")
      .select("summaries_used")
      .eq("user_id", user.id)
      .eq("date_key", dateKey)
      .maybeSingle();

    if (!usageRow) {
      await supabase.from("daily_usage").insert({
        user_id: user.id,
        date_key: dateKey,
        summaries_used: 1,
      });
    } else {
      await supabase
        .from("daily_usage")
        .update({ summaries_used: usageRow.summaries_used + 1 })
        .eq("user_id", user.id)
        .eq("date_key", dateKey);
    }
  }

  // 8) Return usage state
  let usedAfter = null;
  if (!isPremium) {
    const { data: usageAfter } = await supabase
      .from("daily_usage")
      .select("summaries_used")
      .eq("user_id", user.id)
      .eq("date_key", dateKey)
      .maybeSingle();
    usedAfter = usageAfter?.summaries_used || 0;
  }

  return NextResponse.json({
    notesMarkdown,
    transcriptSource: transcriptSource || "youtube",
    used: isPremium ? null : usedAfter,
    limit: isPremium ? null : limit,
    resetAt: isPremium ? null : getResetAtISO(),
    cached: false,
  });
}
