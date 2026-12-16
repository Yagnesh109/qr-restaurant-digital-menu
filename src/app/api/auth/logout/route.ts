import { NextRequest } from "next/server";
import { ok } from "@/lib/api-response";
import { clearAuthCookies } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const portal = req.nextUrl.searchParams.get("portal");
  await clearAuthCookies(
    portal === "admin" ? "admin" : portal === "owner" ? "owner" : undefined
  );
  return ok({ message: "Signed out." });
}
