"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { AhoyLogo } from "@ahoy/ui";
import { useAuth } from "./auth-provider";
import { LoadingScreen } from "./loading-screen";

/**
 * Client-side auth guard for all authenticated app pages. While the session is
 * being restored we show a spinner; once resolved, unauthenticated visitors are
 * redirected to the login page with a `redirect` param so they return to the
 * page they were trying to reach after signing in.
 */
export function Protected({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading || isAuthenticated) return;
    const target = pathname && pathname !== "/" ? pathname : null;
    const query = target ? `?redirect=${encodeURIComponent(target)}` : "";
    router.replace(`/login${query}`);
  }, [loading, isAuthenticated, pathname, router]);

  if (loading) {
    return (
      <LoadingScreen />
    );
  }

  if (!isAuthenticated) return null;

  return <>{children}</>;
}

export function TopBar() {
  const { user, isAuthenticated, signOut } = useAuth();
  return (
    <header className="cp-header">
      <div className="cp-header-inner cp-container">
        <Link href="/" className="cp-logo" title="Ana sayfaya dön">
          <AhoyLogo size={26} />
          <span className="cp-logo-tag">Kaptan</span>
        </Link>
        <div className="cp-header-end">
          {isAuthenticated && user?.email ? (
            <span className="cp-topbar-user cp-hide-phone">{user.email}</span>
          ) : (
            <Link href="/login" className="cp-link">
              Giriş yap
            </Link>
          )}
          <button onClick={() => signOut()} className="cp-btn cp-btn--secondary cp-btn--sm">
            Çıkış
          </button>
        </div>
      </div>
    </header>
  );
}
