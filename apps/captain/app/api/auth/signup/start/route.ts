import { NextResponse } from "next/server";
import { rejectCrossSite } from "../../guard";
import { callAuthApi } from "../../upstream";

export const maxDuration = 30;

/** Kayıt, 1. adım: e-postaya doğrulama kodu gider; hesap henüz açılmaz. */
export async function POST(req: Request) {
  const refused = rejectCrossSite(req, { json: true });
  if (refused) return refused;
  const { ok, status, data } = await callAuthApi("signup/start", { body: await req.text() });
  return NextResponse.json(data, { status: ok ? 200 : status });
}
