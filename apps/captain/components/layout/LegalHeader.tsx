"use client";

import Link from "next/link";
import { AhoyLogo } from "@ahoy/ui";
import { useAuth } from "../auth-provider";
import { TextLink } from "../ds";
import { CaptainTopNav } from "./CaptainNav";

/**
 * Yasal sayfaların üst menüsü. Sayfalar herkese açık: giriş yapmış kaptan panelin
 * kendi menüsünü görür, ziyaretçi yalnızca logo ve "Panele dön" bağlantısını.
 */
export function LegalHeader() {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) return <CaptainTopNav active="legal" />;
  return (
    <header className="cp-header">
      <div className="cp-header-inner cp-container">
        <Link href="/" className="cp-logo">
          <AhoyLogo size={26} />
          <span className="cp-logo-tag">Kaptan</span>
        </Link>
        <div className="cp-header-actions">
          <TextLink href="/">Panele dön</TextLink>
        </div>
      </div>
    </header>
  );
}
