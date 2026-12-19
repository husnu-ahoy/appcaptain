import { uploadWithSignedUrl } from "@ahoy/boat-wizard/api";
import type {
  BlogPostAdmin,
  BlogPostAdminListItem,
  BlogPostInputValues,
  BlogPostStatus,
  BlogUploadSlot,
} from "@ahoy/shared";
import { ApiError, request } from "./api";

/** Admin panel ↔ API for the blog ("Deniz Rehberi"; apps/api/src/modules/admin/blog). */

export interface BlogListQuery {
  status?: BlogPostStatus;
  category?: string;
  q?: string;
}

/** Signed upload straight to storage, then the API records it (same path as destination covers). */
async function uploadTo<T>(id: string, kind: "cover" | "images", file: File): Promise<T> {
  const slot = await request<BlogUploadSlot>(`/admin/blog/${id}/${kind}/upload-url`, {
    method: "POST",
    body: { fileName: file.name },
  });
  await uploadWithSignedUrl(slot, file);
  return request<T>(`/admin/blog/${id}/${kind}`, { method: "POST", body: { storagePath: slot.path } });
}

export const blogApi = {
  list: (query: BlogListQuery = {}) => {
    const params = new URLSearchParams();
    if (query.status) params.set("status", query.status);
    if (query.category) params.set("category", query.category);
    if (query.q) params.set("q", query.q);
    const qs = params.toString();
    return request<{ items: BlogPostAdminListItem[] }>(`/admin/blog${qs ? `?${qs}` : ""}`);
  },
  get: (id: string) => request<BlogPostAdmin>(`/admin/blog/${id}`),
  /** New posts are always drafts. */
  create: (input: BlogPostInputValues) => request<BlogPostAdmin>("/admin/blog", { method: "POST", body: input }),
  update: (id: string, input: BlogPostInputValues) =>
    request<BlogPostAdmin>(`/admin/blog/${id}`, { method: "PUT", body: input }),
  /** 400 NOT_READY with `problems` when the post is not complete; see publishProblemsOf. */
  publish: (id: string) => request<BlogPostAdmin>(`/admin/blog/${id}/publish`, { method: "POST" }),
  unpublish: (id: string) => request<BlogPostAdmin>(`/admin/blog/${id}/unpublish`, { method: "POST" }),
  remove: (id: string) => request<{ deleted: boolean | string; slug: string }>(`/admin/blog/${id}`, { method: "DELETE" }),
  previewLink: (id: string) => request<{ url: string; expiresAt: string }>(`/admin/blog/${id}/preview-link`, { method: "POST" }),
  uploadCover: (id: string, file: File) => uploadTo<{ coverImageUrl: string }>(id, "cover", file),
  removeCover: (id: string) => request<{ coverImageUrl: null }>(`/admin/blog/${id}/cover`, { method: "DELETE" }),
  /** An image inside the text; returns its public URL for ![alt](url). */
  uploadImage: (id: string, file: File) => uploadTo<{ url: string }>(id, "images", file),
};

/** The server's reasons from a 400 NOT_READY publish answer, or null for any other error. */
export function publishProblemsOf(err: unknown): string[] | null {
  if (!(err instanceof ApiError) || err.code !== "NOT_READY") return null;
  const details = err.details as { problems?: unknown } | unknown[] | undefined;
  const list = Array.isArray(details) ? details : details?.problems;
  return Array.isArray(list) ? list.filter((p): p is string => typeof p === "string") : [];
}
