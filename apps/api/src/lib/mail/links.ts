import { adminOrigins, captainOrigins, env, webOrigins } from "../../config/env.js";

/**
 * Absolute links for e-mails. The web address comes from WEB_APP_URL, else the
 * first WEB_ORIGIN (already set for CORS); the captain app from an explicitly
 * set CAPTAIN_APP_URL, else the first CAPTAIN_ORIGIN.
 */

function base(explicit: string | undefined, origins: string[], fallback: string): string {
  return (explicit || origins[0] || fallback).replace(/\/+$/, "");
}

export function webUrl(path = "/"): string {
  return `${base(env.WEB_APP_URL, webOrigins, "http://localhost:3000")}${path.startsWith("/") ? path : `/${path}`}`;
}

export function captainUrl(path = "/"): string {
  return `${base(process.env.CAPTAIN_APP_URL?.trim(), captainOrigins, env.CAPTAIN_APP_URL)}${path.startsWith("/") ? path : `/${path}`}`;
}

export function adminUrl(path = "/"): string {
  return `${base(undefined, adminOrigins, "http://localhost:3001")}${path.startsWith("/") ? path : `/${path}`}`;
}

/** True when a link base would point at localhost on a deployed API (a missing env var). */
export function linksLookLocal(): boolean {
  return /localhost|127\.0\.0\.1/.test(webUrl() + captainUrl());
}
