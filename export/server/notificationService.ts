import { storage } from "./storage";
import type { InsertNotification, Notification, ProcessedEmail, NotificationPreferences } from "@shared/schema";

export interface InvoiceDetails {
  id: number;
  vendorName: string | null;
  invoiceNumber: string | null;
  total: number | null;
  dueDate: string | null;
  jobName: string | null;
}

export class NotificationService {
  async createNotification(data: InsertNotification): Promise<Notification> {
    return storage.createNotification(data);
  }

  async getNotifications(userId?: string, status?: string): Promise<Notification[]> {
    return storage.getNotifications({ userId, status });
  }

  async markNotificationSent(id: number): Promise<void> {
    await storage.updateNotificationStatus(id, "sent");
  }

  async markNotificationDismissed(id: number): Promise<void> {
    await storage.updateNotificationStatus(id, "dismissed");
  }

  async markNotificationFailed(id: number, errorMessage: string): Promise<void> {
    await storage.updateNotificationStatus(id, "failed", errorMessage);
  }

  async createInvoicePendingNotification(emailId: number): Promise<void> {
    const settings = await storage.getNotificationSettings();
    if (!settings || !settings.invoicePendingEnabled) {
      return;
    }

    const email = await storage.getProcessedEmailById(emailId);
    if (!email) {
      console.warn(`Cannot create notification: Email ${emailId} not found`);
      return;
    }

    const message = this.buildInvoicePendingMessage(email);
    const subject = `Invoice Pending Review: ${email.vendorName || 'Unknown Vendor'} - ${email.invoiceNumber || 'No Number'}`;

    await this.createNotificationForAllChannels(settings, {
      type: "invoice_pending",
      subject,
      message,
      relatedEmailId: emailId,
      payload: {
        emailId,
        vendorName: email.vendorName,
        invoiceNumber: email.invoiceNumber,
        total: email.total,
      },
    });
  }

  async createSyncFailedNotification(emailId: number, error: string): Promise<void> {
    const settings = await storage.getNotificationSettings();
    if (!settings || !settings.syncFailedEnabled) {
      return;
    }

    const email = await storage.getProcessedEmailById(emailId);
    if (!email) {
      console.warn(`Cannot create notification: Email ${emailId} not found`);
      return;
    }

    const message = this.buildSyncFailedMessage(email, error);
    const subject = `Sync Failed: ${email.vendorName || 'Unknown Vendor'} - ${email.invoiceNumber || 'No Number'}`;

    await this.createNotificationForAllChannels(settings, {
      type: "sync_failed",
      subject,
      message,
      relatedEmailId: emailId,
      payload: {
        emailId,
        vendorName: email.vendorName,
        invoiceNumber: email.invoiceNumber,
        error,
      },
    });
  }

  async createDuplicateDetectedNotification(emailId: number): Promise<void> {
    const settings = await storage.getNotificationSettings();
    if (!settings || !settings.duplicateDetectedEnabled) {
      return;
    }

    const email = await storage.getProcessedEmailById(emailId);
    if (!email) {
      console.warn(`Cannot create notification: Email ${emailId} not found`);
      return;
    }

    const message = this.buildDuplicateDetectedMessage(email);
    const subject = `Duplicate Invoice Detected: ${email.vendorName || 'Unknown Vendor'} - ${email.invoiceNumber || 'No Number'}`;

    await this.createNotificationForAllChannels(settings, {
      type: "duplicate_detected",
      subject,
      message,
      relatedEmailId: emailId,
      payload: {
        emailId,
        vendorName: email.vendorName,
        invoiceNumber: email.invoiceNumber,
        duplicateHash: email.duplicateHash,
      },
    });
  }

  async createApprovalRequiredNotification(emailId: number, amount: number): Promise<void> {
    const settings = await storage.getNotificationSettings();
    if (!settings || !settings.approvalRequiredEnabled) {
      return;
    }

    const email = await storage.getProcessedEmailById(emailId);
    if (!email) {
      console.warn(`Cannot create notification: Email ${emailId} not found`);
      return;
    }

    const message = this.buildApprovalRequiredMessage(email, amount);
    const subject = `Approval Required: ${email.vendorName || 'Unknown Vendor'} - $${amount.toFixed(2)}`;

    await this.createNotificationForAllChannels(settings, {
      type: "approval_required",
      subject,
      message,
      relatedEmailId: emailId,
      payload: {
        emailId,
        vendorName: email.vendorName,
        invoiceNumber: email.invoiceNumber,
        amount,
      },
    });
  }

  private async createNotificationForAllChannels(
    settings: { email?: string | null; slackWebhookUrl?: string | null; teamsWebhookUrl?: string | null; userId?: string | null },
    baseNotification: Omit<InsertNotification, "channel" | "recipientEmail" | "recipientUserId">
  ): Promise<void> {
    const notifications: Promise<Notification>[] = [];

    if (settings.email) {
      notifications.push(
        storage.createNotification({
          ...baseNotification,
          channel: "email",
          recipientEmail: settings.email,
          recipientUserId: settings.userId,
          status: "pending",
        })
      );
    }

    if (settings.slackWebhookUrl) {
      notifications.push(
        storage.createNotification({
          ...baseNotification,
          channel: "slack",
          recipientUserId: settings.userId,
          status: "pending",
        })
      );
    }

    if (settings.teamsWebhookUrl) {
      notifications.push(
        storage.createNotification({
          ...baseNotification,
          channel: "teams",
          recipientUserId: settings.userId,
          status: "pending",
        })
      );
    }

    notifications.push(
      storage.createNotification({
        ...baseNotification,
        channel: "in_app",
        recipientUserId: settings.userId,
        status: "pending",
      })
    );

    await Promise.all(notifications);
  }

  private buildInvoicePendingMessage(email: ProcessedEmail): string {
    const vendorName = email.vendorName || "Unknown Vendor";
    const invoiceNumber = email.invoiceNumber || "No Number";
    const total = email.total ? `$${email.total.toFixed(2)}` : "N/A";
    const dueDate = email.dueDate || "Not specified";
    const jobName = email.jobName || "Unassigned";

    return `A new invoice requires your review.

Vendor: ${vendorName}
Invoice Number: ${invoiceNumber}
Amount: ${total}
Due Date: ${dueDate}
Job: ${jobName}

Please review and approve this invoice in the DPS Plastering Invoice Manager.`;
  }

  private buildSyncFailedMessage(email: ProcessedEmail, error: string): string {
    const vendorName = email.vendorName || "Unknown Vendor";
    const invoiceNumber = email.invoiceNumber || "No Number";
    const total = email.total ? `$${email.total.toFixed(2)}` : "N/A";

    return `Failed to sync invoice to external system.

Vendor: ${vendorName}
Invoice Number: ${invoiceNumber}
Amount: ${total}

Error: ${error}

Please check the invoice and try syncing again.`;
  }

  private buildDuplicateDetectedMessage(email: ProcessedEmail): string {
    const vendorName = email.vendorName || "Unknown Vendor";
    const invoiceNumber = email.invoiceNumber || "No Number";
    const total = email.total ? `$${email.total.toFixed(2)}` : "N/A";
    const invoiceDate = email.invoiceDate || "Not specified";

    return `A potential duplicate invoice has been detected.

Vendor: ${vendorName}
Invoice Number: ${invoiceNumber}
Amount: ${total}
Date: ${invoiceDate}

This invoice may already exist in the system. Please review and take appropriate action.`;
  }

  private buildApprovalRequiredMessage(email: ProcessedEmail, amount: number): string {
    const vendorName = email.vendorName || "Unknown Vendor";
    const invoiceNumber = email.invoiceNumber || "No Number";
    const jobName = email.jobName || "Unassigned";

    return `An invoice requires your approval.

Vendor: ${vendorName}
Invoice Number: ${invoiceNumber}
Amount: $${amount.toFixed(2)}
Job: ${jobName}

This invoice exceeds automatic approval thresholds and requires manual approval.`;
  }

  async sendNewInvoiceNotification(email: string, invoiceDetails: InvoiceDetails): Promise<void> {
    const vendorName = invoiceDetails.vendorName || "Unknown Vendor";
    const invoiceNumber = invoiceDetails.invoiceNumber || "No Number";
    const total = invoiceDetails.total ? `$${invoiceDetails.total.toFixed(2)}` : "N/A";
    const dueDate = invoiceDetails.dueDate || "Not specified";
    const jobName = invoiceDetails.jobName || "Unassigned";

    const subject = `New Invoice for Review: ${vendorName} - ${invoiceNumber}`;
    const message = this.buildNewInvoiceEmailTemplate(invoiceDetails);

    console.log("========================================");
    console.log("EMAIL NOTIFICATION (console log - email integration pending)");
    console.log("========================================");
    console.log(`To: ${email}`);
    console.log(`Subject: ${subject}`);
    console.log(`Body:`);
    console.log(message);
    console.log("========================================");

    await storage.createNotification({
      type: "new_invoice",
      channel: "email",
      recipientEmail: email,
      subject,
      message,
      relatedEmailId: invoiceDetails.id,
      status: "pending",
      payload: {
        invoiceId: invoiceDetails.id,
        vendorName,
        invoiceNumber,
        total: invoiceDetails.total,
        dueDate,
        jobName,
      },
    });
  }

  private buildNewInvoiceEmailTemplate(invoiceDetails: InvoiceDetails): string {
    const vendorName = invoiceDetails.vendorName || "Unknown Vendor";
    const invoiceNumber = invoiceDetails.invoiceNumber || "No Number";
    const total = invoiceDetails.total ? `$${invoiceDetails.total.toFixed(2)}` : "N/A";
    const dueDate = invoiceDetails.dueDate || "Not specified";
    const jobName = invoiceDetails.jobName || "Unassigned";

    return `New Invoice Received

A new invoice has been received and is ready for your review.

Invoice Details:
-----------------
Vendor: ${vendorName}
Invoice Number: ${invoiceNumber}
Amount: ${total}
Due Date: ${dueDate}
Job: ${jobName}

Please log in to the DPS Plastering Invoice Manager to review and approve this invoice.

---
This is an automated notification from DPS Plastering Invoice Manager.`;
  }

  async checkAndSendInvoiceNotifications(emailId: number): Promise<void> {
    const email = await storage.getProcessedEmailById(emailId);
    if (!email) {
      console.warn(`Cannot check notifications: Email ${emailId} not found`);
      return;
    }

    const preferences = await this.getAllNotificationPreferences();
    
    for (const pref of preferences) {
      if (!pref.email) continue;

      const invoiceDetails: InvoiceDetails = {
        id: email.id,
        vendorName: email.vendorName,
        invoiceNumber: email.invoiceNumber,
        total: email.total,
        dueDate: email.dueDate,
        jobName: email.jobName,
      };

      const shouldNotifyNewInvoice = pref.emailOnNewInvoice;
      const shouldNotifyHighValue = pref.emailOnHighValue && 
        email.total !== null && 
        email.total >= (pref.highValueThreshold ?? 5000);

      if (shouldNotifyNewInvoice || shouldNotifyHighValue) {
        const reason = shouldNotifyHighValue 
          ? `High value invoice ($${email.total?.toFixed(2)} >= $${pref.highValueThreshold ?? 5000} threshold)`
          : "New invoice received";
        
        console.log(`Triggering notification for user ${pref.userId}: ${reason}`);
        await this.sendNewInvoiceNotification(pref.email, invoiceDetails);
      }
    }
  }

  private async getAllNotificationPreferences(): Promise<Array<{
    userId: string;
    email: string | null;
    emailOnNewInvoice: boolean | null;
    emailOnHighValue: boolean | null;
    highValueThreshold: number | null;
  }>> {
    const prefs = await storage.getNotificationPreferences("default");
    if (!prefs?.email) {
      return [];
    }
    return [{
      userId: prefs.userId,
      email: prefs.email,
      emailOnNewInvoice: prefs.emailOnNewInvoice ?? true,
      emailOnHighValue: prefs.emailOnHighValue ?? true,
      highValueThreshold: prefs.highValueThreshold ?? 5000,
    }];
  }
}

export const notificationService = new NotificationService();
