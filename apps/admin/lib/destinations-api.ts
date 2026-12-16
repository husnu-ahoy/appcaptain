import { uploadWithSignedUrl } from "@ahoy/boat-wizard/api";
import type { AreaGeojson } from "@ahoy/ui";
import type { DestinationInput, DestinationKind } from "@ahoy/shared";
import { request } from "./api";

/** Admin panel ↔ API for destinations (apps/api/src/modules/admin/destinations). */

export interface AdminDestinationSummary {
  id: string;
  slug: string;
  kind: DestinationKind;
  status: "DRAFT" | "PUBLISHED";
  sortOrder: number;
  showOnHomepage: boolean;
  parentId: string | null;
  name: string;
  subtitle: string | null;
  coverImageUrl: string | null;
  publishedAt: string | null;
  updatedAt: string;
  boatCount: number;
}

export interface AreaBox {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface AdminDestination {
  id: string;
  slug: string;
  parentId: string | null;
  kind: DestinationKind;
  status: "DRAFT" | "PUBLISHED";
  sortOrder: number;
  showOnHomepage: boolean;
  googlePlaceId: string | null;
  centerLat: number;
  centerLng: number;
  radiusKm: number | null;
  areaGeojson: AreaGeojson | null;
  coverImageUrl: string | null;
  content: DestinationInput["content"];
  publishedAt: string | null;
  updatedAt: string;
  boatCount: number;
  area: { bbox: AreaBox; geojson: unknown } | null;
}

export interface AreaPreview {
  bbox: AreaBox;
  geojson: unknown;
  boatCount: number;
  boats: Array<{ id: string; title: string | null; lat: number; lng: number; status: string }>;
}

export interface AreaInput {
  centerLat: number;
  centerLng: number;
  radiusKm: number | null;
  areaGeojson: AreaGeojson | null;
}

export const destinationsApi = {
  list: () => request<{ items: AdminDestinationSummary[] }>("/admin/destinations"),
  get: (id: string) => request<{ destination: AdminDestination }>(`/admin/destinations/${id}`),
  create: (input: DestinationInput) => request<{ id: string; slug: string }>("/admin/destinations", { method: "POST", body: input }),
  update: (id: string, input: DestinationInput) =>
    request<{ id: string; slug: string; status: string }>(`/admin/destinations/${id}`, { method: "PUT", body: input }),
  publish: (id: string) => request<{ status: string }>(`/admin/destinations/${id}/publish`, { method: "POST" }),
  unpublish: (id: string) => request<{ status: string }>(`/admin/destinations/${id}/unpublish`, { method: "POST" }),
  reorder: (ids: string[]) => request<{ ok: boolean }>("/admin/destinations/reorder", { method: "POST", body: { ids } }),
  remove: (id: string) => request<{ deleted: string }>(`/admin/destinations/${id}`, { method: "DELETE" }),
  previewArea: (area: AreaInput) => request<AreaPreview>("/admin/destinations/preview-area", { method: "POST", body: area }),
  previewLink: (id: string) => request<{ url: string; expiresAt: string }>(`/admin/destinations/${id}/preview-link`, { method: "POST" }),
  /** Signed upload straight to storage, then the API records it (same path as boat photos). */
  async uploadCover(id: string, file: File) {
    const upload = await request<{ bucket: string; path: string; token: string; signedUrl: string }>(
      `/admin/destinations/${id}/cover/upload-url`,
      { method: "POST", body: { fileName: file.name } }
    );
    await uploadWithSignedUrl(upload, file);
    return request<{ coverImageUrl: string }>(`/admin/destinations/${id}/cover`, { method: "POST", body: { storagePath: upload.path } });
  },
  removeCover: (id: string) => request<{ coverImageUrl: null }>(`/admin/destinations/${id}/cover`, { method: "DELETE" }),
};
