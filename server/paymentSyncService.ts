import { storage } from './storage';
import { getPaidBills, recordPayment, getInvoicePayments, type XeroPaidBill } from './xero';
import { JobTreadService, type JobTreadPaidVendorBill } from './jobtread';
import type { ProcessedEmail } from '@shared/schema';

export interface PaymentSyncResult {
  xeroToJobtread: {
    synced: number;
    failed: number;
    errors: string[];
  };
  jobtreadToXero: {
    synced: number;
    failed: number;
    errors: string[];
  };
}

export interface PaymentSyncStatus {
  pendingXeroToJobtread: number;
  pendingJobtreadToXero: number;
  lastSyncAt: Date | null;
}

interface XeroResponseData {
  invoiceId?: string;
  InvoiceID?: string;
  Invoices?: Array<{ InvoiceID?: string }>;
  paymentSyncedToJobtread?: boolean;
  paymentSyncedAt?: string;
}

interface JobtreadResponseData {
  billId?: string;
  success?: boolean;
  paymentSyncedToXero?: boolean;
  paymentSyncedAt?: string;
}

export class PaymentSyncService {
  private jobtreadService: JobTreadService | null = null;
  private lastSyncAt: Date | null = null;

  private async getJobTreadService(): Promise<JobTreadService | null> {
    if (this.jobtreadService) {
      return this.jobtreadService;
    }

    const grantKey = process.env.JOBTREAD_GRANT_KEY;
    if (!grantKey) {
      console.log('[PaymentSync] JobTread grant key not configured');
      return null;
    }

    const settings = await storage.getJobtreadSettings();
    this.jobtreadService = new JobTreadService(grantKey, settings?.organizationId || undefined);
    return this.jobtreadService;
  }

  private extractXeroInvoiceId(xeroResponse: unknown): string | null {
    if (!xeroResponse) return null;
    
    const response = xeroResponse as XeroResponseData;
    
    if (response.invoiceId) return response.invoiceId;
    if (response.InvoiceID) return response.InvoiceID;
    if (response.Invoices?.[0]?.InvoiceID) return response.Invoices[0].InvoiceID;
    
    return null;
  }

  private extractJobtreadBillId(jobtreadResponse: unknown): string | null {
    if (!jobtreadResponse) return null;
    
    const response = jobtreadResponse as JobtreadResponseData;
    return response.billId || null;
  }

  private isPaymentSyncedToJobtread(xeroResponse: unknown): boolean {
    if (!xeroResponse) return false;
    const response = xeroResponse as XeroResponseData;
    return response.paymentSyncedToJobtread === true;
  }

  private isPaymentSyncedToXero(jobtreadResponse: unknown): boolean {
    if (!jobtreadResponse) return false;
    const response = jobtreadResponse as JobtreadResponseData;
    return response.paymentSyncedToXero === true;
  }

  async syncXeroToJobtread(): Promise<{ synced: number; failed: number; errors: string[] }> {
    const result = { synced: 0, failed: 0, errors: [] as string[] };

    try {
      const jobtreadService = await this.getJobTreadService();
      if (!jobtreadService) {
        result.errors.push('JobTread service not available');
        return result;
      }

      const paidBills = await getPaidBills();
      console.log(`[PaymentSync] Found ${paidBills.length} paid bills in Xero`);

      for (const paidBill of paidBills) {
        try {
          const email = await storage.getEmailsByXeroInvoiceId(paidBill.invoiceId);
          
          if (!email) {
            continue;
          }

          if (this.isPaymentSyncedToJobtread(email.xeroResponse)) {
            continue;
          }

          const jobtreadBillId = this.extractJobtreadBillId(email.jobtreadResponse);
          if (!jobtreadBillId) {
            continue;
          }

          const paymentResult = await jobtreadService.recordVendorBillPayment(
            jobtreadBillId,
            paidBill.amountPaid,
            paidBill.paidDate || new Date().toISOString().split('T')[0]
          );

          if (paymentResult.success) {
            await storage.updatePaymentStatus(email.id, {
              paymentSyncedToJobtread: true,
              jobtreadPaymentId: paymentResult.paymentId,
              jobtreadPaymentSyncedAt: new Date().toISOString(),
            });

            await storage.createAuditLog({
              eventType: 'payment_synced_xero_to_jobtread',
              payload: {
                emailId: email.id,
                xeroInvoiceId: paidBill.invoiceId,
                jobtreadBillId,
                amount: paidBill.amountPaid,
                paymentId: paymentResult.paymentId,
              },
            });

            result.synced++;
            console.log(`[PaymentSync] Synced payment from Xero to JobTread for email ${email.id}`);
          } else {
            result.failed++;
            result.errors.push(`Failed to sync payment for email ${email.id}: ${paymentResult.error}`);
            
            await storage.createAuditLog({
              eventType: 'payment_sync_failed_xero_to_jobtread',
              payload: {
                emailId: email.id,
                xeroInvoiceId: paidBill.invoiceId,
                jobtreadBillId,
                error: paymentResult.error,
              },
            });
          }
        } catch (error) {
          result.failed++;
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          result.errors.push(`Error processing Xero bill ${paidBill.invoiceId}: ${errorMessage}`);
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      result.errors.push(`Failed to fetch paid bills from Xero: ${errorMessage}`);
    }

    return result;
  }

  async syncJobtreadToXero(): Promise<{ synced: number; failed: number; errors: string[] }> {
    const result = { synced: 0, failed: 0, errors: [] as string[] };

    try {
      const jobtreadService = await this.getJobTreadService();
      if (!jobtreadService) {
        result.errors.push('JobTread service not available');
        return result;
      }

      const paidBills = await jobtreadService.getPaidVendorBills();
      console.log(`[PaymentSync] Found ${paidBills.length} paid bills in JobTread`);

      for (const paidBill of paidBills) {
        try {
          const email = await storage.getEmailsByJobtreadBillId(paidBill.billId);
          
          if (!email) {
            continue;
          }

          if (this.isPaymentSyncedToXero(email.jobtreadResponse)) {
            continue;
          }

          const xeroInvoiceId = this.extractXeroInvoiceId(email.xeroResponse);
          if (!xeroInvoiceId) {
            continue;
          }

          const paymentId = await recordPayment(
            xeroInvoiceId,
            paidBill.amountPaid,
            paidBill.paidDate || new Date().toISOString().split('T')[0],
            `JobTread payment sync - Bill ${paidBill.billNumber || paidBill.billId}`
          );

          await storage.updatePaymentStatus(email.id, {
            paymentSyncedToXero: true,
            xeroPaymentId: paymentId,
            xeroPaymentSyncedAt: new Date().toISOString(),
          });

          await storage.createAuditLog({
            eventType: 'payment_synced_jobtread_to_xero',
            payload: {
              emailId: email.id,
              jobtreadBillId: paidBill.billId,
              xeroInvoiceId,
              amount: paidBill.amountPaid,
              paymentId,
            },
          });

          result.synced++;
          console.log(`[PaymentSync] Synced payment from JobTread to Xero for email ${email.id}`);
        } catch (error) {
          result.failed++;
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          result.errors.push(`Error processing JobTread bill ${paidBill.billId}: ${errorMessage}`);
          
          await storage.createAuditLog({
            eventType: 'payment_sync_failed_jobtread_to_xero',
            payload: {
              jobtreadBillId: paidBill.billId,
              error: errorMessage,
            },
          });
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      result.errors.push(`Failed to fetch paid bills from JobTread: ${errorMessage}`);
    }

    return result;
  }

  async syncPayments(): Promise<PaymentSyncResult> {
    console.log('[PaymentSync] Starting payment sync...');

    const xeroToJobtreadResult = await this.syncXeroToJobtread();
    const jobtreadToXeroResult = await this.syncJobtreadToXero();

    this.lastSyncAt = new Date();

    await storage.createAuditLog({
      eventType: 'payment_sync_completed',
      payload: {
        xeroToJobtread: xeroToJobtreadResult,
        jobtreadToXero: jobtreadToXeroResult,
        completedAt: this.lastSyncAt.toISOString(),
      },
    });

    console.log('[PaymentSync] Payment sync completed:', {
      xeroToJobtread: xeroToJobtreadResult,
      jobtreadToXero: jobtreadToXeroResult,
    });

    return {
      xeroToJobtread: xeroToJobtreadResult,
      jobtreadToXero: jobtreadToXeroResult,
    };
  }

  async getPaymentSyncStatus(): Promise<PaymentSyncStatus> {
    let pendingXeroToJobtread = 0;
    let pendingJobtreadToXero = 0;

    try {
      const emails = await storage.getProcessedEmails('approved');

      for (const email of emails) {
        const xeroInvoiceId = this.extractXeroInvoiceId(email.xeroResponse);
        const jobtreadBillId = this.extractJobtreadBillId(email.jobtreadResponse);

        if (xeroInvoiceId && jobtreadBillId) {
          if (!this.isPaymentSyncedToJobtread(email.xeroResponse)) {
            pendingXeroToJobtread++;
          }
          if (!this.isPaymentSyncedToXero(email.jobtreadResponse)) {
            pendingJobtreadToXero++;
          }
        }
      }
    } catch (error) {
      console.error('[PaymentSync] Error getting payment sync status:', error);
    }

    return {
      pendingXeroToJobtread,
      pendingJobtreadToXero,
      lastSyncAt: this.lastSyncAt,
    };
  }
}

export const paymentSyncService = new PaymentSyncService();
