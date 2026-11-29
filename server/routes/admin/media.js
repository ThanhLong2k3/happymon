import express from "express";
import path from "node:path";
import { mkdir, readdir, rename, rm, stat, unlink } from "node:fs/promises";

const ALLOWED_IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);
const PROTECTED_FILES = new Set(["placeholder.svg"]);
const PROTECTED_FOLDERS = new Set(["", ".", "uploads"]);

export function sanitizeFolderName(name = "") {
  return String(name)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function resolveSafeMediaFolder(mediaRoot, folder) {
  const raw = String(folder || "").trim().replace(/^\/+|\/+$/g, "");
  if (!raw || raw === "all" || raw === "root") return null;
  if (raw.includes("\0")) return null;

  const normalized = path.posix.normalize(raw);
  if (normalized === "." || normalized.startsWith("..") || path.posix.isAbsolute(normalized)) {
    return null;
  }

  const targetPath = path.resolve(mediaRoot, ...normalized.split("/"));
  const resolvedRoot = path.resolve(mediaRoot);
  if (!targetPath.startsWith(resolvedRoot + path.sep)) return null;

  return { targetPath, normalized };
}

async function collectMediaTree(baseDir, currentDir = baseDir) {
  let entries = [];
  try {
    entries = await readdir(currentDir, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return { files: [], folders: [] };
    throw error;
  }

  const files = [];
  const folders = [];

  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      const relativeFolder = path.relative(baseDir, fullPath).split(path.sep).join("/");
      folders.push(relativeFolder);
      const nested = await collectMediaTree(baseDir, fullPath);
      files.push(...nested.files);
      folders.push(...nested.folders);
      continue;
    }

    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (!ALLOWED_IMAGE_EXTENSIONS.has(ext)) continue;
    if (PROTECTED_FILES.has(entry.name.toLowerCase())) continue;

    const relativePosix = path.relative(baseDir, fullPath).split(path.sep).join("/");
    const folder = path.posix.dirname(relativePosix);
    const info = await stat(fullPath);

    files.push({
      url: `/media/${relativePosix}`,
      name: entry.name,
      folder: folder === "." ? "root" : folder,
      isUpload: folder === "uploads" || folder.startsWith("uploads/"),
      size: info.size,
      updatedAt: info.mtime.toISOString(),
      mtimeMs: info.mtimeMs,
    });
  }

  return { files, folders };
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
      const { files, folders: discoveredFolders } = await collectMediaTree(mediaRoot);
      files.sort((a, b) => {
        if (a.isUpload !== b.isUpload) return a.isUpload ? -1 : 1;
        return b.mtimeMs - a.mtimeMs;
      });

      const items = files.map(({ mtimeMs, ...item }) => item);
      const folderSet = new Set(discoveredFolders);
      items.forEach((item) => {
        if (item.folder && item.folder !== "root") {
          folderSet.add(item.folder);
        }
      });

      const folders = Array.from(folderSet).sort((a, b) => {
        if (a === "uploads") return -1;
        if (b === "uploads") return 1;
        return a.localeCompare(b);
      });

      response.json({ items, folders });
    } catch (error) {
      next(error);
    }
  });

  router.post("/folders", adminAuthMiddleware, async (request, response, next) => {
    const cleanName = sanitizeFolderName(request.body?.name);
    if (!cleanName) {
      response.status(400).json({
        error: "Tên thư mục chỉ nên gồm chữ cái, số, dấu gạch ngang hoặc gạch dưới.",
      });
      return;
    }

    const parentRaw = String(request.body?.parent || "").trim();
    let folderPath = cleanName;
    if (parentRaw && parentRaw !== "all" && parentRaw !== "root") {
      const parentResolved = resolveSafeMediaFolder(mediaRoot, parentRaw);
      if (!parentResolved) {
        response.status(400).json({ error: "Thư mục cha không hợp lệ." });
        return;
      }
      folderPath = `${parentResolved.normalized}/${cleanName}`;
    }

    const resolved = resolveSafeMediaFolder(mediaRoot, folderPath);
    if (!resolved) {
      response.status(400).json({ error: "Đường dẫn thư mục không hợp lệ." });
      return;
    }

    try {
      await mkdir(resolved.targetPath, { recursive: true });
      response.status(201).json({
        success: true,
        folder: resolved.normalized,
        message: `Đã tạo thư mục "${resolved.normalized}".`,
      });
    } catch (error) {
      next(error);
    }
  });

  router.patch("/folders", adminAuthMiddleware, async (request, response, next) => {
    const resolved = resolveSafeMediaFolder(mediaRoot, request.body?.folder);
    if (!resolved || PROTECTED_FOLDERS.has(resolved.normalized)) {
      response.status(400).json({ error: "Không thể đổi tên thư mục mặc định hoặc đường dẫn không hợp lệ." });
      return;
    }

    const cleanName = sanitizeFolderName(request.body?.name);
    if (!cleanName) {
      response.status(400).json({
        error: "Tên thư mục chỉ nên gồm chữ cái, số, dấu gạch ngang hoặc gạch dưới.",
      });
      return;
    }

    if (cleanName === path.posix.basename(resolved.normalized)) {
      response.json({ success: true, folder: resolved.normalized, message: "Tên thư mục không thay đổi." });
      return;
    }

    const parentPosix = path.posix.dirname(resolved.normalized);
    const newPath = parentPosix === "." ? cleanName : `${parentPosix}/${cleanName}`;
    const targetResolved = resolveSafeMediaFolder(mediaRoot, newPath);
    if (!targetResolved) {
      response.status(400).json({ error: "Tên thư mục mới không hợp lệ." });
      return;
    }

    try {
      await stat(targetResolved.targetPath);
      response.status(409).json({ error: "Đã tồn tại thư mục với tên này." });
      return;
    } catch (error) {
      if (error.code !== "ENOENT") {
        next(error);
        return;
      }
    }

    try {
      await rename(resolved.targetPath, targetResolved.targetPath);
      response.json({
        success: true,
        folder: targetResolved.normalized,
        previousFolder: resolved.normalized,
        message: `Đã đổi tên thư mục "${resolved.normalized}" thành "${targetResolved.normalized}".`,
        warning: "Các ảnh bên trong có đường dẫn mới. Nội dung bài viết đã chèn ảnh cũ cần cập nhật lại.",
      });
    } catch (error) {
      if (error.code === "ENOENT") {
        response.status(404).json({ error: "Không tìm thấy thư mục." });
        return;
      }
      if (error.code === "EPERM" || error.code === "EACCES") {
        response.status(400).json({ error: "Không thể đổi tên thư mục (thư mục đang được sử dụng?)." });
        return;
      }
      next(error);
    }
  });

  async function countImagesInTree(dir) {
    let imageCount = 0;
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        imageCount += await countImagesInTree(fullPath);
      } else if (
        entry.isFile() &&
        ALLOWED_IMAGE_EXTENSIONS.has(path.extname(entry.name).toLowerCase()) &&
        !PROTECTED_FILES.has(entry.name.toLowerCase())
      ) {
        imageCount += 1;
      }
    }
    return imageCount;
  }

  router.delete("/folders", adminAuthMiddleware, async (request, response, next) => {
    const folder = request.body?.folder || request.query?.folder;
    const force = request.body?.force === true;
    const resolved = resolveSafeMediaFolder(mediaRoot, folder);
    if (!resolved || PROTECTED_FOLDERS.has(resolved.normalized)) {
      response.status(400).json({ error: "Không thể xóa thư mục mặc định hoặc đường dẫn không hợp lệ." });
      return;
    }

    try {
      const imageCount = await countImagesInTree(resolved.targetPath);
      if (imageCount > 0 && !force) {
        response.status(400).json({
          error: `Thư mục còn ${imageCount} ảnh (kể cả trong thư mục con). Xóa hết ảnh trước, hoặc xác nhận xóa cả thư mục.`,
          imageCount,
          canForce: true,
        });
        return;
      }
      await rm(resolved.targetPath, { recursive: true, force: true });
      response.json({ success: true, deletedFolder: resolved.normalized, deletedImages: imageCount });
    } catch (error) {
      if (error.code === "ENOENT") {
        response.status(404).json({ error: "Không tìm thấy thư mục." });
        return;
      }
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
