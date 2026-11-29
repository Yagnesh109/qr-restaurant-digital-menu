import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api-response";
import { assertMenuOwnership, getCurrentUser } from "@/lib/auth";
import { unpublishMenu } from "@/lib/menu-service";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const owned = await assertMenuOwnership(id, user.id);
  if (!owned) return fail("Menu not found.", 404);

  await unpublishMenu(owned.menu.id);
  return ok({ message: "Menu unpublished and reverted to draft." });
}
