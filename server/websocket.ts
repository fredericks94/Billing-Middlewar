import { WebSocketServer, WebSocket } from "ws";
import type { Server } from "http";
import type { IncomingMessage } from "http";
import { parse as parseUrl } from "url";
import { parse as parseCookie } from "cookie";

interface Client {
  ws: WebSocket;
  userId: number | null;
  role: string | null;
  channels: Set<string>;
  isAlive: boolean;
}

interface RealtimeEvent {
  type: string;
  channel: string;
  data: any;
  timestamp: number;
}

export interface VisualAnalysisEvent {
  type: 'scan_start' | 'scan_line' | 'corner_detected' | 'wall_measured' | 'room_identified' | 'page_complete';
  pageNumber: number;
  timestamp: number;
  scanProgress?: number;
  corners?: Array<{ x: number; y: number; label?: string }>;
  wall?: { 
    start: { x: number; y: number }; 
    end: { x: number; y: number }; 
    lengthMm: number;
    label?: string;
  };
  room?: {
    name: string;
    polygon: Array<{ x: number; y: number }>;
    areaSqm: number;
    color: string;
  };
}

class RealtimeService {
  private wss: WebSocketServer | null = null;
  private clients: Map<WebSocket, Client> = new Map();
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private sessionStore: any = null;

  initialize(server: Server, sessionStore?: any) {
    this.sessionStore = sessionStore;
    
    this.wss = new WebSocketServer({ 
      server,
      path: "/ws",
      verifyClient: (info, callback) => {
        callback(true);
      }
    });

    this.wss.on("connection", (ws, request) => {
      this.handleConnection(ws, request);
    });

    this.heartbeatInterval = setInterval(() => {
      this.clients.forEach((client, ws) => {
        if (!client.isAlive) {
          this.clients.delete(ws);
          return ws.terminate();
        }
        client.isAlive = false;
        ws.ping();
      });
    }, 30000);

    this.wss.on("close", () => {
      if (this.heartbeatInterval) {
        clearInterval(this.heartbeatInterval);
      }
    });

    console.log("[WebSocket] Realtime service initialized on /ws");
  }

  private async handleConnection(ws: WebSocket, request: IncomingMessage) {
    const client: Client = {
      ws,
      userId: null,
      role: null,
      channels: new Set(["global"]),
      isAlive: true
    };

    this.clients.set(ws, client);

    const cookies = request.headers.cookie ? parseCookie(request.headers.cookie) : {};
    const sessionId = cookies["connect.sid"];
    
    if (sessionId && this.sessionStore) {
      const sid = sessionId.split(".")[0].replace("s:", "");
      this.sessionStore.get(sid, (err: any, session: any) => {
        if (!err && session && session.userId) {
          client.userId = session.userId;
          client.role = session.role || null;
          client.channels.add(`user:${session.userId}`);
          
          ws.send(JSON.stringify({
            type: "connected",
            data: { 
              userId: session.userId,
              role: session.role,
              channels: Array.from(client.channels)
            }
          }));
        } else {
          ws.send(JSON.stringify({
            type: "connected",
            data: { authenticated: false }
          }));
        }
      });
    } else {
      ws.send(JSON.stringify({
        type: "connected",
        data: { authenticated: false }
      }));
    }

    ws.on("pong", () => {
      client.isAlive = true;
    });

    ws.on("message", (data) => {
      try {
        const message = JSON.parse(data.toString());
        this.handleMessage(client, message);
      } catch (error) {
        console.error("[WebSocket] Invalid message:", error);
      }
    });

    ws.on("close", () => {
      this.clients.delete(ws);
    });

    ws.on("error", (error) => {
      console.error("[WebSocket] Client error:", error);
      this.clients.delete(ws);
    });
  }

  private handleMessage(client: Client, message: any) {
    switch (message.type) {
      case "subscribe":
        if (message.channel && this.canAccessChannel(client, message.channel)) {
          client.channels.add(message.channel);
          client.ws.send(JSON.stringify({
            type: "subscribed",
            channel: message.channel
          }));
        }
        break;

      case "unsubscribe":
        if (message.channel && message.channel !== "global") {
          client.channels.delete(message.channel);
          client.ws.send(JSON.stringify({
            type: "unsubscribed",
            channel: message.channel
          }));
        }
        break;

      case "ping":
        client.ws.send(JSON.stringify({ type: "pong" }));
        break;
    }
  }

  private canAccessChannel(client: Client, channel: string): boolean {
    if (channel === "global" || channel === "timesheets" || channel === "jobs") {
      return true;
    }

    if (channel.startsWith("user:")) {
      const userId = parseInt(channel.split(":")[1]);
      return client.userId === userId;
    }

    if (channel.startsWith("job:")) {
      return true;
    }

    const restrictedChannels = ["invoices", "financial", "vendors", "admin"];
    if (restrictedChannels.some(c => channel.startsWith(c))) {
      const allowedRoles = ["admin", "director", "project_manager"];
      return client.role !== null && allowedRoles.includes(client.role);
    }

    return true;
  }

  broadcast(event: Omit<RealtimeEvent, "timestamp">) {
    const fullEvent: RealtimeEvent = {
      ...event,
      timestamp: Date.now()
    };

    const message = JSON.stringify(fullEvent);

    this.clients.forEach((client) => {
      if (client.channels.has(event.channel) && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(message);
      }
    });
  }

  broadcastToUser(userId: number, event: Omit<RealtimeEvent, "timestamp" | "channel">) {
    this.broadcast({
      ...event,
      channel: `user:${userId}`
    });
  }

  broadcastToAll(event: Omit<RealtimeEvent, "timestamp" | "channel">) {
    this.broadcast({
      ...event,
      channel: "global"
    });
  }

  getConnectionCount(): number {
    return this.clients.size;
  }

  getAuthenticatedCount(): number {
    let count = 0;
    this.clients.forEach((client) => {
      if (client.userId !== null) count++;
    });
    return count;
  }
}

export const realtimeService = new RealtimeService();

export function emitTimeEntryUpdate(action: "created" | "updated" | "deleted", timeEntry: any) {
  realtimeService.broadcast({
    type: "timeEntry",
    channel: "timesheets",
    data: { action, timeEntry }
  });

  if (timeEntry.jobId) {
    realtimeService.broadcast({
      type: "timeEntry",
      channel: `job:${timeEntry.jobId}`,
      data: { action, timeEntry }
    });
  }
}

export function emitJobUpdate(action: "created" | "updated" | "deleted", job: any) {
  realtimeService.broadcast({
    type: "job",
    channel: "jobs",
    data: { action, job }
  });

  realtimeService.broadcast({
    type: "job",
    channel: `job:${job.id || job.jobtreadId}`,
    data: { action, job }
  });
}

export function emitInvoiceUpdate(action: "created" | "updated" | "deleted" | "approved" | "rejected", invoice: any) {
  realtimeService.broadcast({
    type: "invoice",
    channel: "invoices",
    data: { action, invoice }
  });
}

export function emitVendorBillUpdate(action: "created" | "updated" | "deleted" | "approved" | "rejected", bill: any) {
  realtimeService.broadcast({
    type: "vendorBill",
    channel: "financial",
    data: { action, bill }
  });

  if (bill.jobId) {
    realtimeService.broadcast({
      type: "vendorBill",
      channel: `job:${bill.jobId}`,
      data: { action, bill }
    });
  }
}

export function emitBudgetUpdate(action: "created" | "updated" | "deleted", budget: any) {
  realtimeService.broadcast({
    type: "budget",
    channel: "financial",
    data: { action, budget }
  });

  if (budget.jobId) {
    realtimeService.broadcast({
      type: "budget",
      channel: `job:${budget.jobId}`,
      data: { action, budget }
    });
  }
}

export function emitNotification(userId: number, notification: { title: string; message: string; type?: string }) {
  realtimeService.broadcastToUser(userId, {
    type: "notification",
    data: notification
  });
}

export function emitDashboardRefresh() {
  realtimeService.broadcastToAll({
    type: "dashboardRefresh",
    data: { refreshedAt: new Date().toISOString() }
  });
}

export function emitScopeAnalysisProgress(jobId: string, progress: { 
  stage: "starting" | "converting_pdf" | "classifying" | "analyzing" | "parsing" | "saving" | "complete" | "failed";
  percent: number;
  message: string;
  details?: string;
  visualEvents?: VisualAnalysisEvent[];
}) {
  realtimeService.broadcast({
    type: "scopeAnalysisProgress",
    channel: `job:${jobId}`,
    data: { jobId, ...progress }
  });
  realtimeService.broadcast({
    type: "scopeAnalysisProgress",
    channel: "global",
    data: { jobId, ...progress }
  });
}

export function emitVisualAnalysisEvent(jobId: string, event: VisualAnalysisEvent) {
  console.log(`[Visual Event] ${event.type} for job ${jobId} on page ${event.pageNumber}`);
  realtimeService.broadcast({
    type: "visualAnalysisEvent",
    channel: `job:${jobId}`,
    data: { jobId, event }
  });
  realtimeService.broadcast({
    type: "visualAnalysisEvent",
    channel: "global",
    data: { jobId, event }
  });
}

export function emitTakeoffItemUpdate(takeoffId: number, item: { id: number; totalQuantity: number; name: string }) {
  realtimeService.broadcast({
    type: "takeoffItemUpdate",
    channel: `takeoff:${takeoffId}`,
    data: { takeoffId, item }
  });
  realtimeService.broadcast({
    type: "takeoffItemUpdate",
    channel: "takeoffs",
    data: { takeoffId, item }
  });
}
