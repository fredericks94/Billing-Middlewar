// Automatic sync scheduler for emails and cleanup
import * as outlook from "./outlook";
import { storage } from "./storage";

interface SchedulerState {
  emailSyncInterval: ReturnType<typeof setInterval> | null;
  cleanupInterval: ReturnType<typeof setInterval> | null;
  lastEmailSync: Date | null;
  lastCleanup: Date | null;
  isEmailSyncing: boolean;
  isCleaningUp: boolean;
}

const state: SchedulerState = {
  emailSyncInterval: null,
  cleanupInterval: null,
  lastEmailSync: null,
  lastCleanup: null,
  isEmailSyncing: false,
  isCleaningUp: false,
};

// Email sync interval: 30 minutes
const EMAIL_SYNC_INTERVAL_MS = 30 * 60 * 1000;

// Rejected invoice cleanup interval: 24 hours (daily)
const CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;

// Days after which rejected invoices are auto-deleted
const REJECTED_INVOICE_RETENTION_DAYS = 30;

export function getSchedulerStatus() {
  return {
    emailSync: {
      enabled: state.emailSyncInterval !== null,
      intervalMinutes: EMAIL_SYNC_INTERVAL_MS / 60000,
      lastSync: state.lastEmailSync,
      isSyncing: state.isEmailSyncing,
    },
    rejectedCleanup: {
      enabled: state.cleanupInterval !== null,
      intervalHours: CLEANUP_INTERVAL_MS / 3600000,
      retentionDays: REJECTED_INVOICE_RETENTION_DAYS,
      lastCleanup: state.lastCleanup,
      isCleaningUp: state.isCleaningUp,
    },
  };
}

async function performEmailSync() {
  if (state.isEmailSyncing) {
    console.log("[Scheduler] Email sync already in progress, skipping");
    return { skipped: true, reason: "already syncing" };
  }

  state.isEmailSyncing = true;
  console.log("[Scheduler] Starting automatic email sync...");

  try {
    // Check if Outlook is connected first
    const connectionStatus = await outlook.testConnection();
    if (!connectionStatus.connected) {
      console.log("[Scheduler] Outlook not connected, skipping email sync");
      return { success: false, error: "Outlook not connected" };
    }

    state.lastEmailSync = new Date();

    // Call the sync endpoint internally to process emails with full AI extraction
    // The endpoint handles fetching, processing, and saving in one flow
    const response = await fetch("http://localhost:5000/api/scheduler/sync-emails", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
    
    if (response.ok) {
      const result = await response.json();
      console.log(`[Scheduler] Automatic email sync complete: ${result.processed || 0} processed, ${result.failed || 0} failed`);
      return { success: true, ...result };
    } else {
      console.error("[Scheduler] Failed to trigger email processing:", response.status);
      return { success: false, error: `HTTP ${response.status}` };
    }
  } catch (error) {
    console.error("[Scheduler] Email sync error:", error);
    return { success: false, error: String(error) };
  } finally {
    state.isEmailSyncing = false;
  }
}

async function performRejectedCleanup() {
  if (state.isCleaningUp) {
    console.log("[Scheduler] Rejected invoice cleanup already in progress, skipping");
    return { skipped: true, reason: "already cleaning up" };
  }

  state.isCleaningUp = true;
  console.log("[Scheduler] Starting automatic rejected invoice cleanup...");

  try {
    const deletedCount = await storage.deleteOldRejectedEmails(REJECTED_INVOICE_RETENTION_DAYS);

    state.lastCleanup = new Date();

    if (deletedCount > 0) {
      await storage.createAuditLog({
        eventType: "auto_rejected_cleanup",
        payload: { 
          deletedCount,
          retentionDays: REJECTED_INVOICE_RETENTION_DAYS,
          timestamp: state.lastCleanup.toISOString() 
        },
      });
    }

    console.log(`[Scheduler] Rejected invoice cleanup complete: ${deletedCount} invoices deleted (older than ${REJECTED_INVOICE_RETENTION_DAYS} days)`);
    return { success: true, deletedCount };
  } catch (error) {
    console.error("[Scheduler] Rejected cleanup error:", error);
    return { success: false, error: String(error) };
  } finally {
    state.isCleaningUp = false;
  }
}

export function startEmailScheduler() {
  if (state.emailSyncInterval) {
    console.log("[Scheduler] Email scheduler already running");
    return;
  }

  console.log(`[Scheduler] Starting email sync scheduler (every ${EMAIL_SYNC_INTERVAL_MS / 60000} minutes)`);
  
  // Delay initial sync by 30 seconds to allow server to be fully ready
  // This prevents connection errors when calling the sync endpoint
  setTimeout(() => {
    console.log("[Scheduler] Running initial email sync after startup delay...");
    performEmailSync();
  }, 30000);

  // Then schedule regular syncs
  state.emailSyncInterval = setInterval(performEmailSync, EMAIL_SYNC_INTERVAL_MS);
}

export function stopEmailScheduler() {
  if (state.emailSyncInterval) {
    clearInterval(state.emailSyncInterval);
    state.emailSyncInterval = null;
    console.log("[Scheduler] Email scheduler stopped");
  }
}

export function startCleanupScheduler() {
  if (state.cleanupInterval) {
    console.log("[Scheduler] Cleanup scheduler already running");
    return;
  }

  console.log(`[Scheduler] Starting rejected invoice cleanup scheduler (every ${CLEANUP_INTERVAL_MS / 3600000} hours, ${REJECTED_INVOICE_RETENTION_DAYS} day retention)`);
  
  // Run immediately on start
  performRejectedCleanup();

  // Then schedule regular cleanups
  state.cleanupInterval = setInterval(performRejectedCleanup, CLEANUP_INTERVAL_MS);
}

export function stopCleanupScheduler() {
  if (state.cleanupInterval) {
    clearInterval(state.cleanupInterval);
    state.cleanupInterval = null;
    console.log("[Scheduler] Cleanup scheduler stopped");
  }
}

export function startAllSchedulers() {
  console.log("[Scheduler] Starting all automatic sync schedulers...");
  startEmailScheduler();
  startCleanupScheduler();
}

export function stopAllSchedulers() {
  stopEmailScheduler();
  stopCleanupScheduler();
}

// Manual trigger functions for API endpoints
export async function triggerEmailSync() {
  return performEmailSync();
}

export async function triggerCleanup() {
  return performRejectedCleanup();
}
