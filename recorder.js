import { spawn } from "node:child_process";
import { mkdir, stat, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";

const active = new Set();
export const isRecording = userId => active.has(String(userId));

export async function startRecording({ userId, streamUrl, minutes }) {
  if (!/^https?:\/\//i.test(streamUrl)) throw new Error("Stream URL must be HTTP(S).");
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 120) {
    throw new Error("Duration must be between 1 and 120 minutes.");
  }

  const key = String(userId);
  if (active.has(key)) throw new Error("Recording already running.");
  active.add(key);

  const dir = path.join(os.tmpdir(), "tv-recordings");
  await mkdir(dir, { recursive: true });
  const output = path.join(dir, `record-${key}-${Date.now()}.mp4`);

  try {
    const args = [
      "-hide_banner", "-loglevel", "error", "-y",
      "-i", streamUrl,
      "-t", String(minutes * 60),
      "-c:v", "libx264", "-preset", "veryfast",
      "-b:v", process.env.VIDEO_BITRATE || "450k",
      "-c:a", "aac", "-b:a", process.env.AUDIO_BITRATE || "64k",
      "-movflags", "+faststart",
      output
    ];

    await new Promise((resolve, reject) => {
      const ff = spawn("ffmpeg", args, { stdio: ["ignore", "ignore", "pipe"] });
      let errorText = "";
      const timeout = setTimeout(() => {
        ff.kill("SIGTERM");
      }, minutes * 60 * 1000 + 90_000);

      ff.stderr.on("data", chunk => { errorText += chunk.toString(); });
      ff.on("error", err => { clearTimeout(timeout); reject(err); });
      ff.on("close", code => {
        clearTimeout(timeout);
        if (code === 0) resolve();
        else reject(new Error(errorText.slice(-1200) || `FFmpeg exited with ${code}`));
      });
    });

    const info = await stat(output);
    return { path: output, sizeMb: Number((info.size / 1024 / 1024).toFixed(1)) };
  } catch (err) {
    await rm(output, { force: true }).catch(() => {});
    throw err;
  } finally {
    active.delete(key);
  }
}
