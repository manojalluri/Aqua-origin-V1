import { redirect } from "next/navigation";
import { getUser } from "@/server/auth";

export const dynamic = "force-dynamic";
export default async function Root() {
  redirect((await getUser("farmer")) ? "/home" : "/login");
}
