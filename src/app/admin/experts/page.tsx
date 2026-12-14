import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import AdminExpertsClient from "./AdminExpertsClient";

export default async function AdminExpertsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/admin");

  return <AdminExpertsClient />;
}
