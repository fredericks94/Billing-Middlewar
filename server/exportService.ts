import PDFDocument from 'pdfkit';
import type { ProcessedEmail } from '@shared/schema';

export function generateInvoicesCSV(invoices: ProcessedEmail[]): string {
  const headers = [
    'Invoice #',
    'Vendor',
    'Date',
    'Due Date',
    'Amount',
    'Status',
    'Job',
    'Synced to JobTread',
    'Synced to Xero'
  ];

  const escapeCSV = (value: string | number | null | undefined): string => {
    if (value === null || value === undefined) return '';
    const str = String(value);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const formatDate = (dateStr: string | null | undefined): string => {
    if (!dateStr) return '';
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('en-AU');
    } catch {
      return dateStr;
    }
  };

  const formatAmount = (amount: number | null | undefined): string => {
    if (amount === null || amount === undefined) return '';
    return `$${amount.toFixed(2)}`;
  };

  const rows = invoices.map(invoice => [
    escapeCSV(invoice.invoiceNumber),
    escapeCSV(invoice.vendorName),
    escapeCSV(formatDate(invoice.invoiceDate)),
    escapeCSV(formatDate(invoice.dueDate)),
    escapeCSV(formatAmount(invoice.total)),
    escapeCSV(invoice.status),
    escapeCSV(invoice.jobName),
    escapeCSV(invoice.jobtreadSynced ? 'Yes' : 'No'),
    escapeCSV(invoice.xeroSynced ? 'Yes' : 'No')
  ]);

  const csvLines = [
    headers.join(','),
    ...rows.map(row => row.join(','))
  ];

  return csvLines.join('\n');
}

export function generateInvoicesPDF(invoices: ProcessedEmail[], dateRange?: { startDate?: string; endDate?: string }): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, size: 'A4' });
      const chunks: Buffer[] = [];

      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const formatDate = (dateStr: string | null | undefined): string => {
        if (!dateStr) return '-';
        try {
          const date = new Date(dateStr);
          return date.toLocaleDateString('en-AU');
        } catch {
          return dateStr;
        }
      };

      const formatAmount = (amount: number | null | undefined): string => {
        if (amount === null || amount === undefined) return '-';
        return `$${amount.toFixed(2)}`;
      };

      doc.fontSize(20).font('Helvetica-Bold').text('Invoice Export Report', { align: 'center' });
      doc.moveDown(0.5);

      doc.fontSize(10).font('Helvetica').fillColor('#666666');
      doc.text(`Generated: ${new Date().toLocaleDateString('en-AU')} at ${new Date().toLocaleTimeString('en-AU')}`, { align: 'center' });
      
      if (dateRange?.startDate || dateRange?.endDate) {
        const rangeText = dateRange.startDate && dateRange.endDate
          ? `Date Range: ${formatDate(dateRange.startDate)} - ${formatDate(dateRange.endDate)}`
          : dateRange.startDate
            ? `From: ${formatDate(dateRange.startDate)}`
            : `Until: ${formatDate(dateRange.endDate)}`;
        doc.text(rangeText, { align: 'center' });
      }
      doc.moveDown(1);

      const totalAmount = invoices.reduce((sum, inv) => sum + (inv.total || 0), 0);
      const pendingCount = invoices.filter(inv => inv.status === 'pending').length;
      const approvedCount = invoices.filter(inv => inv.status === 'approved').length;
      const rejectedCount = invoices.filter(inv => inv.status === 'rejected').length;

      doc.fontSize(12).font('Helvetica-Bold').fillColor('#000000').text('Summary');
      doc.moveDown(0.3);
      doc.fontSize(10).font('Helvetica').fillColor('#333333');
      doc.text(`Total Invoices: ${invoices.length}`);
      doc.text(`Total Amount: ${formatAmount(totalAmount)}`);
      doc.text(`Pending: ${pendingCount} | Approved: ${approvedCount} | Rejected: ${rejectedCount}`);
      doc.moveDown(1);

      doc.fontSize(12).font('Helvetica-Bold').fillColor('#000000').text('Invoices');
      doc.moveDown(0.5);

      const tableTop = doc.y;
      const colWidths = [70, 100, 70, 70, 70, 60, 70];
      const headers = ['Invoice #', 'Vendor', 'Date', 'Due Date', 'Amount', 'Status', 'Job'];
      
      doc.fontSize(8).font('Helvetica-Bold').fillColor('#666666');
      let xPos = 50;
      headers.forEach((header, i) => {
        doc.text(header, xPos, tableTop, { width: colWidths[i], align: 'left' });
        xPos += colWidths[i];
      });
      
      doc.moveTo(50, tableTop + 12).lineTo(550, tableTop + 12).stroke('#cccccc');
      
      let yPos = tableTop + 18;
      doc.fontSize(8).font('Helvetica').fillColor('#333333');
      
      invoices.forEach((invoice, index) => {
        if (yPos > 750) {
          doc.addPage();
          yPos = 50;
          
          doc.fontSize(8).font('Helvetica-Bold').fillColor('#666666');
          let headerX = 50;
          headers.forEach((header, i) => {
            doc.text(header, headerX, yPos, { width: colWidths[i], align: 'left' });
            headerX += colWidths[i];
          });
          doc.moveTo(50, yPos + 12).lineTo(550, yPos + 12).stroke('#cccccc');
          yPos += 18;
          doc.fontSize(8).font('Helvetica').fillColor('#333333');
        }

        const row = [
          (invoice.invoiceNumber || '-').substring(0, 12),
          (invoice.vendorName || '-').substring(0, 18),
          formatDate(invoice.invoiceDate),
          formatDate(invoice.dueDate),
          formatAmount(invoice.total),
          invoice.status || '-',
          (invoice.jobName || '-').substring(0, 12)
        ];

        xPos = 50;
        row.forEach((cell, i) => {
          doc.text(cell, xPos, yPos, { width: colWidths[i], align: 'left' });
          xPos += colWidths[i];
        });

        yPos += 14;
        
        if (index < invoices.length - 1) {
          doc.moveTo(50, yPos - 2).lineTo(550, yPos - 2).stroke('#eeeeee');
        }
      });

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}
