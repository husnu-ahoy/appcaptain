import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { callAuthApi, REFRESH_COOKIE, sessionRefused, sessionResponse } from "../upstream";

export const maxDuration = 30;

/** Returns the current session when a refresh cookie exists; otherwise authenticated: false. */
export async function GET() {
  const jar = await cookies();
  const refreshToken = jar.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) {
    return NextResponse.json({ authenticated: false });
  }

  const { ok, status, data } = await callAuthApi("refresh", { body: JSON.stringify({ refreshToken }) });
  if (ok) return sessionResponse(data, { authenticated: true });
  const response = NextResponse.json({ authenticated: false, message: data.message }, { status: 200 });
  if (sessionRefused(status)) response.cookies.delete(REFRESH_COOKIE);
  return response;
}
