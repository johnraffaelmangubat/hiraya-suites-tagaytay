import { NextRequest, NextResponse } from "next/server";
import { adminCookie, createAdminToken, verifyAdminPassword } from "@/lib/parking-auth";

export const dynamic = "force-dynamic";
export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as { password?: string };
    if (typeof body.password !== "string" || !verifyAdminPassword(body.password)) return NextResponse.json({ error: "Incorrect password." }, { status: 401 });
    const response = NextResponse.json({ ok: true });
    response.cookies.set(adminCookie.name, createAdminToken(), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: adminCookie.maxAge });
    return response;
  } catch (error) { console.error("[parking admin login]", error); return NextResponse.json({ error: "Admin login is not configured correctly." }, { status: 500 }); }
}
export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(adminCookie.name, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 0 });
  return response;
}
