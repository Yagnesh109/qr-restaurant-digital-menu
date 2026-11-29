import { renderPublicResult } from "@/components/PublicMenuResult";
import { getPublicRestaurantData } from "@/lib/menu-service";

export const dynamic = "force-dynamic";

export default async function PublicShortCodeMenuPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ menu?: string; table?: string }>;
}) {
  const { code } = await params;
  const query = await searchParams;

  const result = await getPublicRestaurantData({
    shortCode: code,
    menuId: query.menu,
  });

  return renderPublicResult(result, {
    menuId: query.menu,
    tableLabel: query.table || null,
  });
}
