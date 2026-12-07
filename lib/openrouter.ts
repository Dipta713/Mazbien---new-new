// One place that talks to OpenRouter (an API that gives access to many AI models, including free ones).
// The key stays on the server (OPENROUTER_API_KEY in Vercel). Never call this from the browser.
import { logIntegration } from "@/lib/integrationLog";

export class AiError extends Error {
  constructor(public code: string, message: string, public status = 502) { super(message); }
}

// Change a model in Vercel (no code change) with these two variables:
export const TRANSCRIPT_MODEL = process.env.OPENROUTER_MODEL_TRANSCRIPT || "nvidia/nemotron-3-ultra-550b-a55b:free";
export const REPORT_MODEL = process.env.OPENROUTER_MODEL_REPORT || "~recursive/flint-latest:free";

export async function askOpenRouter(args: { model: string; system: string; user: string; action: string; maxTokens?: number }): Promise<string> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) {
    logIntegration({ service: "openrouter", action: args.action, ok: false, detail: "OPENROUTER_API_KEY is not set" });
    throw new AiError("no_key", "OPENROUTER_API_KEY is not set", 503);
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 50_000);
  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      signal: ctrl.signal,
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://mazbien-new-new.vercel.app",
        "X-Title": "Mazbien IntelliHub",
      },
      body: JSON.stringify({
        model: args.model,
        messages: [{ role: "system", content: args.system }, { role: "user", content: args.user }],
        max_tokens: args.maxTokens ?? 3000, // reasoning models spend some of this thinking, so keep it generous
        temperature: 0.3,
        reasoning: { effort: "low" },
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = json?.error?.message ?? `HTTP ${res.status}`;
      logIntegration({ service: "openrouter", action: args.action, ok: false, status: res.status, detail: `${args.model}: ${msg}` });
      throw new AiError(res.status === 429 ? "rate_limited" : "provider_error", msg, res.status);
    }
    const text = String(json?.choices?.[0]?.message?.content ?? "").trim();
    if (!text) {
      logIntegration({ service: "openrouter", action: args.action, ok: false, status: res.status, detail: `${args.model}: empty response` });
      throw new AiError("empty", "The model returned an empty answer", 502);
    }
    logIntegration({ service: "openrouter", action: args.action, ok: true, status: res.status, detail: args.model });
    return text;
  } catch (e) {
    if (e instanceof AiError) throw e;
    const aborted = (e as Error).name === "AbortError";
    logIntegration({ service: "openrouter", action: args.action, ok: false, detail: aborted ? `${args.model}: timed out after 50s` : (e as Error).message });
    throw new AiError(aborted ? "timeout" : "network", aborted ? "The model took too long" : (e as Error).message, 504);
  } finally {
    clearTimeout(timer);
  }
}

/** What the person sees when the AI fails. The real reason is in the Vercel logs. */
export function friendlyAiMessage(e: AiError): string {
  if (e.code === "rate_limited") return "The free AI model is busy right now (free models have daily limits). Please try again in a few minutes.";
  if (e.code === "no_key") return "AI is not set up yet. Nothing was saved.";
  if (e.code === "timeout") return "The AI took too long to answer. Nothing was saved. Please try again.";
  return "The AI is not available right now. Nothing was saved. Please try again later.";
}
