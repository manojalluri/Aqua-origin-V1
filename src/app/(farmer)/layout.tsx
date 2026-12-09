import { redirect } from "next/navigation";
import { getUser } from "@/server/auth";
import { FarmerShell } from "@/components/FarmerShell";

export const dynamic = "force-dynamic";
export default async function FarmerLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser("farmer");
  if (!user) redirect("/login");
  return <FarmerShell name={user.name}>{children}</FarmerShell>;
}
