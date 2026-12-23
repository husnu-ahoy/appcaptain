import { NextResponse } from "next/server";
import { noStore, rejectCrossSite } from "../guard";
import { callAuthApi, sessionResponse } from "../upstream";

export const maxDuration = 30;

/**
 * Password change. The API revokes every refresh token of the captain and
 * returns a fresh session; this handler stores the new refresh token in the
 * app's own httpOnly cookie, so this device stays signed in.
 */
export async function POST(req: Request) {
  const refused = rejectCrossSite(req, { json: true });
  if (refused) return refused;
  const authorization = req.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return NextResponse.json({ message: "Oturumunun süresi doldu. Lütfen tekrar giriş yap." }, { status: 401 });
  }

  const { ok, status, data } = await callAuthApi("change-password", { body: await req.text(), authorization });
  return ok ? sessionResponse(data) : noStore(NextResponse.json(data, { status }));
}
