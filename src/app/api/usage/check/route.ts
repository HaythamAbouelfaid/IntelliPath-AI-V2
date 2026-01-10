export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { createClient } from "@/supabase/server";
import { getDateKey, getResetAtISO } from "@/lib/usage";

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Check subscription
  const { data: sub } = await supabase
    .from("subscriptions")
    .select("status, trial_end")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const isPremium = sub?.status === "active" || sub?.status === "trialing";

  if (isPremium) {
    return NextResponse.json({
      plan: "premium",
      allowed: true,
      used: 0,
      limit: null,
      resetAt: null,
    });
  }

  // Free usage
  const dateKey = getDateKey();
  const { data: usageRow } = await supabase
    .from("daily_usage")
    .select("summaries_used")
    .eq("user_id", user.id)
    .eq("date_key", dateKey)
    .maybeSingle();

  const used = usageRow?.summaries_used || 0;
  const limit = 5;

  return NextResponse.json({
    plan: "free",
    allowed: used < limit,
    used,
    limit,
    resetAt: getResetAtISO(),
  });
}
