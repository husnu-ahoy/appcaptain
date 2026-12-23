import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { rejectCrossSite } from "../guard";
import { callAuthApi, REFRESH_COOKIE, sessionRefused, sessionResponse } from "../upstream";

export const maxDuration = 30;

export async function POST(req: Request) {
  const refused = rejectCrossSite(req, { json: false });
  if (refused) return refused;
  const jar = await cookies();
  const refreshToken = jar.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) {
    return NextResponse.json({ message: "Oturum süresi doldu" }, { status: 401 });
  }

  const { ok, status, data } = await callAuthApi("refresh", { body: JSON.stringify({ refreshToken }) });
  if (ok) return sessionResponse(data);
  const response = NextResponse.json(data, { status });
  if (sessionRefused(status)) response.cookies.delete(REFRESH_COOKIE);
  return response;
}
