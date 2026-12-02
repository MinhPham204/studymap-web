import keycloak from './keycloak';
import { API_BACKEND_CONFIG } from '../constants/api-config';

export interface NotificationPushEvent {
  notificationId: string;
  receiverId: string;
  title: string;
  content: string;
  eventType: string;
  createdAt: string;
  referenceId?: string;
  referenceType?: string;
}

type MessageCallback = (event: NotificationPushEvent) => void;
type ErrorCallback = (error: Event) => void;
type StateChangeCallback = (connected: boolean) => void;

export class NotificationSSEService {
  private backendUrl: string;
  private eventSource: EventSource | null = null;
  private reconnectDelay = 3000; // Start at 3 seconds
  private maxReconnectDelay = 30000; // Cap at 30 seconds
  private reconnectTimer: NodeJS.Timeout | null = null;
  private messageCallbacks: MessageCallback[] = [];
  private errorCallbacks: ErrorCallback[] = [];
  private stateChangeCallbacks: StateChangeCallback[] = [];
  private isConnecting = false;
  private isManuallyDisconnected = false;
  private tokenRefreshListener: (() => void) | null = null;

  constructor(backendUrl: string = API_BACKEND_CONFIG.BASE_URL) {
    this.backendUrl = backendUrl;
  }

  /**
   * Connect to the SSE endpoint with the current JWT token
   */
  connect(): void {
    if (this.eventSource || this.isConnecting || !keycloak.authenticated) {
      return;
    }

    this.isConnecting = true;
    this.isManuallyDisconnected = false;

    try {
      const token = keycloak.token;
      if (!token) {
        console.warn(
          'NotificationSSE: No token available, cannot connect to SSE',
        );
        this.isConnecting = false;
        return;
      }

      const sseUrl = `${this.backendUrl}/notification/api/v1/notifications/stream?token=${encodeURIComponent(token)}`;
      this.eventSource = new EventSource(sseUrl);

      this.eventSource.onopen = () => {
        console.debug('NotificationSSE: Connected to SSE stream');
        this.reconnectDelay = 3000; // Reset delay on successful connection
        this.isConnecting = false;
        this.notifyStateChange(true);
      };

      const handleIncomingEvent = (event: MessageEvent) => {
        try {
          const data = JSON.parse(event.data);
          const notification: NotificationPushEvent = {
            notificationId: data.notificationId,
            receiverId: data.receiverId,
            title: data.title,
            content: data.content,
            eventType: data.eventType,
            createdAt: data.createdAt,
            referenceId: data.referenceId,
            referenceType: data.referenceType,
          };
          this.notifyMessage(notification);
        } catch (error) {
          console.error('Failed to parse SSE message:', error);
        }
      };

      this.eventSource.addEventListener(
        'notification',
        handleIncomingEvent as EventListener,
      );
      this.eventSource.onmessage = handleIncomingEvent;

      this.eventSource.onerror = (error: Event) => {
        console.error('NotificationSSE: Error', error);
        this.notifyError(error);
        this.handleConnectionError();
      };

      // Listen to token refresh events
      this.setupTokenRefreshListener();
    } catch (error) {
      console.error('Failed to create EventSource:', error);
      this.isConnecting = false;
      this.scheduleReconnect();
    }
  }

  /**
   * Disconnect from SSE and cancel any pending reconnections
   */
  disconnect(): void {
    this.isManuallyDisconnected = true;

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }

    this.removeTokenRefreshListener();
    this.notifyStateChange(false);
    console.debug('NotificationSSE: Disconnected');
  }

  /**
   * Register a callback for incoming notification messages
   */
  onMessage(callback: MessageCallback): () => void {
    this.messageCallbacks.push(callback);
    return () => {
      this.messageCallbacks = this.messageCallbacks.filter((item) => item !== callback);
    };
  }

  /**
   * Register a callback for connection errors
   */
  onError(callback: ErrorCallback): () => void {
    this.errorCallbacks.push(callback);
    return () => {
      this.errorCallbacks = this.errorCallbacks.filter((item) => item !== callback);
    };
  }

  /**
   * Register a callback for connection state changes
   */
  onStateChange(callback: StateChangeCallback): () => void {
    this.stateChangeCallbacks.push(callback);
    return () => {
      this.stateChangeCallbacks = this.stateChangeCallbacks.filter((item) => item !== callback);
    };
  }

  /**
   * Check if currently connected to SSE
   */
  isConnected(): boolean {
    return this.eventSource !== null && !this.isConnecting;
  }

  /**
   * Manually trigger reconnection
   */
  reconnect(): void {
    this.disconnect();
    this.reconnectDelay = 3000; // Reset delay for manual reconnect
    this.connect();
  }

  /**
   * Handle token refresh by reconnecting with the new token
   */
  private handleTokenRefresh(): void {
    console.debug('NotificationSSE: Token refreshed, reconnecting...');
    this.reconnect();
  }

  /**
   * Handle connection errors with exponential backoff
   */
  private handleConnectionError(): void {
    if (this.isManuallyDisconnected) {
      return;
    }

    this.notifyStateChange(false);
    this.isConnecting = false;

    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }

    this.scheduleReconnect();
  }

  /**
   * Schedule a reconnection with exponential backoff
   */
  private scheduleReconnect(): void {
    if (this.isManuallyDisconnected) {
      return;
    }

    console.debug(
      `NotificationSSE: Reconnecting in ${this.reconnectDelay}ms...`,
    );

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
      // Double the delay for next attempt, capping at 30 seconds
      this.reconnectDelay = Math.min(
        this.reconnectDelay * 2,
        this.maxReconnectDelay,
      );
    }, this.reconnectDelay);
  }

  /**
   * Setup listener for Keycloak token refresh events
   */
  private setupTokenRefreshListener(): void {
    if (this.tokenRefreshListener) {
      return; // Already set up
    }

    this.tokenRefreshListener = () => {
      this.handleTokenRefresh();
    };

    keycloak.onTokenExpired = this.tokenRefreshListener;
  }

  /**
   * Remove token refresh listener
   */
  private removeTokenRefreshListener(): void {
    if (this.tokenRefreshListener) {
      keycloak.onTokenExpired = undefined;
      this.tokenRefreshListener = null;
    }
  }

  /**
   * Notify all message callbacks
   */
  private notifyMessage(notification: NotificationPushEvent): void {
    this.messageCallbacks.forEach((callback) => {
      try {
        callback(notification);
      } catch (error) {
        console.error('Error in message callback:', error);
      }
    });
  }

  /**
   * Notify all error callbacks
   */
  private notifyError(error: Event): void {
    this.errorCallbacks.forEach((callback) => {
      try {
        callback(error);
      } catch (error) {
        console.error('Error in error callback:', error);
      }
    });
  }

  /**
   * Notify all state change callbacks
   */
  private notifyStateChange(connected: boolean): void {
    this.stateChangeCallbacks.forEach((callback) => {
      try {
        callback(connected);
      } catch (error) {
        console.error('Error in state change callback:', error);
      }
    });
  }
}

// Export singleton instance
export const notificationSSEService = new NotificationSSEService();
