import { NextResponse } from "next/server";

import sql from "../../../lib/db";
import { GROQ_MODEL, GROQ_REASONING_EFFORT } from "../../../lib/groqModel";
import { isRateLimited } from "../../../lib/ratelimit";
import { validateChatMessages } from "../../../lib/validateChatMessages";

export async function POST(request) {
  if (isRateLimited(request, { limit: 5, windowMs: 60_000 })) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  try {
    const { messages } = await request.json();

    const validationError = validateChatMessages(messages);
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 });
    }

    const groqApiKey = process.env.GROQ_API_KEY;
    if (!groqApiKey) throw new Error("Missing GROQ_API_KEY");

    const articles = await sql`
      select title, source
      from articles
      order by published_at desc
      limit 50
    `;
    const context = (articles ?? [])
      .map((a) => `- ${a.title} (${a.source})`)
      .join("\n");

    const systemPrompt =
      "És um assistente de notícias português. Respondes sempre em português europeu. " +
      "És directo, informado e usas um tom jornalístico sóbrio. Não uses emojis. " +
      "Baseia as tuas respostas APENAS nas seguintes notícias de hoje:\n\n" +
      context;

    const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${groqApiKey}`,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          ...messages,
        ],
        max_tokens: 2048,
        temperature: 0.5,
        reasoning_effort: GROQ_REASONING_EFFORT,
      }),
    });

    const result = await groqRes.json();
    if (!groqRes.ok)
      throw new Error(result?.error?.message ?? "Groq request failed");

    const text = result?.choices?.[0]?.message?.content;
    if (!text) throw new Error("Groq returned an empty response");

    return NextResponse.json({ reply: text });
  } catch (error) {
    console.error("POST /api/chat failed:", error);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
