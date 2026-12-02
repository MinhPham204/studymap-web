import { useEffect, useState, useCallback } from 'react';
import { useKeycloak } from '../lib/keycloak-provider';
import {
  notificationSSEService,
  type NotificationPushEvent,
} from '../service/notification-sse.service';

interface UseNotificationSSEOptions {
  onNotification?: (event: NotificationPushEvent) => void;
}

export function useNotificationSSE({
  onNotification,
}: UseNotificationSSEOptions = {}) {
  const { keycloak } = useKeycloak();
  const [isConnected, setIsConnected] = useState(false);

  const handleNotification = useCallback(
    (event: NotificationPushEvent) => {
      if (onNotification) {
        onNotification(event);
      }
    },
    [onNotification],
  );

  useEffect(() => {
    // Only connect if authenticated
    if (!keycloak?.authenticated) {
      notificationSSEService.disconnect();
      return;
    }

    // Register callbacks
    const unsubscribeMessage = notificationSSEService.onMessage(handleNotification);
    const unsubscribeStateChange = notificationSSEService.onStateChange(setIsConnected);

    // Connect to SSE
    void notificationSSEService.connect();

    // Cleanup on unmount
    return () => {
      unsubscribeMessage();
      unsubscribeStateChange();
      notificationSSEService.disconnect();
    };
  }, [keycloak?.authenticated, handleNotification]);

  return {
    isConnected,
  };
}
