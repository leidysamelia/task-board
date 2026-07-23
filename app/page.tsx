import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { AppShell } from "@/components/AppShell";

export default async function Home() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return <AppShell user={user} />;
}
