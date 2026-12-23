"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AdminShell } from "./AdminShell";
import { DialogHost } from "./dialogs";
import { api, ApiError } from "../lib/api";
import { AdminContext, type AdminUser } from "../lib/admin-role";

export function AdminAppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminUser | null>(null);

  useEffect(() => {
    if (pathname === "/login") {
      setAdmin(null);
      return;
    }
    // Checked on every navigation. Only a refused session leads to the sign-in page:
    // a dropped connection must not throw the admin out of what they are doing.
    let alive = true;
    api
      .me()
      .then((res) => alive && setAdmin(res.admin))
      .catch((err) => {
        if (alive && err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          router.replace(`/login?next=${encodeURIComponent(pathname)}`);
        }
      });
    return () => {
      alive = false;
    };
  }, [pathname, router]);

  // The boat wizard draws its own full-screen chrome (top bar + bottom bar), as in the captain panel.
  const bare = pathname === "/login" || pathname.startsWith("/boat-wizard/");
  return (
    <AdminContext.Provider value={admin}>
      {/* Lists read their filters from the address (useSearchParams), which needs a boundary. */}
      <Suspense>{bare ? children : <AdminShell>{children}</AdminShell>}</Suspense>
      <DialogHost />
    </AdminContext.Provider>
  );
}
