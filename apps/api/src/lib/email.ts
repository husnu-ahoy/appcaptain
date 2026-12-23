/**
 * Admin-module e-mails (first written by Mustafa Selim Özer).
 *
 * Since 2026-11-30 they go through the shared mail module (lib/mail): Resend's
 * API (or SMTP), the one Ahoy layout, and every user-supplied value escaped.
 * Function names and arguments are unchanged, so the admin controllers that
 * call them did not change. Each returns true when the e-mail was handed to
 * the provider, false when it was not sent (no provider, bad address, error).
 *
 * Booking, message and captain-account e-mails live in lib/mail/notify.ts.
 */
import { prisma } from "@ahoy/database";
import { mailProvider, sendMail } from "./mail/send.js";
import * as admin from "./mail/templates/admin.js";

export async function sendBoatRejectionEmail(opts: { to: string; boatTitle: string; rejectionReason: string; photoUrl?: string | null }): Promise<boolean> {
  return sendMail({ to: opts.to, tag: "boat-rejected", ...admin.boatRejected({ boatTitle: opts.boatTitle, reason: opts.rejectionReason, photoUrl: opts.photoUrl }) });
}

export async function sendBoatApprovalEmail(opts: { to: string; boatTitle: string; boatId?: string; photoUrl?: string | null }): Promise<boolean> {
  return sendMail({ to: opts.to, tag: "boat-approved", ...admin.boatApproved(opts) });
}

/**
 * Triggered by POST /admin/users/guests/:id/reset-password. Customers sign in
 * with Supabase, so the e-mail sends them to the web's "Şifremi unuttum" flow;
 * `token` is kept in the signature for the caller but no longer mailed.
 */
export async function sendPasswordResetEmail(opts: { to: string; name: string; token: string }): Promise<boolean> {
  return sendMail({ to: opts.to, tag: "guest-password-reset", ...admin.guestPasswordReset({ name: opts.name }) });
}

// Triggered by POST /admin/users/:id/warn and the review moderation.
export async function sendOwnerWarningEmail(opts: { to: string; name: string; message: string; audience?: "captain" | "guest" }): Promise<boolean> {
  return sendMail({ to: opts.to, tag: "owner-warning", ...admin.ownerWarning({ name: opts.name, message: opts.message, audience: opts.audience }) });
}

// Sent to every active admin when a boat is submitted for review.
export async function sendModeratorNewListingEmail(opts: {
  boatId: string;
  boatTitle: string | null;
  ownerEmail: string | null;
  ownerName: string | null;
  photoUrl?: string | null;
}): Promise<boolean> {
  if (!mailProvider()) return false;
  try {
    const admins = await prisma.adminUser.findMany({ where: { isActive: true }, select: { email: true } });
    if (admins.length === 0) return false;
    return await sendMail({
      to: admins.map((a) => a.email),
      tag: "moderator-new-listing",
      ...admin.moderatorNewListing(opts),
    });
  } catch {
    return false;
  }
}

export async function sendBroadcastEmail(opts: {
  to: string;
  name: string | null;
  subject: string;
  body: string;
  trackingUrl?: string;
}): Promise<boolean> {
  return sendMail({ to: opts.to, tag: "broadcast", ...admin.broadcast(opts) });
}

export async function sendTicketReplyEmail(opts: {
  to: string;
  name: string;
  subject: string;
  ticketId: string;
  body: string;
}): Promise<boolean> {
  return sendMail({ to: opts.to, tag: "ticket-reply", ...admin.ticketReply(opts) });
}

/** The confirmation carries no text from the form (see templates/admin.ts). */
export async function sendTicketConfirmationEmail(opts: {
  to: string;
  name: string;
  subject: string;
  ticketId: string;
}): Promise<boolean> {
  return sendMail({
    to: opts.to,
    tag: "ticket-confirmation",
    idempotencyKey: `ticket-confirmation:${opts.ticketId}`,
    ...admin.ticketConfirmation({ ticketId: opts.ticketId }),
  });
}
