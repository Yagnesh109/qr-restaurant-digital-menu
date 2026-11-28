import { ok } from "@/lib/api-response";
import { clearAuthCookies } from "@/lib/auth";

export async function POST() {
  await clearAuthCookies();
  return ok({ message: "Signed out." });
}
