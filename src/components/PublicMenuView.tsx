"use client";

import { useState } from "react";
import { PublicMenuRenderer } from "@/components/PublicMenuRenderer";
import type { PublishedMenuSnapshot } from "@/types/menu";

export function PublicMenuView({
  initialMenus,
  initialMenuId,
  tableLabel,
}: {
  initialMenus: PublishedMenuSnapshot[];
  initialMenuId: string;
  tableLabel?: string | null;
}) {
  const [selectedMenuId, setSelectedMenuId] = useState(initialMenuId);
  const activeMenu =
    initialMenus.find((m) => m.menuId === selectedMenuId) || initialMenus[0];

  return (
    <PublicMenuRenderer
      snapshot={activeMenu}
      allMenus={initialMenus.map((m) => ({
        menuId: m.menuId,
        menuName: m.menuName,
      }))}
      onSelectMenu={setSelectedMenuId}
      tableLabel={tableLabel}
    />
  );
}
