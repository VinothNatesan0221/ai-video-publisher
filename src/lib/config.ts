import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().default(3000),
  APP_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z.string().default("file:./data/app.db"),
  LLM_BASE_URL: z.string().url().default("https://api.openai.com/v1"),
  LLM_API_KEY: z.string().default("free-key"),
  LLM_MODEL: z.string().default("gpt-4o-mini"),
  VIDEO_GEN_URL: z.string().optional(),
  VIDEO_GEN_API_KEY: z.string().optional(),
  TTS_URL: z.string().optional(),
  TTS_API_KEY: z.string().optional(),
  TTS_VOICE: z.string().default("en-US-Standard-A"),
  YOUTUBE_CLIENT_ID: z.string().optional(),
  YOUTUBE_CLIENT_SECRET: z.string().optional(),
  YOUTUBE_SCOPE: z
    .string()
    .default("https://www.googleapis.com/auth/youtube.upload"),
  META_APP_ID: z.string().optional(),
  META_APP_SECRET: z.string().optional(),
  INSTAGRAM_BUSINESS_ACCOUNT_ID: z.string().optional(),
  FACEBOOK_PAGE_ID: z.string().optional(),
  META_SCOPE: z
    .string()
    .default(
      "pages_show_list,pages_read_user_content,pages_manage_posts,instagram_basic,instagram_content_publish,instagram_publish_video"
    ),
  SCHEDULE_WINDOWS: z.string().default("09:00-11:00,14:00-17:00"),
  SCHEDULE_TZ: z.string().default("Asia/Kolkata"),
  SESSION_SECRET: z.string().min(8).default("change-me-in-production"),
});

export type Env = z.infer<typeof envSchema>;

function parseEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error("Invalid environment variables:", parsed.error.flatten());
    throw new Error("Invalid environment variables. Check your .env file.");
  }
  return parsed.data;
}

export const env = parseEnv();