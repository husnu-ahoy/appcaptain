import type { OwnerProfileDTO } from "@ahoy/shared";
import type { ListingPreviewOptions } from "@ahoy/boat-wizard";

/** Önizlemede sitedeki tekne sayfası açılır; ilan sahibi kutusu sitedeki gibi yalnız ilk adı gösterir. */
export function listingPreviewOptions(profile: OwnerProfileDTO | null | undefined): ListingPreviewOptions {
  const first = profile?.fullName?.trim().split(/\s+/)[0] ?? "";
  const name = first ? first.charAt(0).toLocaleUpperCase("tr") + first.slice(1) : profile?.companyName?.trim() || null;
  return {
    webOrigin: process.env.NEXT_PUBLIC_WEB_URL ?? "https://www.ahoyboat.com",
    owner: name ? { name, avatarUrl: profile?.avatarUrl ?? null, badge: null, story: profile?.story } : null,
  };
}
