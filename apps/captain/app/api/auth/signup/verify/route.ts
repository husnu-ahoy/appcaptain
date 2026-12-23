import { NextResponse } from "next/server";
import { rejectCrossSite } from "../../guard";
import { callAuthApi, sessionResponse } from "../../upstream";

export const maxDuration = 30;

/** Kayıt, 2. adım: doğru kod hesabı açar ve oturumu başlatır. */
export async function POST(req: Request) {
  const refused = rejectCrossSite(req, { json: true });
  if (refused) return refused;
  const { ok, status, data } = await callAuthApi("signup/verify", { body: await req.text() });
  return ok ? sessionResponse(data) : NextResponse.json(data, { status });
}
