import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/parking-auth";

export const dynamic = "force-dynamic";

// Test page for the Google Sheet connection.
// Open /api/admin/parking/sheet-test in the browser while signed in to
// /admin/parking. It never changes the sheet and never shows the password.
export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json(
      { error: "Sign in at /admin/parking first, then open this page again." },
      { status: 401 },
    );
  }

  const url = (process.env.PARKING_SHEET_WEBHOOK_URL ?? "").trim();
  const secret = (process.env.PARKING_SHEET_SECRET ?? "").trim();

  const report: Record<string, unknown> = {
    urlIsSet: Boolean(url),
    secretIsSet: Boolean(secret),
    urlStartsCorrectly: url.startsWith("https://script.google.com/macros/s/"),
    urlEndsWithExec: url.endsWith("/exec"),
    secretLength: secret.length,
  };

  if (!url || !secret) {
    report.result =
      "The website cannot see the settings. Check the names on your hosting and redeploy.";
    return NextResponse.json(report);
  }

  try {
    // Sends a test with no booking, so the script answers without
    // touching the sheet: "Unauthorized" = wrong password,
    // "Missing reservation id" = password correct, connection works.
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret, action: "test", reservation: {} }),
      redirect: "follow",
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });

    const text = await response.text();
    report.httpStatus = response.status;
    report.scriptReplied = text.slice(0, 300);

    if (text.includes("Missing reservation id")) {
      report.result = "WORKING: the website reached the script and the password matches.";
    } else if (text.includes("Unauthorized")) {
      report.result =
        "PASSWORD MISMATCH: PARKING_SHEET_SECRET does not match the SECRET line in Code.gs.";
    } else if (text.trim().startsWith("<")) {
      report.result =
        "GOOGLE RETURNED A WEB PAGE: check the URL and that the deployment has 'Who has access: Anyone'.";
    } else {
      report.result = "UNEXPECTED REPLY: send this whole page to Claude.";
    }
  } catch (error) {
    report.result = "COULD NOT REACH GOOGLE";
    report.error = error instanceof Error ? error.message : String(error);
  }

  return NextResponse.json(report);
}
