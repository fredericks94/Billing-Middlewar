import PDFDocument from 'pdfkit';
import type { PurchaseOrder, PurchaseOrderItem, Quote, QuoteLineItem, QuoteGroup, VendorPayment, VendorPaymentAllocation, VendorBill } from '@shared/schema';

const COMPANY_INFO = {
  name: 'DPS Plastering PTY LTD',
  contact: 'Daniel Fredericks',
  phone: '(040) 772-4161',
  email: 'daniel@dpsplastering.com.au',
  address: '1/23 Raptor Pl, South Geelong VIC 3220, Australia',
  abn: '40 656 551 521',
  bank: 'Westpac',
  bsb: '033-211',
  account: '079151',
};

const EMERALD = '#10B981';
const DARK_GRAY = '#374151';
const MEDIUM_GRAY = '#6B7280';
const LIGHT_GRAY = '#9CA3AF';
const VERY_LIGHT_GRAY = '#E5E7EB';

function formatDate(date: Date | string | null | undefined): string {
  if (!date) return '';
  const d = typeof date === 'string' ? new Date(date) : date;
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

function formatCurrency(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return '$0.00';
  return `$${amount.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function getStatusColor(status: string): string {
  const statusColors: Record<string, string> = {
    'approved': EMERALD,
    'accepted': EMERALD,
    'paid': EMERALD,
    'sent': '#3B82F6',
    'draft': MEDIUM_GRAY,
    'declined': '#EF4444',
    'rejected': '#EF4444',
    'expired': '#F59E0B',
    'pending': '#F59E0B',
    'confirmed': EMERALD,
    'delivered': EMERALD,
    'cancelled': '#EF4444',
  };
  return statusColors[status.toLowerCase()] || MEDIUM_GRAY;
}

function drawStatusBadge(doc: PDFKit.PDFDocument, status: string, x: number, y: number): void {
  const text = status.toUpperCase();
  const color = getStatusColor(status);
  const padding = 8;
  const textWidth = doc.fontSize(9).widthOfString(text);
  
  doc.roundedRect(x - textWidth - padding * 2, y - 2, textWidth + padding * 2, 18, 3)
    .fill(color);
  
  doc.fillColor('#FFFFFF')
    .fontSize(9)
    .font('Helvetica-Bold')
    .text(text, x - textWidth - padding, y + 2, { width: textWidth, align: 'center' });
}

function drawHeader(doc: PDFKit.PDFDocument, docType: string, docNumber: string, dates: { label: string; value: string }[], status?: string): number {
  const pageWidth = doc.page.width;
  const margin = 50;
  const rightX = pageWidth - margin;
  
  let y = 50;
  
  doc.fillColor(DARK_GRAY)
    .fontSize(20)
    .font('Helvetica-Bold')
    .text(`${docType} ${docNumber}`, margin, y, { align: 'right', width: pageWidth - margin * 2 });
  
  y += 30;
  
  dates.forEach(date => {
    doc.fillColor(MEDIUM_GRAY)
      .fontSize(10)
      .font('Helvetica')
      .text(`${date.label} ${date.value}`, margin, y, { align: 'right', width: pageWidth - margin * 2 });
    y += 16;
  });
  
  if (status) {
    y += 5;
    drawStatusBadge(doc, status, rightX, y);
    y += 25;
  }
  
  return y + 10;
}

function drawAddressBlock(doc: PDFKit.PDFDocument, startY: number, preparedFor: { name: string; company?: string; email?: string; address?: string; phone?: string }): number {
  const margin = 50;
  const colWidth = 250;
  let y = startY;
  
  doc.fillColor(MEDIUM_GRAY)
    .fontSize(9)
    .font('Helvetica-Bold')
    .text('PREPARED BY', margin, y)
    .text('PREPARED FOR', margin + colWidth, y);
  
  y += 18;
  
  doc.fillColor(DARK_GRAY).font('Helvetica-Bold').fontSize(10);
  doc.text(COMPANY_INFO.contact, margin, y);
  doc.text(preparedFor.name || '', margin + colWidth, y);
  
  y += 14;
  doc.font('Helvetica').fontSize(9).fillColor(MEDIUM_GRAY);
  doc.text(COMPANY_INFO.name, margin, y);
  if (preparedFor.company) doc.text(preparedFor.company, margin + colWidth, y);
  
  y += 12;
  doc.text(COMPANY_INFO.phone, margin, y);
  if (preparedFor.phone) doc.text(preparedFor.phone, margin + colWidth, y);
  
  y += 12;
  doc.text(COMPANY_INFO.email, margin, y);
  if (preparedFor.email) doc.text(preparedFor.email, margin + colWidth, y);
  
  y += 12;
  doc.text(COMPANY_INFO.address, margin, y, { width: colWidth - 20 });
  if (preparedFor.address) doc.text(preparedFor.address, margin + colWidth, y, { width: colWidth - 20 });
  
  y += 24;
  doc.text(COMPANY_INFO.abn, margin, y);
  
  return y + 30;
}

function drawDetailsSection(doc: PDFKit.PDFDocument, startY: number, title: string, address: string, details?: { label: string; value: string }[]): number {
  const margin = 50;
  let y = startY;
  
  doc.fillColor(MEDIUM_GRAY)
    .fontSize(9)
    .font('Helvetica-Bold')
    .text(title, margin, y);
  
  y += 14;
  doc.fillColor(DARK_GRAY).font('Helvetica').fontSize(10);
  doc.text(address, margin, y, { width: 400 });
  
  y += 20;
  
  if (details && details.length > 0) {
    details.forEach(detail => {
      doc.fillColor(MEDIUM_GRAY).font('Helvetica-Bold').fontSize(9);
      doc.text(`${detail.label}: `, margin, y, { continued: true });
      doc.font('Helvetica').fillColor(DARK_GRAY);
      doc.text(detail.value);
      y += 14;
    });
  }
  
  return y + 15;
}

function drawItemsTable(doc: PDFKit.PDFDocument, startY: number, items: { description: string; subDescription?: string; quantity?: number; unit?: string; unitPrice?: number; amount: number; isGroup?: boolean }[]): number {
  const margin = 50;
  const pageWidth = doc.page.width;
  const tableWidth = pageWidth - margin * 2;
  
  const colWidths = {
    description: tableWidth * 0.5,
    qty: tableWidth * 0.12,
    unit: tableWidth * 0.18,
    total: tableWidth * 0.2,
  };
  
  let y = startY;
  
  doc.moveTo(margin, y).lineTo(pageWidth - margin, y).stroke(VERY_LIGHT_GRAY);
  y += 8;
  
  doc.fillColor(MEDIUM_GRAY).fontSize(8).font('Helvetica-Bold');
  doc.text('DESCRIPTION', margin, y, { width: colWidths.description });
  doc.text('QTY', margin + colWidths.description, y, { width: colWidths.qty, align: 'right' });
  doc.text('UNIT COST', margin + colWidths.description + colWidths.qty, y, { width: colWidths.unit, align: 'right' });
  doc.text('TOTAL', margin + colWidths.description + colWidths.qty + colWidths.unit, y, { width: colWidths.total, align: 'right' });
  
  y += 16;
  doc.moveTo(margin, y).lineTo(pageWidth - margin, y).stroke(VERY_LIGHT_GRAY);
  y += 12;
  
  items.forEach(item => {
    if (y > doc.page.height - 100) {
      doc.addPage();
      y = 50;
    }
    
    if (item.isGroup) {
      doc.fillColor(DARK_GRAY).font('Helvetica-Bold').fontSize(10);
      doc.text(item.description, margin, y, { width: colWidths.description });
      doc.text(formatCurrency(item.amount), margin + colWidths.description + colWidths.qty + colWidths.unit, y, { width: colWidths.total, align: 'right' });
      y += 20;
    } else {
      doc.fillColor(DARK_GRAY).font('Helvetica').fontSize(9);
      doc.text(item.description, margin + 10, y, { width: colWidths.description - 10 });
      
      if (item.subDescription) {
        y += 12;
        doc.fillColor(LIGHT_GRAY).fontSize(8);
        doc.text(item.subDescription, margin + 10, y, { width: colWidths.description - 10 });
      }
      
      const qtyY = y - (item.subDescription ? 12 : 0);
      doc.fillColor(DARK_GRAY).fontSize(9);
      if (item.quantity !== undefined) {
        doc.text(`${item.quantity} ${item.unit || 'Each'}`, margin + colWidths.description, qtyY, { width: colWidths.qty, align: 'right' });
      }
      if (item.unitPrice !== undefined) {
        doc.text(formatCurrency(item.unitPrice), margin + colWidths.description + colWidths.qty, qtyY, { width: colWidths.unit, align: 'right' });
      }
      doc.text(formatCurrency(item.amount), margin + colWidths.description + colWidths.qty + colWidths.unit, qtyY, { width: colWidths.total, align: 'right' });
      
      y += 18;
    }
  });
  
  return y + 10;
}

function drawTotals(doc: PDFKit.PDFDocument, startY: number, subtotal: number, gst: number, total: number): number {
  const margin = 50;
  const pageWidth = doc.page.width;
  const rightX = pageWidth - margin;
  const labelWidth = 100;
  const valueWidth = 100;
  let y = startY;
  
  doc.moveTo(rightX - 200, y).lineTo(rightX, y).stroke(VERY_LIGHT_GRAY);
  y += 12;
  
  doc.fillColor(MEDIUM_GRAY).font('Helvetica').fontSize(9);
  doc.text('SUBTOTAL', rightX - 200, y, { width: labelWidth, align: 'right' });
  doc.fillColor(DARK_GRAY);
  doc.text(formatCurrency(subtotal), rightX - valueWidth, y, { width: valueWidth, align: 'right' });
  
  y += 16;
  doc.fillColor(MEDIUM_GRAY);
  doc.text('GST', rightX - 200, y, { width: labelWidth, align: 'right' });
  doc.fillColor(DARK_GRAY);
  doc.text(formatCurrency(gst), rightX - valueWidth, y, { width: valueWidth, align: 'right' });
  
  y += 16;
  doc.moveTo(rightX - 200, y).lineTo(rightX, y).stroke(VERY_LIGHT_GRAY);
  y += 12;
  
  doc.fillColor(DARK_GRAY).font('Helvetica-Bold').fontSize(11);
  doc.text('TOTAL', rightX - 200, y, { width: labelWidth, align: 'right' });
  doc.text(formatCurrency(total), rightX - valueWidth, y, { width: valueWidth, align: 'right' });
  
  return y + 30;
}

function drawFooterSection(doc: PDFKit.PDFDocument, startY: number, title: string, content: string): number {
  const margin = 50;
  let y = startY;
  
  if (y > doc.page.height - 120) {
    doc.addPage();
    y = 50;
  }
  
  doc.fillColor(DARK_GRAY).font('Helvetica-Bold').fontSize(9);
  doc.text(title, margin, y);
  
  y += 14;
  doc.fillColor(MEDIUM_GRAY).font('Helvetica').fontSize(8);
  doc.text(content, margin, y, { width: doc.page.width - margin * 2 });
  
  y += doc.heightOfString(content, { width: doc.page.width - margin * 2 }) + 15;
  
  return y;
}

function drawPageFooter(doc: PDFKit.PDFDocument, pageNum: number, totalPages: number): void {
  const margin = 50;
  doc.fillColor(LIGHT_GRAY).font('Helvetica').fontSize(8);
  doc.text(`${pageNum} of ${totalPages}`, margin, doc.page.height - 40, { align: 'center', width: doc.page.width - margin * 2 });
}

export function generatePurchaseOrderPDF(po: PurchaseOrder, items: PurchaseOrderItem[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
      const chunks: Buffer[] = [];
      
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      
      let y = drawHeader(doc, 'Purchase Order', po.poNumber, [
        { label: 'Issue Date', value: formatDate(po.issueDate) },
      ], po.status);
      
      y = drawAddressBlock(doc, y, {
        name: po.vendorName,
        email: po.vendorEmail || undefined,
        phone: po.vendorPhone || undefined,
      });
      
      const detailsItems: { label: string; value: string }[] = [];
      if (po.deliveryDate) {
        detailsItems.push({ label: 'REQUIRED DELIVERY', value: formatDate(po.deliveryDate) });
      }
      if (po.deliveryNotes) {
        detailsItems.push({ label: 'ACCESS & DELIVERY NOTES', value: po.deliveryNotes });
      }
      
      y = drawDetailsSection(doc, y, 'PURCHASE ORDER DETAILS', po.deliveryAddress || po.jobName || '', detailsItems);
      
      const tableItems = items.map(item => ({
        description: item.description,
        subDescription: item.partNumber || undefined,
        quantity: item.quantity,
        unit: item.unit || 'Each',
        unitPrice: item.unitPrice,
        amount: item.amount,
      }));
      
      y = drawItemsTable(doc, y, tableItems);
      y = drawTotals(doc, y, po.subtotal || 0, po.gst || 0, po.total || 0);
      
      y = drawFooterSection(doc, y, 'WHS & STANDARDS',
        'Materials must comply with relevant AS/NZS standards and manufacturer specs (e.g., gypsum/plasterboard systems). Drivers must follow WHS Act 2011 obligations and site safety directions at all times (PPE, traffic management, spotters where required).');
      
      y = drawFooterSection(doc, y, 'CHAIN OF RESPONSIBILITY (CoR)',
        'Supplier remains responsible for compliant load restraint, vehicle mass/dimension limits, and driver fitness under CoR laws.');
      
      y = drawFooterSection(doc, y, 'DELIVERY & EVIDENCE',
        'Delivery docket must quote our PO #, job name, and full itemisation (SKU, description, UOM, qty). On drop: record site contact name and capture a delivery photo where safe. Any shortages/damages must be noted on the docket before departure and notified to DPS within 24 hours.');
      
      y = drawFooterSection(doc, y, 'SITE REQUIREMENTS',
        'Respect access windows; coordinate if arriving outside the booked slot. Unload as per "Access & Delivery Notes" (manual/forklift/crane). Keep thoroughfares clear and waste removed.');
      
      y = drawFooterSection(doc, y, 'BILLING',
        `Invoice within 7 days of delivery to admin@dpsplastering.com.au. Invoice must reference PO #, job name, delivery date, and match docket quantities. GST to be shown separately. Payment as per agreed trade terms.`);
      
      y = drawFooterSection(doc, y, 'ACKNOWLEDGEMENT',
        'Fulfilling this order constitutes acceptance of the above terms.');
      
      const pages = doc.bufferedPageRange();
      for (let i = 0; i < pages.count; i++) {
        doc.switchToPage(i);
        drawPageFooter(doc, i + 1, pages.count);
      }
      
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

interface CustomerInvoice {
  id: number;
  invoiceNumber: string;
  customerName: string;
  customerEmail?: string | null;
  customerAddress?: string | null;
  jobName?: string | null;
  invoiceDate?: Date | string | null;
  dueDate?: Date | string | null;
  subtotal?: number | null;
  gst?: number | null;
  total?: number | null;
  status: string;
  lineItems?: { description: string; amount: number; category?: string }[];
}

export function generateInvoicePDF(invoice: CustomerInvoice): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
      const chunks: Buffer[] = [];
      
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      
      const dates = [
        { label: 'Invoice Date', value: formatDate(invoice.invoiceDate) },
      ];
      if (invoice.dueDate) {
        dates.push({ label: 'Payment Due', value: formatDate(invoice.dueDate) });
      }
      
      let y = drawHeader(doc, 'Invoice', invoice.invoiceNumber, dates, invoice.status);
      
      y = drawAddressBlock(doc, y, {
        name: invoice.customerName,
        email: invoice.customerEmail || undefined,
        address: invoice.customerAddress || undefined,
      });
      
      if (invoice.customerAddress || invoice.jobName) {
        y = drawDetailsSection(doc, y, 'INVOICE DETAILS', invoice.customerAddress || invoice.jobName || '');
      }
      
      const tableItems = (invoice.lineItems || []).map((item: any) => ({
        description: item.description || '',
        subDescription: item.category || undefined,
        amount: item.amount || item.total || item.price || 0,
      }));
      
      if (tableItems.length > 0) {
        y = drawItemsTable(doc, y, tableItems);
      }
      
      y = drawTotals(doc, y, invoice.subtotal || 0, invoice.gst || 0, invoice.total || 0);
      
      const margin = 50;
      if (y > doc.page.height - 200) {
        doc.addPage();
        y = 50;
      }
      
      doc.fillColor(DARK_GRAY).font('Helvetica-Bold').fontSize(9);
      doc.text('Payment Terms:', margin, y);
      y += 14;
      
      doc.fillColor(MEDIUM_GRAY).font('Helvetica').fontSize(8);
      const paymentTerms = [
        'This progress payment claim is in accordance with your building contract and takes into account any adjustments to the contract price by variations which have been agreed, signed and accepted.',
        '1. Invoices must be paid within 7 business days. Failure to pay by the due date may result in a notice of intention to suspend work, and if not resolved, may also result in termination of the contract.',
        '2. The customer must notify the builder immediately if any financial delays arise.',
        '3. This invoice is calculated from the contract amount and includes any accepted variation amounts, if any exist.',
        '4. If you have any disputes about this invoice, you must notify the builder immediately.',
      ];
      
      paymentTerms.forEach(term => {
        doc.text(term, margin, y, { width: doc.page.width - margin * 2 });
        y += doc.heightOfString(term, { width: doc.page.width - margin * 2 }) + 8;
      });
      
      y += 20;
      
      doc.fillColor(DARK_GRAY).font('Helvetica-Bold').fontSize(10);
      doc.text('Bank details', margin, y, { align: 'center', width: doc.page.width - margin * 2 });
      y += 16;
      
      doc.fillColor(DARK_GRAY).font('Helvetica').fontSize(9);
      doc.text(`${COMPANY_INFO.bank}`, margin, y, { align: 'center', width: doc.page.width - margin * 2 });
      y += 12;
      doc.text(`Dps plastering pty ltd`, margin, y, { align: 'center', width: doc.page.width - margin * 2 });
      y += 12;
      doc.text(`BSB: ${COMPANY_INFO.bsb} Account number: ${COMPANY_INFO.account}`, margin, y, { align: 'center', width: doc.page.width - margin * 2 });
      
      y += 40;
      
      if (y < doc.page.height - 180) {
        doc.fillColor(MEDIUM_GRAY).font('Helvetica').fontSize(9);
        doc.text('OUR LATEST PROJECTS', margin, y, { align: 'center', width: doc.page.width - margin * 2 });
        y += 25;
        
        const projectWidth = 100;
        const projectHeight = 70;
        const gap = 20;
        const totalWidth = (projectWidth * 2 + gap);
        const startX = (doc.page.width - totalWidth) / 2;
        
        doc.rect(startX, y, projectWidth, projectHeight).fill('#E5E7EB');
        doc.rect(startX + projectWidth + gap, y, projectWidth, projectHeight).fill('#E5E7EB');
        
        y += projectHeight + 30;
        
        doc.fillColor(MEDIUM_GRAY).font('Helvetica').fontSize(9);
        doc.text('If you\'re satisfied with our service, please scan the QR code or click the', margin, y, { align: 'center', width: doc.page.width - margin * 2 });
        y += 12;
        doc.text('link to leave a 5-star review.', margin, y, { align: 'center', width: doc.page.width - margin * 2 });
        y += 20;
        
        doc.fillColor('#F59E0B').font('Helvetica-Bold').fontSize(16);
        doc.text('★★★★★', margin, y, { align: 'center', width: doc.page.width - margin * 2 });
      }
      
      const pages = doc.bufferedPageRange();
      for (let i = 0; i < pages.count; i++) {
        doc.switchToPage(i);
        drawPageFooter(doc, i + 1, pages.count);
      }
      
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

export function generateQuotePDF(quote: Quote, lineItems: QuoteLineItem[], quoteGroups?: QuoteGroup[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
      const chunks: Buffer[] = [];
      
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      
      const margin = 50;
      let y = 50;
      
      doc.fillColor(DARK_GRAY).font('Helvetica-Bold').fontSize(12);
      doc.text(`Job ${quote.quoteNumber.split('-')[0]}`, margin, y);
      y += 20;
      doc.fontSize(16);
      doc.text(`Quote ${quote.quoteNumber}`, margin, y);
      y += 25;
      
      doc.fillColor(MEDIUM_GRAY).font('Helvetica').fontSize(9);
      const introText = 'Thank you for the opportunity to provide a quotation for your new project. Please contact me if you have any questions or would like to discuss the estimate. If you wish to proceed, please let me know and we can schedule dates. Please note that items not included in the estimate costings have not been accounted for. We look forward to hearing from you. Kind Regards, Daniel Fredericks';
      doc.text(introText, margin, y, { width: doc.page.width - margin * 2 });
      y += doc.heightOfString(introText, { width: doc.page.width - margin * 2 }) + 25;
      
      y = drawAddressBlock(doc, y, {
        name: quote.customerName,
        email: quote.customerEmail || undefined,
        address: quote.customerAddress || undefined,
      });
      
      const pageWidth = doc.page.width;
      const rightX = pageWidth - margin;
      
      doc.fillColor(MEDIUM_GRAY).fontSize(10).font('Helvetica');
      doc.text(`Quote ${quote.quoteNumber}`, rightX - 150, y, { width: 150, align: 'right' });
      y += 14;
      doc.text(`Issue Date ${formatDate(quote.issueDate)}`, rightX - 150, y, { width: 150, align: 'right' });
      y += 14;
      if (quote.expiryDate) {
        doc.text(`Expires ${formatDate(quote.expiryDate)}`, rightX - 150, y, { width: 150, align: 'right' });
        y += 14;
      }
      
      if (quote.status) {
        y += 5;
        drawStatusBadge(doc, quote.status, rightX, y);
        y += 30;
      }
      
      doc.moveTo(margin, y).lineTo(pageWidth - margin, y).stroke(VERY_LIGHT_GRAY);
      y += 10;
      
      doc.fillColor(MEDIUM_GRAY).fontSize(8).font('Helvetica-Bold');
      doc.text('DESCRIPTION', margin, y);
      doc.text('TOTAL', pageWidth - margin - 80, y, { width: 80, align: 'right' });
      
      y += 16;
      doc.moveTo(margin, y).lineTo(pageWidth - margin, y).stroke(VERY_LIGHT_GRAY);
      y += 15;
      
      const groupedItems = new Map<string, QuoteLineItem[]>();
      lineItems.forEach(item => {
        const category = item.category || 'General';
        if (!groupedItems.has(category)) {
          groupedItems.set(category, []);
        }
        groupedItems.get(category)!.push(item);
      });
      
      groupedItems.forEach((items, category) => {
        if (y > doc.page.height - 100) {
          doc.addPage();
          y = 50;
        }
        
        const groupTotal = items.reduce((sum, item) => {
          const amount = item.amount || (item.quantity || 1) * (item.unitPrice || 0);
          return sum + amount;
        }, 0);
        
        doc.fillColor(DARK_GRAY).font('Helvetica-Bold').fontSize(11);
        doc.text(category, margin, y);
        doc.text(formatCurrency(groupTotal), pageWidth - margin - 80, y, { width: 80, align: 'right' });
        y += 18;
        
        items.forEach(item => {
          if (y > doc.page.height - 80) {
            doc.addPage();
            y = 50;
          }
          
          doc.fillColor(MEDIUM_GRAY).font('Helvetica').fontSize(9);
          doc.text(item.description, margin + 15, y, { width: pageWidth - margin * 2 - 100 });
          y += doc.heightOfString(item.description, { width: pageWidth - margin * 2 - 100 }) + 8;
        });
        
        y += 10;
      });
      
      y += 10;
      y = drawTotals(doc, y, quote.subtotal || 0, quote.gst || 0, quote.total || 0);
      
      const termsAndConditions = [
        { title: 'Payment Terms', content: 'Payment required within 7 days of invoice. A deposit may be required for orders over $5,000. Progress payments will be invoiced at agreed milestones.' },
        { title: 'Site Access', content: 'Client must provide clear and safe access to the work area. Any delays caused by lack of access may result in additional charges.' },
        { title: 'Variations', content: 'Any changes to the scope of work must be agreed in writing. Variations will be charged at current rates and may affect completion dates.' },
        { title: 'Materials', content: 'All materials supplied are of commercial grade unless otherwise specified. Material specifications may change subject to availability.' },
        { title: 'Warranty', content: 'Workmanship is guaranteed for 7 years from completion. This warranty covers defects in application and installation.' },
        { title: 'Insurance', content: 'We hold current public liability insurance ($20M) and workers compensation insurance. Certificates available upon request.' },
        { title: 'Quote Validity', content: 'This quote is valid for 30 days from the issue date. Prices may be subject to change after this period.' },
      ];
      
      if (y > doc.page.height - 250) {
        doc.addPage();
        y = 50;
      }
      
      y += 20;
      doc.fillColor(DARK_GRAY).font('Helvetica-Bold').fontSize(10);
      doc.text('Terms & Conditions', margin, y);
      y += 18;
      
      termsAndConditions.forEach(term => {
        if (y > doc.page.height - 80) {
          doc.addPage();
          y = 50;
        }
        
        doc.fillColor(DARK_GRAY).font('Helvetica-Bold').fontSize(9);
        doc.text(term.title, margin, y);
        y += 12;
        
        doc.fillColor(MEDIUM_GRAY).font('Helvetica').fontSize(8);
        doc.text(term.content, margin, y, { width: doc.page.width - margin * 2 });
        y += doc.heightOfString(term.content, { width: doc.page.width - margin * 2 }) + 12;
      });
      
      if (y < doc.page.height - 180) {
        y += 30;
        doc.fillColor(MEDIUM_GRAY).font('Helvetica').fontSize(9);
        doc.text('OUR LATEST PROJECTS', margin, y, { align: 'center', width: doc.page.width - margin * 2 });
        y += 25;
        
        const projectWidth = 100;
        const projectHeight = 70;
        const gap = 20;
        const totalWidth = (projectWidth * 2 + gap);
        const startX = (doc.page.width - totalWidth) / 2;
        
        doc.rect(startX, y, projectWidth, projectHeight).fill('#E5E7EB');
        doc.rect(startX + projectWidth + gap, y, projectWidth, projectHeight).fill('#E5E7EB');
        
        y += projectHeight + 30;
        
        doc.fillColor(MEDIUM_GRAY).font('Helvetica').fontSize(9);
        doc.text('If you\'re satisfied with our service, please scan the QR code or click the', margin, y, { align: 'center', width: doc.page.width - margin * 2 });
        y += 12;
        doc.text('link to leave a 5-star review.', margin, y, { align: 'center', width: doc.page.width - margin * 2 });
        y += 20;
        
        doc.fillColor('#F59E0B').font('Helvetica-Bold').fontSize(16);
        doc.text('★★★★★', margin, y, { align: 'center', width: doc.page.width - margin * 2 });
      }
      
      const pages = doc.bufferedPageRange();
      for (let i = 0; i < pages.count; i++) {
        doc.switchToPage(i);
        drawPageFooter(doc, i + 1, pages.count);
      }
      
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

interface RemittanceBillItem {
  billNumber: string;
  billDate: Date | string | null;
  billAmount: number;
  amountPaid: number;
}

interface RemittanceData {
  payment: VendorPayment;
  vendorName: string;
  vendorEmail?: string | null;
  vendorPhone?: string | null;
  vendorAddress?: string | null;
  bills: RemittanceBillItem[];
}

function drawBillsTable(doc: PDFKit.PDFDocument, startY: number, bills: RemittanceBillItem[]): number {
  const margin = 50;
  const pageWidth = doc.page.width;
  const tableWidth = pageWidth - margin * 2;
  
  const colWidths = {
    billNumber: tableWidth * 0.25,
    billDate: tableWidth * 0.25,
    billAmount: tableWidth * 0.25,
    amountPaid: tableWidth * 0.25,
  };
  
  let y = startY;
  
  doc.moveTo(margin, y).lineTo(pageWidth - margin, y).stroke(VERY_LIGHT_GRAY);
  y += 8;
  
  doc.fillColor(MEDIUM_GRAY).fontSize(8).font('Helvetica-Bold');
  doc.text('BILL NUMBER', margin, y, { width: colWidths.billNumber });
  doc.text('BILL DATE', margin + colWidths.billNumber, y, { width: colWidths.billDate, align: 'center' });
  doc.text('BILL AMOUNT', margin + colWidths.billNumber + colWidths.billDate, y, { width: colWidths.billAmount, align: 'right' });
  doc.text('AMOUNT PAID', margin + colWidths.billNumber + colWidths.billDate + colWidths.billAmount, y, { width: colWidths.amountPaid, align: 'right' });
  
  y += 16;
  doc.moveTo(margin, y).lineTo(pageWidth - margin, y).stroke(VERY_LIGHT_GRAY);
  y += 12;
  
  bills.forEach(bill => {
    if (y > doc.page.height - 100) {
      doc.addPage();
      y = 50;
    }
    
    doc.fillColor(DARK_GRAY).font('Helvetica').fontSize(9);
    doc.text(bill.billNumber, margin, y, { width: colWidths.billNumber });
    doc.text(formatDate(bill.billDate), margin + colWidths.billNumber, y, { width: colWidths.billDate, align: 'center' });
    doc.text(formatCurrency(bill.billAmount), margin + colWidths.billNumber + colWidths.billDate, y, { width: colWidths.billAmount, align: 'right' });
    doc.text(formatCurrency(bill.amountPaid), margin + colWidths.billNumber + colWidths.billDate + colWidths.billAmount, y, { width: colWidths.amountPaid, align: 'right' });
    
    y += 18;
  });
  
  return y + 10;
}

export function generateRemittancePDF(data: RemittanceData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
      const chunks: Buffer[] = [];
      
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      
      const paymentRef = data.payment.paymentReference || `PAY-${data.payment.id}`;
      
      let y = drawHeader(doc, 'Remittance Advice', paymentRef, [
        { label: 'Payment Date', value: formatDate(data.payment.paymentDate) },
      ], data.payment.status);
      
      y = drawAddressBlock(doc, y, {
        name: data.vendorName,
        email: data.vendorEmail || undefined,
        phone: data.vendorPhone || undefined,
        address: data.vendorAddress || undefined,
      });
      
      const methodLabels: Record<string, string> = {
        'bank_transfer': 'Bank Transfer',
        'cash': 'Cash',
        'cheque': 'Cheque',
        'other': 'Other',
      };
      
      const paymentDetails = [
        { label: 'Payment Method', value: methodLabels[data.payment.method] || data.payment.method },
      ];
      
      if (data.payment.paymentReference) {
        paymentDetails.push({ label: 'Reference', value: data.payment.paymentReference });
      }
      
      y = drawDetailsSection(doc, y, 'PAYMENT DETAILS', '', paymentDetails);
      
      if (data.bills.length > 0) {
        y = drawBillsTable(doc, y, data.bills);
      }
      
      const margin = 50;
      const pageWidth = doc.page.width;
      const rightX = pageWidth - margin;
      const labelWidth = 120;
      const valueWidth = 100;
      
      y += 10;
      doc.moveTo(rightX - 220, y).lineTo(rightX, y).stroke(VERY_LIGHT_GRAY);
      y += 12;
      
      doc.fillColor(DARK_GRAY).font('Helvetica-Bold').fontSize(11);
      doc.text('TOTAL PAYMENT', rightX - 220, y, { width: labelWidth, align: 'right' });
      doc.text(formatCurrency(data.payment.amountTotal), rightX - valueWidth, y, { width: valueWidth, align: 'right' });
      
      y += 40;
      
      y = drawFooterSection(doc, y, 'Payment Information',
        `This remittance advice confirms payment of ${formatCurrency(data.payment.amountTotal)} to ${data.vendorName}. ` +
        `Payment was made on ${formatDate(data.payment.paymentDate)} via ${methodLabels[data.payment.method] || data.payment.method}.` +
        (data.payment.paymentReference ? ` Reference: ${data.payment.paymentReference}.` : ''));
      
      y = drawFooterSection(doc, y, 'Contact',
        `For any queries regarding this payment, please contact ${COMPANY_INFO.contact} at ${COMPANY_INFO.email} or ${COMPANY_INFO.phone}.`);
      
      const pages = doc.bufferedPageRange();
      for (let i = 0; i < pages.count; i++) {
        doc.switchToPage(i);
        drawPageFooter(doc, i + 1, pages.count);
      }
      
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}
