export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { YoutubeTranscript } from "youtube-transcript";
import { z } from "zod";

const BodySchema = z.object({
  videoId: z.string().min(5),
});

export async function POST(req: Request) {
  try {
    const body = BodySchema.parse(await req.json());

    try {
      const transcriptItems = await YoutubeTranscript.fetchTranscript(body.videoId);
      const transcript = transcriptItems.map((t) => t.text).join(" ").trim();

      if (!transcript) {
        return NextResponse.json({ source: "unavailable", transcript: "" });
      }

      return NextResponse.json({ source: "youtube", transcript });
    } catch (e) {
      return NextResponse.json({ source: "unavailable", transcript: "" });
    }
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
