import type { ReactNode } from "react";

/**
 * Where blog posts are written. With NEXT_PUBLIC_SANITY_STUDIO_URL set, that is Sanity Studio:
 * every /blog address of the panel then leads there, so a post is never edited in two places.
 * Without it the editor in this folder works as before.
 */
const STUDIO_URL = process.env.NEXT_PUBLIC_SANITY_STUDIO_URL?.trim().replace(/\/$/, "");

export default function BlogLayout({ children }: { children: ReactNode }) {
  if (!STUDIO_URL?.startsWith("https://") && !STUDIO_URL?.startsWith("http://localhost:")) return children;
  return (
    <div className="max-w-[760px] space-y-5">
      <div>
        <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-ink sm:text-[30px]">Blog</h1>
        <p className="mt-1 text-sm text-gray-500">Deniz Rehberi yazıları, kategoriler ve fotoğraflar Sanity Studio’da yönetilir.</p>
      </div>
      <div className="rounded-2xl border border-gray-200 bg-white p-6">
        <p className="text-sm leading-6 text-gray-600">
          Yazıyı orada hazırla, “Önizle” ile sitede gör, hazır olunca yayınla. Yayınladığın yazı birkaç saniye içinde ahoyboat.com/blog
          altında görünür. Giriş için Sanity’ye davet edilmiş olman gerekir.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <a
            href={STUDIO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="whitespace-nowrap rounded-full bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600"
          >
            Sanity Studio’yu aç
          </a>
          <a href="https://www.ahoyboat.com/blog" target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-brand-600 hover:underline">
            Blogu sitede gör
          </a>
        </div>
      </div>
    </div>
  );
}
