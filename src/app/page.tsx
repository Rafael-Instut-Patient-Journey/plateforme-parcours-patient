import { redirect } from "next/navigation";
import { ROLE_HOME } from "@/modules/auth/roles";
import { getCurrentUser } from "@/modules/auth/session";

/** No landing page: visitors go to the login page, signed-in users to their space. */
export default async function RootPage() {
  const user = await getCurrentUser();
  redirect(user ? ROLE_HOME[user.role] : "/login");
}
