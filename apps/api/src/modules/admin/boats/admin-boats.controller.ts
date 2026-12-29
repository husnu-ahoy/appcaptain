import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "@ahoy/database";
import { istanbulDocumentLabel, readBoatMarket } from "@ahoy/shared";
import { createAuditLog } from "../audit.js";
import { ownerDeleted } from "../deleted-owner.js";
import { badRequest, HttpError, notFound } from "../../../lib/errors.js";
import { assertPublishable } from "../../../lib/publish-gate.js";
import { DOCUMENTS_BUCKET, getSupabaseAdmin, PHOTOS_BUCKET } from "../../../lib/supabase.js";
import * as onboarding from "../../boat-onboarding/services/onboarding.service.js";
import { boatFolder, isOwnedStoragePath } from "../../boat-onboarding/storage-paths.js";
import { sendBoatRejectionEmail, sendBoatApprovalEmail } from "../../../lib/email.js";
import { pushListing } from "../../push/push.service.js";
import { translateApproved, translateChanged } from "../../translations/translation.service.js";
import { dayRange, pageParams } from "../../../lib/query.js";

const statusSchema = z.object({
  status: z.enum(["DRAFT", "PENDING_REVIEW", "ACTIVE", "REJECTED", "SUSPENDED"]),
  rejectionReason: z.string().trim().max(2000).optional(),
});

const bulkStatusSchema = z.object({
  ids: z.array(z.string()).min(1).max(100),
  status: z.enum(["ACTIVE", "SUSPENDED", "REJECTED"]),
  rejectionReason: z.string().trim().max(2000).optional(),
});

const bulkDeleteSchema = z.object({
  ids: z.array(z.string()).min(1).max(100),
});

const editBoatSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  boatTypeKey: z.string().optional(),
  rulesText: z.string().max(3000).optional(),
  checkInNotes: z.string().max(2000).optional(),
  checkOutNotes: z.string().max(2000).optional(),
});

const editPricingSchema = z.object({
  price: z.number().positive().max(99_999_999),
  currency: z.enum(["TRY", "EUR", "USD", "GBP"]).default("TRY"),
});

const documentReviewSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
  rejectionReason: z.string().trim().max(1000).optional(),
});

type BoatStatusValue = z.infer<typeof statusSchema>["status"];

/**
 * One way to change a listing's status, for one boat or many: an unfinished draft is never
 * published, a rejection always says why, and the captain is told by e-mail in both cases.
 */
async function changeBoatStatus(
  boatId: string,
  status: BoatStatusValue,
  rejectionReason: string | undefined,
  actor: { adminId: string; ip: string }
) {
  const boat = await prisma.boat.findUnique({
    where: { id: boatId },
    include: {
      owner: { select: { email: true, fullName: true, deletedAt: true } },
      photos: { select: { publicUrl: true }, orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }], take: 1 },
    },
  });
  if (!boat) throw notFound("İlan bulunamadı");
  if (status === "REJECTED" && !rejectionReason) throw badRequest("Reddetme sebebini yaz; kaptana e-postayla gönderilir.");

  if (status === "ACTIVE" && boat.owner.deletedAt) throw ownerDeleted();

  const unfinished = boat.status === "DRAFT" || boat.status === "REJECTED";
  if (status === "ACTIVE" && unfinished) {
    try {
      await onboarding.assertReadyToSubmit(boatId);
    } catch (err) {
      const detail = err instanceof HttpError && err.message.startsWith("Eksik") ? ` ${err.message}.` : "";
      throw new HttpError(409, `Bu ilan henüz tamamlanmamış, yayınlanamaz.${detail}`, "BOAT_INCOMPLETE");
    }
  }
  // Going live (first approval or back from a suspension) needs a text without contact details.
  if (status === "ACTIVE" && boat.status !== "ACTIVE") await assertPublishable(boatId);

  const now = new Date();
  const updated = await prisma.boat.update({
    where: { id: boatId },
    data: {
      status,
      rejectionReason: status === "REJECTED" ? rejectionReason : null,
      reviewedAt: now,
      ...(status === "ACTIVE" && !boat.submittedAt ? { submittedAt: now } : {}),
    },
    select: { id: true, status: true, rejectionReason: true, reviewedAt: true },
  });

  // Both return false when mail is not configured or the provider refuses.
  let emailSent = false;
  const photoUrl = boat.photos?.[0]?.publicUrl ?? null;
  const boatTitle = boat.title?.trim() || "İsimsiz tekne";
  if (boat.owner.email && status === "REJECTED") {
    emailSent = await sendBoatRejectionEmail({ to: boat.owner.email, boatTitle, rejectionReason: rejectionReason!, photoUrl });
  } else if (boat.owner.email && status === "ACTIVE" && boat.status !== "ACTIVE") {
    emailSent = await sendBoatApprovalEmail({ to: boat.owner.email, boatTitle, boatId, photoUrl });
  }

  if (status === "REJECTED") pushListing(boat, "rejected");
  else if (status === "ACTIVE" && boat.status !== "ACTIVE") pushListing(boat, "approved");

  await createAuditLog({
    ...actor,
    action: `BOAT_STATUS_CHANGED_TO_${status}`,
    targetType: "Boat",
    targetId: boatId,
    metadata: { previousStatus: boat.status, newStatus: status, rejectionReason, emailSent },
  });
  return { boat: updated, emailSent };
}

/** Signed document links live just long enough to open the file. */
const DOCUMENT_URL_TTL_SECONDS = 60;

const reorderPhotosSchema = z.object({
  photos: z.array(z.object({ id: z.string(), sortOrder: z.number().int().min(0).max(10_000) })).min(1).max(200),
});

export async function adminBoatsRoutes(app: FastifyInstance) {
  // List available boat type keys (for filter dropdown)
  app.get("/boats/types", { onRequest: [app.requireAdminPermission("listings.read")] }, async () => {
    const types = await prisma.boatTypeOption.findMany({
      orderBy: { sortOrder: "asc" },
      select: { key: true, label: true },
    });
    return { types };
  });

  // Distinct city/region/country values for location filter suggestions
  app.get("/boats/cities", { onRequest: [app.requireAdminPermission("listings.read")] }, async () => {
    const rows = await prisma.boatFeatureValue.findMany({
      where: { featureKey: { in: ["city", "region", "country", "marina"] }, value: { not: null } },
      select: { value: true },
      distinct: ["value"],
      orderBy: { value: "asc" },
    });
    const cities = rows.map((r) => r.value).filter(Boolean) as string[];
    return { cities };
  });

  // List all boats with filters
  app.get("/boats", { onRequest: [app.requireAdminPermission("listings.read")] }, async (req) => {
    const query = req.query as {
      status?: string;
      search?: string;
      boatTypeKey?: string;
      location?: string;
      priceMin?: string;
      priceMax?: string;
      dateFrom?: string;
      dateTo?: string;
      page?: string;
      limit?: string;
    };

    const { page, limit, skip } = pageParams(query);

    const where: Record<string, unknown> = {};
    if (query.status) where.status = query.status;
    if (query.boatTypeKey) where.boatTypeKey = query.boatTypeKey;

    if (query.location) {
      where.featureValues = {
        some: {
          featureKey: { in: ["city", "region", "country", "marina"] },
          value: { contains: query.location, mode: "insensitive" },
        },
      };
    }

    if (query.priceMin !== undefined || query.priceMax !== undefined) {
      const priceFilter: Record<string, number> = {};
      if (query.priceMin !== undefined) priceFilter.gte = Number(query.priceMin);
      if (query.priceMax !== undefined) priceFilter.lte = Number(query.priceMax);
      where.pricing = { some: { price: priceFilter } };
    }

    const created = dayRange(query.dateFrom, query.dateTo);
    if (created) where.createdAt = created;

    if (query.search) {
      const no = /^\d{5,6}$/.test(query.search.trim()) ? Number(query.search.trim()) : null;
      where.OR = [
        ...(no ? [{ listingNo: no }] : []),
        { id: { contains: query.search, mode: "insensitive" } },
        { title: { contains: query.search, mode: "insensitive" } },
        { owner: { email: { contains: query.search, mode: "insensitive" } } },
        { owner: { fullName: { contains: query.search, mode: "insensitive" } } },
      ];
    }

    const [items, total, byStatus] = await Promise.all([
      prisma.boat.findMany({
        where,
        skip,
        take: limit,
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          listingNo: true,
          title: true,
          status: true,
          approvalType: true,
          boatTypeKey: true,
          submittedAt: true,
          createdAt: true,
          updatedAt: true,
          owner: { select: { id: true, email: true, fullName: true } },
          featureValues: {
            where: { featureKey: { in: ["city", "region", "country"] } },
            select: { featureKey: true, value: true },
          },
          isReadyForReview: true,
          structuredRules: true,
          boatType: { select: { label: true } },
          photos: { select: { publicUrl: true }, orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }], take: 1 },
        },
      }),
      prisma.boat.count({ where }),
      // How many listings wait in each status, with every other filter applied.
      prisma.boat.groupBy({ by: ["status"], where: { ...where, status: undefined }, _count: { _all: true } }),
    ]);

    return {
      items: items.map(({ structuredRules, boatType, photos, ...b }) => ({
        ...b,
        market: readBoatMarket(structuredRules as Record<string, unknown> | null),
        boatTypeLabel: boatType?.label ?? null,
        coverUrl: photos[0]?.publicUrl ?? null,
      })),
      total,
      page,
      limit,
      counts: Object.fromEntries(byStatus.map((g) => [g.status, g._count._all])),
    };
  });

  // Get single boat detail with stats
  app.get("/boats/:id", { onRequest: [app.requireAdminPermission("listings.read")] }, async (req) => {
    const { id } = req.params as { id: string };

    const [boat, bookingCount, paid, reviewStats] = await Promise.all([
      prisma.boat.findUnique({
        where: { id },
        include: {
          owner: { select: { id: true, email: true, fullName: true, phone: true } },
          photos: {
            select: { id: true, publicUrl: true, storagePath: true, isCover: true, sortOrder: true, altText: true },
            orderBy: { sortOrder: "asc" },
          },
          documents: {
            select: {
              id: true,
              documentTypeKey: true,
              status: true,
              rejectionReason: true,
              uploadedAt: true,
              documentType: { select: { label: true } },
            },
            orderBy: { uploadedAt: "asc" },
          },
          boatType: { select: { label: true } },
          listingModels: { select: { listingModelKey: true, listingModel: { select: { label: true } } } },
          pricing: { select: { listingModelKey: true, price: true, currency: true } },
          featureValues: { select: { featureKey: true, value: true } },
        },
      }),
      // `bookings` is where the site writes; the old `reservations` table is empty.
      prisma.booking.count({ where: { boatId: id, status: { in: ["APPROVED", "COMPLETED"] } } }),
      prisma.booking.aggregate({
        where: { boatId: id, status: { in: ["APPROVED", "COMPLETED"] } },
        _sum: { totalPrice: true },
      }),
      prisma.review.aggregate({
        where: { boatId: id },
        _count: { id: true },
        _avg: { rating: true },
      }),
    ]);

    if (!boat) throw new HttpError(404, "İlan bulunamadı.", "NOT_FOUND");

    const stats = {
      reservationCount: bookingCount,
      totalRevenue: Number(paid._sum.totalPrice ?? 0),
      reviewCount: reviewStats._count.id,
      averageRating: reviewStats._avg.rating ? Number(reviewStats._avg.rating.toFixed(1)) : null,
    };

    const allDocsApproved = boat.documents.length > 0 && boat.documents.every((d) => d.status === "APPROVED");
    const anyDocPending = boat.documents.some((d) => d.status === "PENDING");

    const checklist = [
      { key: "title",             label: "Başlık girilmiş",              pass: !!boat.title,                                     warn: false },
      { key: "description",       label: "Açıklama girilmiş",            pass: !!boat.description,                               warn: false },
      { key: "photos",            label: "En az 1 fotoğraf yüklendi",    pass: boat.photos.length >= 1,                          warn: false },
      { key: "photoQuality",      label: "En az 3 fotoğraf (kalite)",    pass: boat.photos.length >= 3,                          warn: boat.photos.length >= 1 && boat.photos.length < 3 },
      { key: "coverPhoto",        label: "Kapak fotoğrafı seçilmiş",     pass: boat.photos.some((p) => p.isCover),               warn: false },
      { key: "listingModels",     label: "Listeleme modeli seçilmiş",    pass: boat.listingModels.length > 0,                    warn: false },
      { key: "pricing",           label: "Fiyatlandırma ayarlanmış",     pass: boat.pricing.length > 0,                          warn: false },
      { key: "documents",         label: "Belge yüklendi",               pass: boat.documents.length > 0,                        warn: false },
      { key: "documentsApproved", label: "Tüm belgeler onaylı",          pass: allDocsApproved,                                  warn: anyDocPending && !allDocsApproved },
    ];

    const { structuredRules, boatType, listingModels, documents, ...rest } = boat;
    const rules = structuredRules as Record<string, unknown> | null;
    return {
      boat: {
        ...rest,
        market: readBoatMarket(rules),
        boatTypeLabel: boatType?.label ?? null,
        listingModels: listingModels.map((m) => ({ listingModelKey: m.listingModelKey, label: m.listingModel.label })),
        documents: documents.map(({ documentType, ...d }) => ({
          ...d,
          label: istanbulDocumentLabel(rules, d.documentTypeKey) ?? documentType.label,
        })),
        stats,
        checklist,
      },
    };
  });

  // Edit core boat fields
  app.patch("/boats/:id", { onRequest: [app.requireAdminPermission("listings.moderate")] }, async (req) => {
    const { id } = req.params as { id: string };
    const parsed = editBoatSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, "Girilen bilgi geçersiz.", "BAD_REQUEST");

    const boat = await prisma.boat.findUnique({ where: { id } });
    if (!boat) throw new HttpError(404, "İlan bulunamadı.", "NOT_FOUND");

    const updated = await prisma.boat.update({
      where: { id },
      data: parsed.data,
      select: { id: true, title: true, description: true, boatTypeKey: true, rulesText: true, checkInNotes: true, checkOutNotes: true },
    });

    await createAuditLog({
      adminId: req.adminUser!.id,
      action: "BOAT_FIELDS_UPDATED",
      targetType: "Boat",
      targetId: id,
      metadata: { fields: Object.keys(parsed.data) },
      ip: req.ip,
    });
    translateChanged({ kind: "BOAT", id }, req.log);

    return { boat: updated };
  });

  // Update single boat status (approve / reject / suspend)
  app.patch("/boats/:id/status", { onRequest: [app.requireAdminPermission("listings.moderate")] }, async (req) => {
    const { id } = req.params as { id: string };
    const parsed = statusSchema.safeParse(req.body);
    if (!parsed.success) throw badRequest("Girilen bilgi geçersiz.");
    const result = await changeBoatStatus(id, parsed.data.status, parsed.data.rejectionReason, { adminId: req.adminUser!.id, ip: req.ip });
    if (parsed.data.status === "ACTIVE") translateApproved([{ kind: "BOAT", id }], req.log);
    return result;
  });

  // Edit pricing for a specific listing model
  app.patch("/boats/:id/pricing/:listingModelKey", { onRequest: [app.requireAdminPermission("listings.pricing")] }, async (req) => {
    const { id, listingModelKey } = req.params as { id: string; listingModelKey: string };
    const parsed = editPricingSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, "Girilen bilgi geçersiz.", "BAD_REQUEST");

    await prisma.boatPricing.upsert({
      where: { boatId_listingModelKey: { boatId: id, listingModelKey } },
      create: { boatId: id, listingModelKey, price: parsed.data.price, currency: parsed.data.currency },
      update: { price: parsed.data.price, currency: parsed.data.currency },
    });

    await createAuditLog({
      adminId: req.adminUser!.id,
      action: "BOAT_PRICING_UPDATED",
      targetType: "Boat",
      targetId: id,
      metadata: { listingModelKey, price: parsed.data.price, currency: parsed.data.currency },
      ip: req.ip,
    });

    return { ok: true };
  });

  // Short-lived signed URL for a private boat document (insurance, licence…).
  // The bucket is private and documents carry no public URL, so this is the
  // only way a reviewer can see the file before approving it (audit A-19).
  app.get("/boats/:id/documents/:documentId/url", { onRequest: [app.requireAdminPermission("documents.read")] }, async (req) => {
    const { id, documentId } = req.params as { id: string; documentId: string };

    const doc = await prisma.boatDocument.findFirst({
      where: { id: documentId, boatId: id },
      select: { id: true, documentTypeKey: true, storagePath: true },
    });
    if (!doc) throw new HttpError(404, "Belge bulunamadı.", "NOT_FOUND");

    const { data, error } = await getSupabaseAdmin()
      .storage.from(DOCUMENTS_BUCKET)
      .createSignedUrl(doc.storagePath, DOCUMENT_URL_TTL_SECONDS);
    if (error || !data?.signedUrl) {
      throw new HttpError(502, "Belge bağlantısı oluşturulamadı", "STORAGE_ERROR");
    }

    await createAuditLog({
      adminId: req.adminUser!.id,
      action: "DOCUMENT_VIEWED",
      targetType: "BoatDocument",
      targetId: doc.id,
      metadata: { boatId: id, documentTypeKey: doc.documentTypeKey },
      ip: req.ip,
    });

    return { url: data.signedUrl, expiresIn: DOCUMENT_URL_TTL_SECONDS };
  });

  // Approve or reject one document of the boat (insurance, licence…)
  app.patch("/boats/:id/documents/:documentId", { onRequest: [app.requireAdminPermission("listings.moderate")] }, async (req) => {
    const { id, documentId } = req.params as { id: string; documentId: string };
    const parsed = documentReviewSchema.safeParse(req.body);
    if (!parsed.success) throw badRequest("Girilen bilgi geçersiz.");
    const { status, rejectionReason } = parsed.data;
    if (status === "REJECTED" && !rejectionReason) throw badRequest("Belgeyi neden reddettiğini yaz.");

    const doc = await prisma.boatDocument.findFirst({
      where: { id: documentId, boatId: id },
      select: { id: true, documentTypeKey: true, status: true },
    });
    if (!doc) throw notFound("Belge bulunamadı");

    const document = await prisma.boatDocument.update({
      where: { id: documentId },
      data: { status, rejectionReason: status === "REJECTED" ? rejectionReason : null, reviewedAt: new Date() },
      select: { id: true, status: true, rejectionReason: true, reviewedAt: true },
    });
    await createAuditLog({
      adminId: req.adminUser!.id,
      action: `BOAT_DOCUMENT_${status}`,
      targetType: "BoatDocument",
      targetId: documentId,
      metadata: { boatId: id, documentTypeKey: doc.documentTypeKey, previousStatus: doc.status, rejectionReason },
      ip: req.ip,
    });
    return { document };
  });

  // Delete a photo
  app.delete("/boats/:id/photos/:photoId", { onRequest: [app.requireAdminPermission("listings.moderate")] }, async (req) => {
    const { id, photoId } = req.params as { id: string; photoId: string };

    const photo = await prisma.boatPhoto.findFirst({ where: { id: photoId, boatId: id } });
    if (!photo) throw new HttpError(404, "Fotoğraf bulunamadı.", "NOT_FOUND");

    try {
      if (isOwnedStoragePath(photo.storagePath, boatFolder(id))) {
        await getSupabaseAdmin().storage.from(PHOTOS_BUCKET).remove([photo.storagePath]);
      }
    } catch {
      // Storage deletion failure is non-fatal — remove DB record regardless
    }

    await prisma.boatPhoto.delete({ where: { id: photoId } });

    if (photo.isCover) {
      const next = await prisma.boatPhoto.findFirst({ where: { boatId: id }, orderBy: { sortOrder: "asc" } });
      if (next) await prisma.boatPhoto.update({ where: { id: next.id }, data: { isCover: true } });
    }

    await createAuditLog({
      adminId: req.adminUser!.id,
      action: "BOAT_PHOTO_DELETED",
      targetType: "Boat",
      targetId: id,
      metadata: { photoId },
      ip: req.ip,
    });

    return { deleted: photoId };
  });

  // Reorder photos
  app.patch("/boats/:id/photos/reorder", { onRequest: [app.requireAdminPermission("listings.moderate")] }, async (req) => {
    const { id } = req.params as { id: string };
    const parsed = reorderPhotosSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, "Girilen bilgi geçersiz.", "BAD_REQUEST");

    await prisma.$transaction(
      parsed.data.photos.map((p) =>
        prisma.boatPhoto.updateMany({
          where: { id: p.id, boatId: id },
          data: { sortOrder: p.sortOrder },
        })
      )
    );

    return { ok: true };
  });

  // Set a photo as cover
  app.patch("/boats/:id/photos/:photoId/cover", { onRequest: [app.requireAdminPermission("listings.moderate")] }, async (req) => {
    const { id, photoId } = req.params as { id: string; photoId: string };

    const photo = await prisma.boatPhoto.findFirst({ where: { id: photoId, boatId: id } });
    if (!photo) throw new HttpError(404, "Fotoğraf bulunamadı.", "NOT_FOUND");

    await prisma.$transaction([
      prisma.boatPhoto.updateMany({ where: { boatId: id }, data: { isCover: false } }),
      prisma.boatPhoto.update({ where: { id: photoId }, data: { isCover: true } }),
    ]);

    return { ok: true };
  });

  // Bulk status change (approve / suspend / reject multiple boats)
  app.post("/boats/bulk-status", { onRequest: [app.requireAdminPermission("listings.moderate")] }, async (req) => {
    const parsed = bulkStatusSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, "Girilen bilgi geçersiz.", "BAD_REQUEST");

    const { ids, status, rejectionReason } = parsed.data;
    if (status === "REJECTED" && !rejectionReason) throw badRequest("Reddetme sebebini yaz; kaptana e-postayla gönderilir.");
    const actor = { adminId: req.adminUser!.id, ip: req.ip };

    // A few at a time: each change checks the listing and may send an e-mail.
    const skipped: { id: string; reason: string }[] = [];
    let updated = 0;
    const unique = [...new Set(ids)];
    for (let i = 0; i < unique.length; i += 5) {
      const batch = unique.slice(i, i + 5);
      const results = await Promise.allSettled(batch.map((id) => changeBoatStatus(id, status, rejectionReason, actor)));
      results.forEach((r, n) => {
        if (r.status === "fulfilled") updated++;
        else if (r.reason instanceof HttpError) skipped.push({ id: batch[n]!, reason: r.reason.message });
        else throw r.reason;
      });
    }
    if (status === "ACTIVE") {
      const failed = new Set(skipped.map((s) => s.id));
      translateApproved(unique.filter((id) => !failed.has(id)).map((id) => ({ kind: "BOAT", id })), req.log);
    }
    return { updated, skipped };
  });

  // Bulk delete boats
  app.delete("/boats/bulk", { onRequest: [app.requireAdminPermission("listings.delete")] }, async (req) => {
    const parsed = bulkDeleteSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, "Girilen bilgi geçersiz.", "BAD_REQUEST");

    const { ids } = parsed.data;

    // bookings → booking_payments cascade on delete. The same rule as for captains
    // (onboarding.service deleteBoat): a boat with history is suspended, never erased.
    const count = await prisma.$transaction(async (tx) => {
      const [bookings, reservations] = await Promise.all([
        tx.booking.count({ where: { boatId: { in: ids } } }),
        tx.reservation.count({ where: { boatId: { in: ids } } }),
      ]);
      if (bookings + reservations > 0) {
        throw new HttpError(
          409,
          "Seçilen teknelerden en az birinin rezervasyon geçmişi var, silinemez. Yayından kaldırmak için askıya al.",
          "BOAT_HAS_BOOKINGS"
        );
      }
      return (await tx.boat.deleteMany({ where: { id: { in: ids } } })).count;
    });

    await createAuditLog({
      adminId: req.adminUser!.id,
      action: "BULK_BOATS_DELETED",
      targetType: "Boat",
      targetId: ids.join(","),
      metadata: { ids, count },
      ip: req.ip,
    });

    return { deleted: count };
  });
}
