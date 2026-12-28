import { OwnerProvider } from "@/components/owner/OwnerContext";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <OwnerProvider>{children}</OwnerProvider>;
}
