import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api-response";
import { getPublicRestaurantData } from "@/lib/menu-service";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const menuId = req.nextUrl.searchParams.get("menu") || undefined;
  const result = await getPublicRestaurantData({ slug, menuId });

  if (result.state === "not_found") {
    return fail("Restaurant not found.", 404);
  }
  return ok(result);
}
