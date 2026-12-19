import {
  DiscountTarget,
  DiscountType,
  type CreateDiscountInput,
  type DiscountListQuery,
  type UpdateDiscountInput,
} from "@ahoy/shared";
import { discountRepository } from "@ahoy/database";
import { badRequest, forbidden, notFound } from "../../../lib/errors.js";

/** Who is acting — admins manage everything, captains only their own. */
export interface DiscountActor {
  userId: string;
  isAdmin: boolean;
}

export function listDiscounts(query: DiscountListQuery, actor: DiscountActor) {
  return discountRepository.list(query, actor.isAdmin ? undefined : actor.userId);
}

export async function getDiscount(id: string, actor: DiscountActor) {
  const item = await discountRepository.getById(id);
  if (!item) throw notFound("İndirim bulunamadı");
  if (!actor.isAdmin && item.createdBy !== actor.userId) {
    throw forbidden("Bu indirime erişim yetkiniz yok");
  }
  return item;
}

async function assertTargetOwnership(
  input: Pick<CreateDiscountInput, "target" | "boatId" | "experienceId">,
  actor: DiscountActor
) {
  if (actor.isAdmin) return;
  if (
    input.target === DiscountTarget.ALL_BOATS ||
    input.target === DiscountTarget.ALL_EXPERIENCES
  ) {
    throw forbidden("Tüm ilanlara indirim tanımlama yetkisi yalnızca yöneticilerde");
  }
  if (input.target === DiscountTarget.BOAT) {
    if (!input.boatId || !(await discountRepository.isBoatOwnedBy(input.boatId, actor.userId))) {
      throw forbidden("Yalnızca kendi teknenize indirim tanımlayabilirsiniz");
    }
  }
  if (input.target === DiscountTarget.EXPERIENCE) {
    if (
      !input.experienceId ||
      !(await discountRepository.isExperienceOwnedBy(input.experienceId, actor.userId))
    ) {
      throw forbidden("Yalnızca kendi deneyiminize indirim tanımlayabilirsiniz");
    }
  }
}

export async function createDiscount(input: CreateDiscountInput, actor: DiscountActor) {
  assertValueBounds(input.type, input.value);
  await assertTargetOwnership(input, actor);
  return discountRepository.create(input, actor.userId);
}

/** Upper bound for a FIXED amount (TRY); percentages stop at 100. */
export const MAX_FIXED_DISCOUNT = 1_000_000;

function assertValueBounds(type: DiscountType, value: number) {
  if (!Number.isFinite(value) || value <= 0) throw badRequest("İndirim değeri sıfırdan büyük olmalı");
  if (type === DiscountType.PERCENTAGE && value > 100) throw badRequest("Yüzde 100'den fazla olamaz");
  if (type === DiscountType.FIXED && value > MAX_FIXED_DISCOUNT) {
    throw badRequest(`Sabit indirim ${MAX_FIXED_DISCOUNT.toLocaleString("tr-TR")} TL'yi aşamaz`);
  }
}

export async function updateDiscount(
  id: string,
  input: UpdateDiscountInput,
  actor: DiscountActor
) {
  const existing = await getDiscount(id, actor);
  // A partial PATCH is validated as the row it produces, not field by field
  // (security audit 2026-12-19, A-16): a captain could previously move their own
  // discount onto another captain's boat by sending boatId without target, and
  // send value=500 without type.
  const merged = {
    type: input.type ?? existing.type,
    value: input.value ?? existing.value,
    target: input.target ?? existing.target,
    boatId: input.boatId !== undefined ? input.boatId : existing.boatId,
    experienceId: input.experienceId !== undefined ? input.experienceId : existing.experienceId,
  };
  if (merged.target === DiscountTarget.BOAT && !merged.boatId) throw badRequest("Tekne indirimi için tekne seçmelisin");
  if (merged.target === DiscountTarget.EXPERIENCE && !merged.experienceId) {
    throw badRequest("Deneyim indirimi için deneyim seçmelisin");
  }
  assertValueBounds(merged.type, merged.value);
  await assertTargetOwnership(merged, actor);
  // The repository only resets the ids when `target` is present: always send the merged target.
  return discountRepository.update(id, {
    ...input,
    target: merged.target,
    boatId: merged.target === DiscountTarget.BOAT ? merged.boatId : null,
    experienceId: merged.target === DiscountTarget.EXPERIENCE ? merged.experienceId : null,
  });
}

export async function toggleDiscount(id: string, actor: DiscountActor) {
  await getDiscount(id, actor);
  return discountRepository.toggle(id);
}

export async function deleteDiscount(id: string, actor: DiscountActor) {
  await getDiscount(id, actor);
  await discountRepository.remove(id);
}

export function listBoatOptions(actor: DiscountActor, search?: string) {
  return discountRepository.listBoatOptions(search, actor.isAdmin ? undefined : actor.userId);
}

export function listExperienceOptions(actor: DiscountActor, search?: string) {
  return discountRepository.listExperienceOptions(
    search,
    actor.isAdmin ? undefined : actor.userId
  );
}
