import { useEffect, useRef, useState, useCallback } from "react";
import { queryClient } from "@/lib/queryClient";

interface RealtimeEvent {
  type: string;
  channel: string;
  data: any;
  timestamp: number;
}

interface RealtimeConnection {
  connected: boolean;
  authenticated: boolean;
  userId: number | null;
}

type EventHandler = (event: RealtimeEvent) => void;

class RealtimeClient {
  private ws: WebSocket | null = null;
  private eventHandlers: Map<string, Set<EventHandler>> = new Map();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingInterval: ReturnType<typeof setInterval> | null = null;
  private subscribedChannels: Set<string> = new Set(["global", "timesheets", "jobs", "invoices", "financial"]);
  private connectionState: RealtimeConnection = {
    connected: false,
    authenticated: false,
    userId: null,
  };
  private connectionListeners: Set<(state: RealtimeConnection) => void> = new Set();

  connect() {
    if (this.ws?.readyState === WebSocket.OPEN || this.ws?.readyState === WebSocket.CONNECTING) {
      return;
    }

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    try {
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        console.log("[Realtime] Connected");
        this.reconnectAttempts = 0;
        this.connectionState.connected = true;
        this.notifyConnectionListeners();
        
        this.subscribedChannels.forEach((channel) => {
          this.subscribe(channel);
        });

        this.pingInterval = setInterval(() => {
          if (this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ type: "ping" }));
          }
        }, 25000);
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this.handleMessage(data);
        } catch (error) {
          console.error("[Realtime] Failed to parse message:", error);
        }
      };

      this.ws.onclose = (event) => {
        console.log("[Realtime] Disconnected", event.code, event.reason);
        this.cleanup();
        this.connectionState.connected = false;
        this.connectionState.authenticated = false;
        this.notifyConnectionListeners();
        this.scheduleReconnect();
      };

      this.ws.onerror = (error) => {
        console.error("[Realtime] WebSocket error:", error);
      };
    } catch (error) {
      console.error("[Realtime] Failed to connect:", error);
      this.scheduleReconnect();
    }
  }

  private handleMessage(data: any) {
    switch (data.type) {
      case "connected":
        this.connectionState.authenticated = data.data?.authenticated !== false;
        this.connectionState.userId = data.data?.userId || null;
        this.notifyConnectionListeners();
        break;

      case "subscribed":
        console.log("[Realtime] Subscribed to", data.channel);
        break;

      case "unsubscribed":
        console.log("[Realtime] Unsubscribed from", data.channel);
        break;

      case "pong":
        break;

      case "timeEntry":
      case "job":
      case "invoice":
      case "vendorBill":
      case "budget":
      case "notification":
      case "dashboardRefresh":
      case "scopeAnalysisProgress":
      case "visualAnalysisEvent":
        this.dispatchEvent(data as RealtimeEvent);
        break;

      default:
        if (data.channel) {
          this.dispatchEvent(data as RealtimeEvent);
        }
    }
  }

  private dispatchEvent(event: RealtimeEvent) {
    const handlers = this.eventHandlers.get(event.type);
    if (handlers) {
      handlers.forEach((handler) => handler(event));
    }

    const allHandlers = this.eventHandlers.get("*");
    if (allHandlers) {
      allHandlers.forEach((handler) => handler(event));
    }
  }

  private cleanup() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }

    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.log("[Realtime] Max reconnect attempts reached");
      return;
    }

    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts);
    this.reconnectAttempts++;

    console.log(`[Realtime] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`);
    this.reconnectTimer = setTimeout(() => this.connect(), delay);
  }

  subscribe(channel: string) {
    this.subscribedChannels.add(channel);
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "subscribe", channel }));
    }
  }

  unsubscribe(channel: string) {
    this.subscribedChannels.delete(channel);
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "unsubscribe", channel }));
    }
  }

  on(eventType: string, handler: EventHandler) {
    if (!this.eventHandlers.has(eventType)) {
      this.eventHandlers.set(eventType, new Set());
    }
    this.eventHandlers.get(eventType)!.add(handler);
  }

  off(eventType: string, handler: EventHandler) {
    const handlers = this.eventHandlers.get(eventType);
    if (handlers) {
      handlers.delete(handler);
    }
  }

  onConnectionChange(listener: (state: RealtimeConnection) => void) {
    this.connectionListeners.add(listener);
    listener(this.connectionState);
    return () => this.connectionListeners.delete(listener);
  }

  private notifyConnectionListeners() {
    this.connectionListeners.forEach((listener) => listener({ ...this.connectionState }));
  }

  disconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.cleanup();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  getConnectionState() {
    return { ...this.connectionState };
  }
}

export const realtimeClient = new RealtimeClient();

export function useRealtime() {
  const [connected, setConnected] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    realtimeClient.connect();

    const unsubscribe = realtimeClient.onConnectionChange((state) => {
      setConnected(state.connected);
      setAuthenticated(state.authenticated);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  return {
    connected,
    authenticated,
    subscribe: realtimeClient.subscribe.bind(realtimeClient),
    unsubscribe: realtimeClient.unsubscribe.bind(realtimeClient),
  };
}

export function useRealtimeEvent(eventType: string, handler: EventHandler) {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    const wrappedHandler: EventHandler = (event) => {
      handlerRef.current(event);
    };

    realtimeClient.on(eventType, wrappedHandler);
    return () => realtimeClient.off(eventType, wrappedHandler);
  }, [eventType]);
}

export function useRealtimeInvalidation(queryKeys: string[][]) {
  useRealtimeEvent("timeEntry", (event) => {
    if (queryKeys.some((keys) => keys.includes("/api/time-entries") || keys.includes("/api/timesheets/live"))) {
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
      queryClient.invalidateQueries({ queryKey: ["/api/timesheets/live"] });
    }
  });

  useRealtimeEvent("job", (event) => {
    if (queryKeys.some((keys) => keys.includes("/api/jobtread/cached-jobs") || keys.includes("/api/jobs"))) {
      queryClient.invalidateQueries({ queryKey: ["/api/jobtread/cached-jobs"] });
    }
  });

  useRealtimeEvent("invoice", (event) => {
    if (queryKeys.some((keys) => keys.includes("/api/invoices"))) {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
    }
  });

  useRealtimeEvent("vendorBill", (event) => {
    if (queryKeys.some((keys) => keys.includes("/api/vendor-bills"))) {
      queryClient.invalidateQueries({ queryKey: ["/api/vendor-bills"] });
    }
  });

  useRealtimeEvent("budget", (event) => {
    if (queryKeys.some((keys) => keys.includes("/api/budgets"))) {
      queryClient.invalidateQueries({ queryKey: ["/api/budgets"] });
    }
  });

  useRealtimeEvent("dashboardRefresh", () => {
    queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
  });
}

export function useRealtimeTimesheets() {
  useRealtimeEvent("timeEntry", () => {
    queryClient.invalidateQueries({ queryKey: ["/api/timesheets/live"] });
    queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
  });
}

export function useRealtimeJobs() {
  useRealtimeEvent("job", () => {
    queryClient.invalidateQueries({ queryKey: ["/api/jobtread/cached-jobs"] });
  });
}
