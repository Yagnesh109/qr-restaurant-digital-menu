import { renderPublicResult } from "@/components/PublicMenuResult";
import { getPublicRestaurantData } from "@/lib/menu-service";

export const dynamic = "force-dynamic";

export default async function PublicSlugMenuPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ menu?: string; table?: string }>;
}) {
  const { slug } = await params;
  const query = await searchParams;

  const result = await getPublicRestaurantData({
    slug,
    menuId: query.menu,
  });

  return renderPublicResult(result, {
    menuId: query.menu,
    tableLabel: query.table || null,
  });
}
