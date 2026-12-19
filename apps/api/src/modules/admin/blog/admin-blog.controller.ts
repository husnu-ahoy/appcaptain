import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Prisma } from "@ahoy/database";
import { z } from "zod";
import { BLOG_CATEGORY_SLUGS, BLOG_STATUSES, blogPostInputSchema } from "@ahoy/shared";
import { parseTyped } from "../../../lib/validate.js";
import { createAuditLog } from "../audit.js";
import * as blog from "../../blog/blog.service.js";

/**
 * Blog management (admin panel). Posts are public content, so like destinations
 * they are for Admin and Süper Admin; every change is audit-logged and asks the
 * website to refresh its blog pages.
 */
const CONTENT_ROLES = new Set(["SUPER_ADMIN", "ADMIN"]);

async function requireContentManager(req: FastifyRequest, reply: FastifyReply) {
  if (!req.adminUser || !CONTENT_ROLES.has(req.adminUser.role)) {
    return reply.code(403).send({
      message: "Blog yazılarını yönetmek için Admin veya Süper Admin yetkisi gerekiyor.",
      code: "FORBIDDEN",
    });
  }
}

const idParam = (req: FastifyRequest) => (req.params as { id: string }).id;
const listSchema = z.object({
  status: z.enum(BLOG_STATUSES).optional(),
  category: z.enum(BLOG_CATEGORY_SLUGS as unknown as [string, ...string[]]).optional(),
  q: z.string().optional(),
});
const uploadSchema = z.object({ fileName: z.string().trim().min(1).max(200) });
const storagePathSchema = z.object({ storagePath: z.string().trim().min(1).max(500) });

export async function adminBlogRoutes(app: FastifyInstance) {
  app.addHook("onRequest", app.requireAdminAuth);
  app.addHook("onRequest", requireContentManager);

  const audit = (req: FastifyRequest, action: string, targetId: string, metadata?: Prisma.InputJsonObject) =>
    createAuditLog({ adminId: req.adminUser!.id, action, targetType: "BlogPost", targetId, metadata, ip: req.ip });

  /** After every change: refresh the website's blog pages (and previews), best effort. */
  const changed = (req: FastifyRequest) => blog.notifyWebsite(req.log);

  app.get("/blog", async (req) => blog.listForAdmin(parseTyped(listSchema, req.query)));

  app.get("/blog/:id", async (req) => blog.getForAdmin(idParam(req)));

  app.post("/blog", async (req, reply) => {
    const input = parseTyped(blogPostInputSchema, req.body);
    const post = await blog.create(input, req.adminUser!.id);
    await audit(req, "BLOG_POST_CREATED", post.id, { slug: post.slug });
    changed(req);
    return reply.code(201).send(post);
  });

  app.put("/blog/:id", async (req) => {
    const input = parseTyped(blogPostInputSchema, req.body);
    const post = await blog.update(idParam(req), input, req.adminUser!.id);
    await audit(req, "BLOG_POST_UPDATED", post.id, { slug: post.slug });
    changed(req);
    return post;
  });

  app.post("/blog/:id/publish", async (req, reply) => {
    const result = await blog.publish(idParam(req), req.adminUser!.id);
    if (!result.ok) {
      return reply.code(400).send({
        code: "NOT_READY",
        error: "NOT_READY",
        message: `Yazı henüz yayınlanamaz: ${result.problems.join(", ")}.`,
        problems: result.problems,
      });
    }
    await audit(req, "BLOG_POST_PUBLISHED", result.post.id, { slug: result.post.slug });
    changed(req);
    return result.post;
  });

  app.post("/blog/:id/unpublish", async (req) => {
    const post = await blog.unpublish(idParam(req), req.adminUser!.id);
    await audit(req, "BLOG_POST_UNPUBLISHED", post.id, { slug: post.slug });
    changed(req);
    return post;
  });

  app.delete("/blog/:id", async (req) => {
    const result = await blog.remove(idParam(req));
    await audit(req, "BLOG_POST_DELETED", result.deleted, { slug: result.slug });
    changed(req);
    return result;
  });

  app.post("/blog/:id/cover/upload-url", async (req) => {
    const { fileName } = parseTyped(uploadSchema, req.body);
    return blog.createUploadSlot(idParam(req), fileName);
  });

  app.post("/blog/:id/cover", async (req) => {
    const { storagePath } = parseTyped(storagePathSchema, req.body);
    const result = await blog.registerCover(idParam(req), storagePath, req.adminUser!.id);
    await audit(req, "BLOG_POST_COVER_UPDATED", idParam(req));
    changed(req);
    return result;
  });

  app.delete("/blog/:id/cover", async (req) => {
    const result = await blog.removeCover(idParam(req), req.adminUser!.id);
    await audit(req, "BLOG_POST_COVER_REMOVED", idParam(req));
    changed(req);
    return result;
  });

  /** Images inside the text: uploaded to the post's folder, then written into the body as ![alt](url). */
  app.post("/blog/:id/images/upload-url", async (req) => {
    const { fileName } = parseTyped(uploadSchema, req.body);
    return blog.createUploadSlot(idParam(req), fileName);
  });

  app.post("/blog/:id/images", async (req) => {
    const { storagePath } = parseTyped(storagePathSchema, req.body);
    return blog.registerImage(idParam(req), storagePath);
  });

  /** A one-hour link that shows the post on the website even while it is a draft. */
  app.post("/blog/:id/preview-link", async (req) => blog.previewLink(idParam(req)));
}
