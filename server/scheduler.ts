// Automatic sync scheduler for emails, JobTread, Xero, and Payment Sync
import * as outlook from "./outlook";
import { JobTreadService } from "./jobtread";
import { storage } from "./storage";
import { paymentSyncService } from "./paymentSyncService";

interface SchedulerState {
  emailSyncInterval: ReturnType<typeof setInterval> | null;
  jobtreadSyncInterval: ReturnType<typeof setInterval> | null;
  paymentSyncInterval: ReturnType<typeof setInterval> | null;
  cleanupInterval: ReturnType<typeof setInterval> | null;
  lastEmailSync: Date | null;
  lastJobtreadSync: Date | null;
  lastPaymentSync: Date | null;
  lastCleanup: Date | null;
  isEmailSyncing: boolean;
  isJobtreadSyncing: boolean;
  isPaymentSyncing: boolean;
  isCleaningUp: boolean;
}

const state: SchedulerState = {
  emailSyncInterval: null,
  jobtreadSyncInterval: null,
  paymentSyncInterval: null,
  cleanupInterval: null,
  lastEmailSync: null,
  lastJobtreadSync: null,
  lastPaymentSync: null,
  lastCleanup: null,
  isEmailSyncing: false,
  isJobtreadSyncing: false,
  isPaymentSyncing: false,
  isCleaningUp: false,
};

// Email sync interval: 30 minutes
const EMAIL_SYNC_INTERVAL_MS = 30 * 60 * 1000;

// JobTread sync interval: 24 hours (daily)
const JOBTREAD_SYNC_INTERVAL_MS = 24 * 60 * 60 * 1000;

// Payment sync interval: 1 hour
const PAYMENT_SYNC_INTERVAL_MS = 60 * 60 * 1000;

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
    jobtreadSync: {
      enabled: state.jobtreadSyncInterval !== null,
      intervalHours: JOBTREAD_SYNC_INTERVAL_MS / 3600000,
      lastSync: state.lastJobtreadSync,
      isSyncing: state.isJobtreadSyncing,
    },
    paymentSync: {
      enabled: state.paymentSyncInterval !== null,
      intervalHours: PAYMENT_SYNC_INTERVAL_MS / 3600000,
      lastSync: state.lastPaymentSync,
      isSyncing: state.isPaymentSyncing,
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

async function performJobtreadSync() {
  if (state.isJobtreadSyncing) {
    console.log("[Scheduler] JobTread sync already in progress, skipping");
    return { skipped: true, reason: "already syncing" };
  }

  state.isJobtreadSyncing = true;
  console.log("[Scheduler] Starting automatic JobTread sync...");

  try {
    const grantKey = process.env.JOBTREAD_GRANT_KEY;
    if (!grantKey) {
      console.log("[Scheduler] JobTread not configured (no grant key), skipping sync");
      return { success: false, error: "JobTread not configured" };
    }

    // Get saved settings for organization ID
    const settings = await storage.getJobtreadSettings();
    if (!settings?.organizationId) {
      console.log("[Scheduler] JobTread not connected (no organization), skipping sync");
      return { success: false, error: "JobTread not connected - please connect first via Settings" };
    }

    const jobtreadService = new JobTreadService(grantKey, settings.organizationId);
    
    // Test connection
    const connectionResult = await jobtreadService.testConnection();
    if (!connectionResult.success) {
      console.log("[Scheduler] JobTread connection failed:", connectionResult.error);
      return { success: false, error: connectionResult.error };
    }

    // Sync ALL jobs with pagination (no longer limited to 100)
    const jobs = await jobtreadService.getAllJobs();
    
    // Sync vendors (max page size is 100 - usually sufficient)
    const vendors = await jobtreadService.searchVendors(undefined, 100);

    // Cache in storage (jobs are already filtered by searchJobs to exclude no-value and inactive statuses)
    for (const job of jobs) {
      await storage.upsertJobtreadJob({
        jobtreadId: job.id,
        name: job.name || "Unnamed Job",
        number: job.number || null,
        status: job.status || null,
        customerName: null,
        address: job.address || null,
      });
    }

    for (const vendor of vendors) {
      await storage.upsertJobtreadVendor({
        jobtreadId: vendor.id,
        name: vendor.name || "Unnamed Vendor",
        email: null,
        phone: null,
      });
    }

    state.lastJobtreadSync = new Date();

    await storage.createAuditLog({
      eventType: "auto_jobtread_sync",
      payload: { 
        jobCount: jobs.length, 
        vendorCount: vendors.length, 
        timestamp: state.lastJobtreadSync.toISOString() 
      },
    });

    console.log(`[Scheduler] JobTread sync complete: ${jobs.length} jobs, ${vendors.length} vendors`);
    return { success: true, jobCount: jobs.length, vendorCount: vendors.length };
  } catch (error) {
    console.error("[Scheduler] JobTread sync error:", error);
    return { success: false, error: String(error) };
  } finally {
    state.isJobtreadSyncing = false;
  }
}

async function performPaymentSync() {
  if (state.isPaymentSyncing) {
    console.log("[Scheduler] Payment sync already in progress, skipping");
    return { skipped: true, reason: "already syncing" };
  }

  state.isPaymentSyncing = true;
  console.log("[Scheduler] Starting automatic payment sync...");

  try {
    const result = await paymentSyncService.syncPayments();

    state.lastPaymentSync = new Date();

    await storage.createAuditLog({
      eventType: "auto_payment_sync",
      payload: { 
        xeroToJobtread: result.xeroToJobtread,
        jobtreadToXero: result.jobtreadToXero,
        timestamp: state.lastPaymentSync.toISOString() 
      },
    });

    console.log(`[Scheduler] Payment sync complete: Xero->JobTread: ${result.xeroToJobtread.synced} synced, ${result.xeroToJobtread.failed} failed | JobTread->Xero: ${result.jobtreadToXero.synced} synced, ${result.jobtreadToXero.failed} failed`);
    return { success: true, ...result };
  } catch (error) {
    console.error("[Scheduler] Payment sync error:", error);
    return { success: false, error: String(error) };
  } finally {
    state.isPaymentSyncing = false;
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

export function startJobtreadScheduler() {
  if (state.jobtreadSyncInterval) {
    console.log("[Scheduler] JobTread scheduler already running");
    return;
  }

  console.log(`[Scheduler] Starting JobTread sync scheduler (every ${JOBTREAD_SYNC_INTERVAL_MS / 3600000} hours)`);
  
  // Run immediately on start
  performJobtreadSync();

  // Then schedule regular syncs
  state.jobtreadSyncInterval = setInterval(performJobtreadSync, JOBTREAD_SYNC_INTERVAL_MS);
}

export function stopEmailScheduler() {
  if (state.emailSyncInterval) {
    clearInterval(state.emailSyncInterval);
    state.emailSyncInterval = null;
    console.log("[Scheduler] Email scheduler stopped");
  }
}

export function stopJobtreadScheduler() {
  if (state.jobtreadSyncInterval) {
    clearInterval(state.jobtreadSyncInterval);
    state.jobtreadSyncInterval = null;
    console.log("[Scheduler] JobTread scheduler stopped");
  }
}

export function startPaymentSyncScheduler() {
  if (state.paymentSyncInterval) {
    console.log("[Scheduler] Payment sync scheduler already running");
    return;
  }

  console.log(`[Scheduler] Starting payment sync scheduler (every ${PAYMENT_SYNC_INTERVAL_MS / 3600000} hours)`);
  
  // Run immediately on start
  performPaymentSync();

  // Then schedule regular syncs
  state.paymentSyncInterval = setInterval(performPaymentSync, PAYMENT_SYNC_INTERVAL_MS);
}

export function stopPaymentSyncScheduler() {
  if (state.paymentSyncInterval) {
    clearInterval(state.paymentSyncInterval);
    state.paymentSyncInterval = null;
    console.log("[Scheduler] Payment sync scheduler stopped");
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
  startJobtreadScheduler();
  startPaymentSyncScheduler();
  startCleanupScheduler();
}

export function stopAllSchedulers() {
  stopEmailScheduler();
  stopJobtreadScheduler();
  stopPaymentSyncScheduler();
  stopCleanupScheduler();
}

// Manual trigger functions for API endpoints
export async function triggerEmailSync() {
  return performEmailSync();
}

export async function triggerCleanup() {
  return performRejectedCleanup();
}

export async function triggerJobtreadSync() {
  return performJobtreadSync();
}

export async function triggerPaymentSync() {
  return performPaymentSync();
}
