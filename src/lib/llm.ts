import OpenAI from "openai";
import { env } from "./config";

/**
 * OpenAI-compatible client configured for "FreeLLMAPI".
 *
 * FreeLLMAPI accepts custom base URLs and free API keys via environment
 * variables. This module centralizes the client so every content-generation
 * step (script, voiceover, scene prompts, metadata) uses the same endpoint.
 */
export const llm = new OpenAI({
  apiKey: env.LLM_API_KEY,
  baseURL: env.LLM_BASE_URL,
  dangerouslyAllowBrowser: false, // server-side only
});

export const defaultModel = env.LLM_MODEL;

export async function chatJson<T>(params: {
  system: string;
  prompt: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
}): Promise<T> {
  const completion = await llm.chat.completions.create({
    model: params.model ?? defaultModel,
    temperature: params.temperature ?? 0.7,
    max_tokens: params.maxTokens ?? 2000,
    messages: [
      { role: "system", content: params.system },
      { role: "user", content: params.prompt },
    ],
    response_format: { type: "json_object" },
  });

  const raw = completion.choices[0]?.message?.content ?? "{}";
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new Error(`LLM returned non-JSON output: ${raw.slice(0, 200)}`);
  }
}

export async function chatText(params: {
  system: string;
  prompt: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
}): Promise<string> {
  const completion = await llm.chat.completions.create({
    model: params.model ?? defaultModel,
    temperature: params.temperature ?? 0.7,
    max_tokens: params.maxTokens ?? 2000,
    messages: [
      { role: "system", content: params.system },
      { role: "user", content: params.prompt },
    ],
  });
  return completion.choices[0]?.message?.content ?? "";
}