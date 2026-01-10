export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { openai } from "@/lib/openai";
import { createClient } from "@/supabase/server";

export async function POST(req: Request) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const form = await req.formData();
  const audio = form.get("audio");
  const videoId = String(form.get("videoId") || "");
  const conversationId = String(form.get("conversationId") || "");

  if (!audio || !(audio instanceof File)) {
    return NextResponse.json({ error: "Missing audio file" }, { status: 400 });
  }
  if (!videoId || !conversationId) {
    return NextResponse.json({ error: "Missing videoId or conversationId" }, { status: 400 });
  }

  // Convert File to a format OpenAI SDK accepts
  const arrayBuffer = await audio.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // @ts-ignore
  const fileForOpenAI = new File([buffer], audio.name, { type: audio.type });

  const transcription = await openai.audio.transcriptions.create({
    model: "whisper-1",
    file: fileForOpenAI,
  });

  const transcript = transcription.text?.trim() || "";

  if (!transcript) {
    return NextResponse.json({ error: "Transcription returned empty text" }, { status: 500 });
  }

  // Save transcript to video_notes (upsert)
  await supabase.from("video_notes").upsert(
    {
      conversation_id: conversationId,
      youtube_video_id: videoId,
      transcript_source: "whisper",
      transcript_text: transcript,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "conversation_id,youtube_video_id" }
  );

  return NextResponse.json({ source: "whisper", transcript });
}
