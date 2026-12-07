import { spawn } from "child_process";
import path from "path";
import fs from "fs/promises";
import { createWriteStream } from "fs";
import { env } from "./config";
import type { ScenePrompt } from "./pipeline";

export interface AssembleOptions {
  scenes: ScenePrompt[];
  audioPath?: string; // path to a TTS voiceover audio file
  outputDir: string;
  filename: string;
  width?: number;
  height?: number;
  fps?: number;
}

export interface AssembleResult {
  videoPath: string;
  durationSec: number;
  usedExternal: boolean;
  provider?: string;
}

/**
 * Locate an ffmpeg binary. Prefers ffmpeg-static (bundled), falls back to PATH.
 */
function findFfmpeg(): string | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const ffmpegStatic = require("ffmpeg-static");
    if (ffmpegStatic) return ffmpegStatic;
  } catch {
    // not installed
  }
  return "ffmpeg"; // may not exist on PATH
}

/**
 * Render a single scene to a silent clip by compositing a generated image
 * (or solid color placeholder) with optional text overlay.
 *
 * This is a graceful fallback when no external text-to-video service is
 * configured. It produces a real, playable MP4 from still images + audio.
 */
export async function assembleVideo(options: AssembleOptions): Promise<AssembleResult> {
  const {
    scenes,
    audioPath,
    outputDir,
    filename,
    width = 1080,
    height = 1920,
    fps = 30,
  } = options;

  const ffmpeg = findFfmpeg();
  if (!ffmpeg) {
    throw new Error(
      "ffmpeg not found. Install ffmpeg or set VIDEO_GEN_URL to use an external video service."
    );
  }
  const exists = await fileExists(ffmpeg);
  if (!exists) {
    throw new Error(
      "ffmpeg not found. Install ffmpeg or set VIDEO_GEN_URL to use an external video service."
    );
  }

  await fs.mkdir(outputDir, { recursive: true });
  const outPath = path.join(outputDir, filename);

  // Build per-scene image clips. If no images are available we generate
  // color + text-overlay slides with drawtext.
  const clipPaths: string[] = [];
  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i];
    const clipPath = path.join(outputDir, `clip_${i}.mp4`);
    await renderSceneClip(ffmpeg, scene, width, height, fps, clipPath);
    clipPaths.push(clipPath);
  }

  // Concatenate clips
  const concatList = path.join(outputDir, "concat.txt");
  await fs.writeFile(
    concatList,
    clipPaths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join("\n")
  );

  const concatPath = path.join(outputDir, `concat_${filename}`);
  await runFfmpeg([
    "-y",
    "-f", "concat",
    "-safe", "0",
    "-i", concatList,
    "-c", "copy",
    concatPath,
  ]);

  // Final mux: combine video + optional audio, normalize to H.264/AAC
  const args = [
    "-y",
    "-i", concatPath,
    "-c:v", "libx264",
    "-pix_fmt", "yuv420p",
    "-r", String(fps),
    "-movflags", "+faststart",
  ];
  if (audioPath) {
    args.push("-i", audioPath, "-c:a", "aac", "-shortest");
  } else {
    args.push("-an");
  }
  args.push(outPath);

  await runFfmpeg(args);

  // Cleanup intermediates
  await Promise.all(
    [...clipPaths, concatList, concatPath].map((p) => fs.rm(p).catch(() => {}))
  );

  const durationSec = scenes.reduce((sum, s) => sum + (s.durationSec ?? 3), 0);
  return { videoPath: outPath, durationSec, usedExternal: false };
}

async function renderSceneClip(
  ffmpeg: string,
  scene: ScenePrompt,
  width: number,
  height: number,
  fps: number,
  outPath: string
): Promise<void> {
  const duration = scene.durationSec ?? 3;
  const color = pickColor(scene.index);
  const label = (scene.textOverlay || scene.visualPrompt || " ").slice(0, 60);

  // drawtext filter: wrap long text into 2 lines
  const drawtext = [
    "drawtext=",
    `fontcolor=white:fontsize=48:box=1:boxcolor=black@0.45:boxborderw=16`,
    `x=(w-text_w)/2:y=h*0.78`,
    `text='${escapeFilter(label)}'`,
  ].join(":");

  await runFfmpeg([
    "-y",
    "-f", "lavfi",
    "-i", `color=c=${color}:s=${width}x${height}:r=${fps}:d=${duration}`,
    "-vf", drawtext,
    "-c:v", "libx264",
    "-pix_fmt", "yuv420p",
    "-t", String(duration),
    outPath,
  ]);
}

function pickColor(index: number): string {
  const palette = [
    "0x1e293b", "0x0f172a", "0x111827", "0x1a1a2e",
    "0x16213e", "0x0d1b2a", "0x2d1b69", "0x3b1d6b",
  ];
  return palette[index % palette.length];
}

function escapeFilter(s: string): string {
  return s.replace(/'/g, "'\\''").replace(/:/g, "\\:").replace(/%/g, "\\%");
}

function runFfmpeg(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(findFfmpeg() || "ffmpeg", args, { stdio: "ignore" });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited with code ${code}`));
    });
  });
}

async function fileExists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

export async function writePlaceholderAudio(path: string, seconds: number): Promise<void> {
  // Generate a short tone as fallback voiceover so the video is playable.
  const ffmpeg = findFfmpeg();
  if (!ffmpeg) return;
  if (!(await fileExists(ffmpeg))) return;
  await runFfmpeg([
    "-y",
    "-f", "lavfi",
    "-i", `sine=frequency=440:duration=${seconds}`,
    "-ac", "1",
    path,
  ]);
}