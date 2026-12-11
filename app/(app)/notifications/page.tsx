import { NotificationsPage } from "@/components/Notifications";
import { NotificationSettings } from "@/components/Stage5";

export const metadata = { title: "Notifikasi" };

export default function NotificationsRoute() {
  return (
    <div className="space-y-6">
      <NotificationSettings />
      <NotificationsPage />
    </div>
  );
}
