import { chatJson, chatText } from "./llm";
import { env } from "./config";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ScenePrompt {
  index: number;
  durationSec: number;
  visualPrompt: string;
  camera: string;
  motion: string;
  textOverlay?: string;
}

export interface GeneratedContent {
  script: string;
  voiceover: string;
  scenes: ScenePrompt[];
  metadata: {
    title: string;
    description: string;
    tags: string[];
    hashtags: string[];
  };
}

// ---------------------------------------------------------------------------
// Content generation pipeline
// ---------------------------------------------------------------------------

/**
 * Step 1: Generate a full video script from a user topic/prompt.
 */
export async function generateScript(topic: string, prompt?: string): Promise<string> {
  return chatText({
    system:
      "You are a professional video scriptwriter for short-form content (TikTok/Reels/Shorts). " +
      "Write a tight, engaging script with a hook in the first 3 seconds and a strong CTA at the end. " +
      "Return ONLY the script text, no markdown, no labels.",
    prompt: `Topic: ${topic}\n\nAdditional direction: ${prompt || "None"}\n\nWrite the script.`,
    maxTokens: 1500,
  });
}

/**
 * Step 2: Convert a script into a voiceover narration (TTS-ready text).
 */
export async function generateVoiceover(script: string): Promise<string> {
  return chatText({
    system:
      "You convert video scripts into natural, spoken voiceover text. " +
      "Keep it the same length, make it sound like it is being spoken aloud, " +
      "add natural pauses (use '...' for pauses). Return ONLY the voiceover text.",
    prompt: `Script:\n${script}`,
    maxTokens: 1500,
  });
}

/**
 * Step 3: Break the script into timed visual scene prompts for image/video generation.
 */
export async function generateScenes(script: string, targetSeconds = 45): Promise<ScenePrompt[]> {
  const data = await chatJson<{ scenes: ScenePrompt[] }>({
    system:
      "You are a cinematic director for short-form video. Break the script into a sequence of " +
      "visual scene prompts suitable for AI image/video generation. Each scene has a duration in seconds. " +
      "Include a detailed visualPrompt, camera angle, and motion guidance. " +
      "Return JSON exactly like: {\"scenes\":[{\"index\":0,\"durationSec\":3,\"visualPrompt\":\"...\",\"camera\":\"...\",\"motion\":\"...\"}]}",
    prompt: `Target total duration: ${targetSeconds} seconds.\n\nScript:\n${script}`,
    maxTokens: 2000,
  });
  return data.scenes ?? [];
}

/**
 * Step 4: Generate platform-optimized metadata (title, description, tags).
 */
export async function generateMetadata(
  topic: string,
  script: string,
  platforms: string[]
): Promise<GeneratedContent["metadata"]> {
  return chatJson({
    system:
      "You are a social media SEO expert. Generate metadata optimized for short-form video " +
      "platforms. Return JSON exactly like: " +
      "{\"title\":\"...\",\"description\":\"...\",\"tags\":[\"...\"],\"hashtags\":[\"...\"]}",
    prompt: `Topic: ${topic}\nPlatforms: ${platforms.join(", ")}\n\nScript:\n${script}`,
    maxTokens: 1200,
  });
}

/**
 * Run the full content generation pipeline in one call.
 */
export async function runContentPipeline(
  topic: string,
  prompt: string | undefined,
  platforms: string[],
  targetSeconds = 45
): Promise<GeneratedContent> {
  const script = await generateScript(topic, prompt);
  const voiceover = await generateVoiceover(script);
  const scenes = await generateScenes(script, targetSeconds);
  const metadata = await generateMetadata(topic, script, platforms);
  return { script, voiceover, scenes, metadata };
}

// ---------------------------------------------------------------------------
// External video generation service hook
// ---------------------------------------------------------------------------

export interface VideoGenResult {
  videoUrl: string;
  provider: string;
}

/**
 * Optional integration hook for an external text-to-video service.
 * If VIDEO_GEN_URL is configured, this is called; otherwise the caller
 * falls back to the local FFmpeg assembler.
 */
export async function generateVideoExternal(params: {
  prompt: string;
  scenePrompts: ScenePrompt[];
  durationSec: number;
}): Promise<VideoGenResult | null> {
  if (!env.VIDEO_GEN_URL) return null;
  const resp = await fetch(env.VIDEO_GEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(env.VIDEO_GEN_API_KEY
        ? { Authorization: `Bearer ${env.VIDEO_GEN_API_KEY}` }
        : {}),
    },
    body: JSON.stringify({
      prompt: params.prompt,
      scenes: params.scenePrompts,
      durationSec: params.durationSec,
    }),
  });
  if (!resp.ok) {
    throw new Error(`External video generation failed: ${resp.status}`);
  }
  return (await resp.json()) as VideoGenResult;
}