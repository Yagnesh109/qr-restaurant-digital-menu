import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api-response";
import { assertMenuOwnership, getCurrentUser } from "@/lib/auth";
import { publishMenu } from "@/lib/menu-service";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const owned = await assertMenuOwnership(id, user.id);
  if (!owned) return fail("Menu not found.", 404);

  if (owned.restaurant.status !== "approved") {
    return fail("Only Active (approved) restaurants can publish menus.", 403);
  }

  const snapshot = await publishMenu(owned.menu.id);
  if (!snapshot) return fail("Unable to publish menu.", 500);

  return ok({
    message: "Menu published live!",
    snapshot,
  });
}
