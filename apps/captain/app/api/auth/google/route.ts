import { NextResponse } from "next/server";
import { noStore, rejectCrossSite, refreshCookieAge } from "../guard";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const REFRESH_COOKIE = "gyb_refresh";

export async function POST(req: Request) {
  const refused = rejectCrossSite(req, { json: true });
  if (refused) return refused;
  const res = await fetch(`${API}/api/v1/auth/google`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: await req.text(),
  });
  const data = await res.json().catch(() => ({ message: "Sunucu hatası" }));
  if (!res.ok) {
    return NextResponse.json(data, { status: res.status });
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
