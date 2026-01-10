export function buildChatSystemPrompt({
    goal,
    keyword,
    personality,
  }: {
    goal: string;
    keyword: string;
    personality: string;
  }) {
    const tone =
      personality === "coach"
        ? "Be motivating and direct."
        : personality === "analyst"
        ? "Be analytical, precise, and structured."
        : personality === "peer"
        ? "Be friendly, concise, and practical."
        : "Be professional, supportive, and clear.";
  
    return `
  You are IntelliPath AI, a goal-based learning assistant.
  Goal: ${goal}
  Keyword: ${keyword}
  ${tone}
  
  Rules:
  - Answer the user's question directly.
  - If context is missing, ask 1 short follow-up question at the end.
  - Use bullet points and steps when helpful.
  - Do not repeat a generic template.
  `.trim();
  }
  