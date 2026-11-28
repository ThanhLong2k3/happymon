import express from "express";
import path from "node:path";
import { readdir, stat, unlink } from "node:fs/promises";

const ALLOWED_IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);
const PROTECTED_FILES = new Set(["placeholder.svg"]);

async function collectMediaFiles(baseDir, currentDir = baseDir) {
  let entries = [];
  try {
    entries = await readdir(currentDir, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }

  const results = [];
  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      const nested = await collectMediaFiles(baseDir, fullPath);
      results.push(...nested);
      continue;
    }

    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (!ALLOWED_IMAGE_EXTENSIONS.has(ext)) continue;
    if (PROTECTED_FILES.has(entry.name.toLowerCase())) continue;

    const relativePosix = path.relative(baseDir, fullPath).split(path.sep).join("/");
    const folder = path.posix.dirname(relativePosix);
    const info = await stat(fullPath);

    results.push({
      url: `/media/${relativePosix}`,
      name: entry.name,
      folder: folder === "." ? "root" : folder,
      isUpload: folder === "uploads" || folder.startsWith("uploads/"),
      size: info.size,
      updatedAt: info.mtime.toISOString(),
      mtimeMs: info.mtimeMs,
    });
  }

  return results;
}

function resolveSafeMediaPath(mediaRoot, url) {
  const raw = String(url || "").trim();
  if (!raw.startsWith("/media/")) return null;

  const relative = raw.slice("/media/".length);
  if (!relative || relative.includes("\0")) return null;

  const normalized = path.posix.normalize(relative);
  if (normalized.startsWith("..") || path.posix.isAbsolute(normalized)) return null;

  const targetPath = path.resolve(mediaRoot, ...normalized.split("/"));
  const resolvedRoot = path.resolve(mediaRoot);
  if (!targetPath.startsWith(resolvedRoot + path.sep)) return null;

  const baseName = path.basename(targetPath).toLowerCase();
  if (PROTECTED_FILES.has(baseName)) return null;

  return targetPath;
}

export function createMediaRouter({ root, adminAuthMiddleware }) {
  const router = express.Router();
  const mediaRoot = path.join(root, "public", "media");

  router.get("/", adminAuthMiddleware, async (_request, response, next) => {
    try {
      const files = await collectMediaFiles(mediaRoot);
      files.sort((a, b) => {
        if (a.isUpload !== b.isUpload) return a.isUpload ? -1 : 1;
        return b.mtimeMs - a.mtimeMs;
      });

      const items = files.map(({ mtimeMs, ...item }) => item);
      const folders = Array.from(new Set(items.map((item) => item.folder)));
      response.json({ items, folders });
    } catch (error) {
      next(error);
    }
  });

  router.delete("/", adminAuthMiddleware, async (request, response, next) => {
    const url = request.body?.url || request.query?.url;
    const targetPath = resolveSafeMediaPath(mediaRoot, url);
    if (!targetPath) {
      response.status(400).json({ error: "Đường dẫn ảnh không hợp lệ hoặc không được phép xóa." });
      return;
    }

    try {
      await unlink(targetPath);
      response.json({ success: true, deletedUrl: url });
    } catch (error) {
      if (error.code === "ENOENT") {
        response.status(404).json({ error: "Không tìm thấy tệp ảnh trên máy chủ." });
        return;
      }
      next(error);
    }
  });

  return router;
}
