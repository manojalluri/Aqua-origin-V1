import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/server/auth";
import { AdminShell } from "@/components/AdminShell";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin", robots: { index: false } };
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser("admin");
  if (!user) redirect("/admin/login");
  return <AdminShell user={user}>{children}</AdminShell>;
}
