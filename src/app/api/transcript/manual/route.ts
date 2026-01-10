export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/supabase/server";

const BodySchema = z.object({
  conversationId: z.string().uuid(),
  videoId: z.string().min(5),
  transcript: z.string().min(50),
});

export async function POST(req: Request) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = BodySchema.parse(await req.json());

  await supabase.from("video_notes").upsert(
    {
      conversation_id: body.conversationId,
      youtube_video_id: body.videoId,
      transcript_source: "manual",
      transcript_text: body.transcript,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "conversation_id,youtube_video_id" }
  );

  return NextResponse.json({ source: "manual", transcript: body.transcript });
}
