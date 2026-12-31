import { getAdminSession } from "@/lib/admin-session";
import AdminDashboardClient from "@/components/admin/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getAdminSession();
  return <AdminDashboardClient initialUnlocked={Boolean(session)} />;
}
