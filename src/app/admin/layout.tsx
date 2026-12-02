import { requireProfile } from "@/lib/auth";
import { Shell } from "@/components/shell";

const NAV = [
  { href: "/admin", label: "Tableau de bord" },
  { href: "/admin/faq", label: "FAQ" },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireProfile(["admin"]);
  return (
    <Shell profile={profile} nav={NAV}>
      {children}
    </Shell>
  );
}
