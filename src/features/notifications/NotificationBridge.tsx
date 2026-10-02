import { useEffect } from "react";
import { useAuth } from "@clerk/expo";
import { router } from "expo-router";
import * as Notifications from "expo-notifications";
/** Push opens the current account inbox; no arbitrary URL or another user's booking is trusted. */
export function NotificationBridge() {
  const { isSignedIn } = useAuth();
  useEffect(() => {
    if (!isSignedIn) return;
    let disposed = false;
    function open(response: Notifications.NotificationResponse) {
      if (
        !disposed &&
        response.notification.request.content.data?.screen === "notifications"
      )
        router.push("/notifications");
    }
    const subscription =
      Notifications.addNotificationResponseReceivedListener(open);
    void Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response && !disposed) {
          open(response);
          void Notifications.clearLastNotificationResponseAsync();
        }
      })
      .catch(() => {});
    return () => {
      disposed = true;
      subscription.remove();
    };
  }, [isSignedIn]);
  return null;
}
