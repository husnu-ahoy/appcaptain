import { findContactLeaks, isSampleListing } from "@ahoy/shared";
import { prisma } from "@ahoy/database";
import { HttpError } from "./errors.js";

/**
 * Title and description of a listing carry no phone, address, link or account
 * name: before a booking the two sides talk on AhoyBoat only. Checked at every
 * save (edits to a published listing are public at once) and at publishing.
 */

/** Ways out of the platform that a listing text may not carry. A plain "bizi arayın" is left to the reviewer. */
const TEXT_LEAKS = ["PHONE", "EMAIL", "LINK", "HANDLE", "APP", "IBAN"];

export function listingTextLeaks(texts: Array<string | null | undefined>): boolean {
  return findContactLeaks(texts.filter(Boolean).join("\n")).some((kind) => TEXT_LEAKS.includes(kind));
}

/** Saving the title and the description. */
export function assertListingTextClean(texts: Array<string | null | undefined>): void {
  if (listingTextLeaks(texts)) {
    throw new HttpError(
      422,
      "Başlıkta ya da açıklamada telefon, e-posta, bağlantı ya da sosyal medya hesabı olamaz. Misafirler sana AhoyBoat mesajlarından ulaşır.",
      "LISTING_TEXT_HAS_CONTACT"
    );
  }
}

/** Whoever publishes a listing: the team from the admin panel, or the team for a captain. Sample listings pass. */
export async function assertPublishable(boatId: string): Promise<void> {
  const boat = await prisma.boat.findUnique({
    where: { id: boatId },
    select: { title: true, description: true, structuredRules: true },
  });
  if (!boat || isSampleListing(boat.structuredRules)) return;
  if (listingTextLeaks([boat.title, boat.description])) {
    throw new HttpError(
      409,
      "İlan başlığında ya da açıklamasında telefon, e-posta, bağlantı ya da sosyal medya hesabı var. Yayınlamadan önce metni temizle.",
      "LISTING_TEXT_HAS_CONTACT"
    );
  }
}
