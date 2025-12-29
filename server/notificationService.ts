import { storage } from "./storage";
import type { InsertNotification, Notification, ProcessedEmail } from "@shared/schema";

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
}

export const notificationService = new NotificationService();
