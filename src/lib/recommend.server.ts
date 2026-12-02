import { streamResponse, GatewayError } from "@lovable.dev/ai-gateway";

export type Candidate = { id: string; name: string; category: string; region: string };
export type Suggestion = { id: string; reason: string };

const LANG_NAME: Record<string, string> = { tr: "Turkish", en: "English", de: "German", es: "Spanish" };

export async function recommendPlaces(interests: string, lang: string, candidates: Candidate[]): Promise<{ items: Suggestion[]; error?: string }> {
  const list = candidates.map((c) => `${c.id} | ${c.name} | ${c.category} | ${c.region}`).join("\n");
  try {
    const stream = await streamResponse({
      model: "openai/gpt-6.1-sol",
      instructions: `You are a travel guide. Pick the 5-8 places from the candidate list that best match the traveller's interests. Only use ids from the list. Write each reason in ${LANG_NAME[lang] ?? "Turkish"}, one or two short sentences.`,
      input: [{ role: "user", content: `Traveller interests: ${interests}\n\nCandidates (id | name | category | region):\n${list}` }],
      text: {
        format: {
          type: "json_schema", name: "suggestions", strict: true,
          schema: {
            type: "object", additionalProperties: false, required: ["items"],
            properties: { items: { type: "array", items: { type: "object", additionalProperties: false, required: ["id", "reason"], properties: { id: { type: "string" }, reason: { type: "string" } } } } },
          },
        },
      },
    });
    let text = "";
    for await (const ev of stream) if (ev.type === "response.output_text.delta") text += ev.delta;
    const parsed = JSON.parse(text) as { items: Suggestion[] };
    const ids = new Set(candidates.map((c) => c.id));
    return { items: parsed.items.filter((s) => ids.has(s.id)) };
  } catch (e) {
    console.error("recommend failed", e instanceof GatewayError ? { code: e.code, status: e.httpStatus } : e);
    const pay = e instanceof GatewayError && e.httpStatus === 402;
    return { items: [], error: pay ? "credits" : "failed" };
  }
}
