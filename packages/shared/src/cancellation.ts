import { ISTANBUL_FREE_CANCELLATION_DAYS, isIstanbulBoat, type IstanbulCancellationPolicy } from "./istanbul";

/**
 * What a boat's cancellation choice means for the guest. The captain picks
 * "Esnek / Orta / Katı"; those names stay in the panel, the guest only reads the days.
 */
export interface CancellationTerms {
  /** Free until this many days before the tour. */
  freeDays: number;
  /** Refund after that, in percent. */
  lateRefund: 0 | 50;
}

/** Outside İstanbul: the same terms the captain reads in the price step (coastal-pricing.tsx). */
const COASTAL_TERMS: Record<IstanbulCancellationPolicy, CancellationTerms> = {
  flexible: { freeDays: 1, lateRefund: 50 },
  moderate: { freeDays: 5, lateRefund: 50 },
  strict: { freeDays: 14, lateRefund: 0 },
};

/** The boat's terms; null when the captain has not chosen (or an old record holds something else). */
export function cancellationTerms(rules: Record<string, unknown> | null | undefined): CancellationTerms | null {
  const policy = rules?.cancellation_policy;
  if (typeof policy !== "string" || !Object.hasOwn(COASTAL_TERMS, policy)) return null;
  const key = policy as IstanbulCancellationPolicy;
  return isIstanbulBoat(rules) ? { freeDays: ISTANBUL_FREE_CANCELLATION_DAYS[key], lateRefund: 0 } : COASTAL_TERMS[key];
}

/** "3 gün öncesine kadar ücretsiz iptal" */
export const cancellationTitle = (t: CancellationTerms): string => `${t.freeDays} gün öncesine kadar ücretsiz iptal`;

/** The same in full, with what happens after the free days. */
export const cancellationSentence = (t: CancellationTerms): string =>
  `Turdan ${t.freeDays} gün öncesine kadar ücretsiz iptal, tam iade. ` +
  (t.lateRefund ? `Daha geç iptalde ücretin %${t.lateRefund}’si iade edilir.` : `${t.freeDays} günden az kaldığında iade yapılmaz.`);
