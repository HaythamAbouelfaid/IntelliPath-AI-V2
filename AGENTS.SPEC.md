System goal: IntelliPath AI v2 must function end-to-end: auth → create conversation → search videos → generate transcript → generate notes → enforce plan limits → save history/folders.

Non-negotiables
- Do NOT rename tables.
- Do NOT change Supabase auth flow.
- Do NOT modify Stripe webhook endpoint path.
- Do NOT change existing folder structure.
- Do NOT edit .env* files.
- Do NOT introduce new UI libraries unless asked.

Core endpoints that must exist (paths fixed)
- POST /api/conversations/create
- GET /api/conversations/list
- GET /api/conversations/get?id=...
- POST /api/messages/send
- GET /api/messages/list?conversationId=...
- POST /api/youtube/search
- POST /api/transcript/get
- POST /api/transcript/manual
- POST /api/transcript/whisper
- POST /api/notes/generate
- GET /api/usage/check
- Stripe:
   - POST /api/stripe/create-checkout
   - POST /api/stripe/portal
   - POST /api/stripe/webhook

Plan rules
- Free: GPT-4o mini, 5 summaries/day
- Premium: GPT-4o, unlimited summaries
- Trial: 7 days
- Summary limit enforced ONLY on /api/notes/generate

Transcript rules
- Try captions fetch first
- If fail: return 409 with reason "TRANSCRIPT_UNAVAILABLE"
- UI opens modal to upload/paste transcript
- After upload/paste: retry notes generation