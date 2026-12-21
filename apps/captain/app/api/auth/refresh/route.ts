import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { noStore, rejectCrossSite, refreshCookieAge } from "../guard";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const REFRESH_COOKIE = "gyb_refresh";

export async function POST(req: Request) {
  const refused = rejectCrossSite(req, { json: false });
  if (refused) return refused;
  const jar = await cookies();
  const refreshToken = jar.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) {
    return NextResponse.json({ message: "Oturum süresi doldu" }, { status: 401 });
  }

  const res = await fetch(`${API}/api/v1/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });
  const data = await res.json().catch(() => ({ message: "Sunucu hatası" }));
  if (!res.ok) {
    const response = NextResponse.json(data, { status: res.status });
    response.cookies.delete(REFRESH_COOKIE);
    return response;
  }

  const response = NextResponse.json({
    accessToken: data.accessToken,
    user: data.user,
    session: data.session,
  });

  if (data.refreshToken) {
    response.cookies.set(REFRESH_COOKIE, data.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      ...refreshCookieAge(data.session),
    });
  }

  return noStore(response);
}
