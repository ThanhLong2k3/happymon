import express from "express";

export function createPostsRouter({ database, adminAuthMiddleware }) {
  const router = express.Router();

  // 8. Quản lý Tin tức / Bài viết (Posts CRUD)
  router.get("/", adminAuthMiddleware, async (_request, response, next) => {
    try {
      const [rows] = await database.query(
        "SELECT id, title, slug, category, excerpt, body, featured_image AS featuredImage, DATE_FORMAT(published_at, '%Y-%m-%d %H:%i:%s') AS publishedAt, is_published AS isPublished FROM posts ORDER BY published_at DESC, id DESC"
      );
      response.json(rows);
    } catch (error) {
      next(error);
    }
  });

  router.patch("/:id/homepage", adminAuthMiddleware, async (request, response, next) => {
    try {
      const isPublished = request.body?.isPublished ? 1 : 0;
      const [result] = await database.execute(
        "UPDATE posts SET is_published = ? WHERE id = ?",
        [isPublished, request.params.id],
      );
      if (!result.affectedRows) {
        response.status(404).json({ error: "Không tìm thấy bài viết." });
        return;
      }
      response.json({ isPublished: Boolean(isPublished) });
    } catch (error) {
      next(error);
    }
  });
  
  router.post("/", adminAuthMiddleware, async (request, response, next) => {
    const { title, slug, category, excerpt, body, featuredImage } = request.body || {};
    if (!title || !slug) {
      response.status(400).json({ error: "Tiêu đề và đường dẫn (slug) không được để trống." });
      return;
    }
    try {
      const [result] = await database.execute(
        "INSERT INTO posts (title, slug, category, excerpt, body, featured_image, published_at) VALUES (?, ?, ?, ?, ?, ?, NOW())",
        [title, slug, category || "Góc chia sẻ", excerpt || "", body || "", featuredImage || null]
      );
      // Đồng thời cập nhật vào content_items để người dùng xem được ngay
      await database.execute(
        "INSERT INTO content_items (id, type, slug, title, published_at, excerpt, body, featured_image) VALUES (?, 'post', ?, ?, NOW(), ?, ?, ?)",
        [Date.now(), slug, title, excerpt || "", body || "", featuredImage || null]
      );
      response.status(201).json({ id: result.insertId, message: "Thêm bài viết mới thành công." });
    } catch (error) {
      next(error);
    }
  });
  
  router.put("/:id", adminAuthMiddleware, async (request, response, next) => {
    const { id } = request.params;
    const { title, slug, category, excerpt, body, featuredImage } = request.body || {};
    try {
      const [existing] = await database.execute("SELECT slug FROM posts WHERE id = ?", [id]);
      const previousSlug = existing?.[0]?.slug;

      await database.execute(
        "UPDATE posts SET title = ?, slug = ?, category = ?, excerpt = ?, body = ?, featured_image = ? WHERE id = ?",
        [title, slug, category || "Góc chia sẻ", excerpt || "", body || "", featuredImage || null, id]
      );

      if (previousSlug) {
        await database.execute(
          "UPDATE content_items SET slug = ?, title = ?, excerpt = ?, body = ?, featured_image = ? WHERE type = 'post' AND slug = ?",
          [slug, title, excerpt || "", body || "", featuredImage || null, previousSlug]
        );
      }

      response.json({ message: "Cập nhật bài viết thành công." });
    } catch (error) {
      next(error);
    }
  });
  
  router.delete("/:id", adminAuthMiddleware, async (request, response, next) => {
    const { id } = request.params;
    try {
      const [existing] = await database.execute("SELECT slug FROM posts WHERE id = ?", [id]);
      const previousSlug = existing?.[0]?.slug;

      await database.execute("DELETE FROM posts WHERE id = ?", [id]);
      if (previousSlug) {
        await database.execute("DELETE FROM content_items WHERE type = 'post' AND slug = ?", [previousSlug]);
      }

      response.json({ message: "Đã xóa bài viết." });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
