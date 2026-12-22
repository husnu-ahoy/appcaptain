import { createPreviewSecret } from "@sanity/preview-url-secret/create-secret";
import { urlSearchParamPreviewPathname, urlSearchParamPreviewSecret } from "@sanity/preview-url-secret/constants";
import { EyeOpenIcon } from "@sanity/icons/EyeOpen";
import { useState } from "react";
import { useClient, useCurrentUser, type DocumentActionComponent } from "sanity";
import { HOME_PAGE_TYPE } from "@ahoy/shared";
import { API_VERSION, SITE_URL } from "../env";

/**
 * "Önizle": opens the post (or the homepage) on the website with its unpublished changes. The link carries a
 * one-hour secret that Sanity only lets a signed-in editor create (app/api/onizleme checks it).
 */
export const previewAction: DocumentActionComponent = ({ type, draft, published }) => {
  const client = useClient({ apiVersion: API_VERSION });
  const user = useCurrentUser();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const doc = (draft ?? published) as { slug?: { current?: string }; language?: string } | null;
  const isHome = type === HOME_PAGE_TYPE;
  const slug = doc?.slug?.current;
  const path = isHome ? "/" : slug ? `${doc?.language === "en" ? "/en" : ""}/blog/${slug}` : null;

  return {
    label: busy ? "Açılıyor…" : "Önizle",
    icon: EyeOpenIcon,
    disabled: busy || !path,
    title: isHome ? "Ana sayfayı yeni görsellerle, yayınlamadan gör" : path ? "Yazıyı sitede, yayınlamadan gör" : "Önce yazının adresini oluştur",
    onHandle: async () => {
      if (!path) return;
      // Opened before the request, or the browser blocks it as a pop-up.
      const tab = window.open("about:blank", "_blank");
      setBusy(true);
      try {
        const { secret } = await createPreviewSecret(client as never, "ahoy/preview-action", window.location.origin, user?.id);
        const url = new URL("/api/onizleme", SITE_URL);
        url.searchParams.set(urlSearchParamPreviewSecret, secret);
        url.searchParams.set(urlSearchParamPreviewPathname, path);
        if (tab) {
          tab.opener = null;
          tab.location.href = url.toString();
        } else window.open(url.toString(), "_blank", "noopener");
      } catch {
        tab?.close();
        setFailed(true);
      } finally {
        setBusy(false);
      }
    },
    dialog: failed && {
      type: "confirm",
      tone: "critical",
      message: "Önizleme açılamadı. Yazma yetkin olduğundan emin ol ve yeniden dene.",
      onCancel: () => setFailed(false),
      onConfirm: () => setFailed(false),
    },
  };
};
