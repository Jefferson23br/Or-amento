import type { MultipartFile } from "@fastify/multipart";
import { randomUUID } from "crypto";
import { createWriteStream } from "fs";
import { mkdir, stat } from "fs/promises";
import path from "path";
import { pipeline } from "stream/promises";
import { env } from "../config/env";

/** Resolve caminho seguro no disco a partir de storagePath relativo (posix). */
export function resolveUploadFilePath(relativePosix: string): string {
  const parts = relativePosix
    .replace(/^[\\/]+/, "")
    .split("/")
    .filter(Boolean);
  if (parts.some((p) => p === "..")) {
    throw new Error("path_traversal");
  }
  const full = path.resolve(env.UPLOAD_ROOT, ...parts);
  const root = path.resolve(env.UPLOAD_ROOT);
  if (!full.startsWith(root + path.sep)) {
    throw new Error("path_traversal");
  }
  return full;
}

export function sanitizeOriginalName(name: string): string {
  const base = path.basename(name || "file").replace(/[^a-zA-Z0-9._\-\s]/g, "_").trim();
  return base.slice(0, 120) || "file";
}

export async function saveMultipartToQuoteDir(
  quoteId: string,
  file: MultipartFile,
): Promise<{ relativePath: string; fileName: string; mimeType: string; sizeBytes: bigint }> {
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const safeOriginal = sanitizeOriginalName(file.filename);
  const unique = randomUUID();
  const destName = `${unique}_${safeOriginal}`;
  const dir = path.join(env.UPLOAD_ROOT, year, month, quoteId);
  await mkdir(dir, { recursive: true });
  const absPath = path.join(dir, destName);
  const relativePath = path.posix.join(year, month, quoteId, destName);

  await pipeline(file.file, createWriteStream(absPath));

  const st = await stat(absPath);
  return {
    relativePath,
    fileName: safeOriginal,
    mimeType: file.mimetype || "application/octet-stream",
    sizeBytes: BigInt(st.size),
  };
}
