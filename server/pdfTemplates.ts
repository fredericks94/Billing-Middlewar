import PDFDocument from 'pdfkit';
import type { PurchaseOrder, PurchaseOrderItem, Quote, QuoteLineItem, QuoteGroup, VendorPayment, VendorPaymentAllocation, VendorBill, SwmsTemplate, JobSwmsDocument, SwmsSignature, CompanyBranding } from '@shared/schema';

interface BrandingConfig {
  companyName: string;
  tradingName?: string;
  phone?: string;
  email?: string;
  website?: string;
  address?: string;
  city?: string;
  state?: string;
  postcode?: string;
  country?: string;
  abn?: string;
  acn?: string;
  bankName?: string;
  bankBsb?: string;
  bankAccount?: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  paymentTerms?: string;
  invoiceNotes?: string;
  quoteNotes?: string;
  logoUrl?: string;
}

const DEFAULT_BRANDING: BrandingConfig = {
  companyName: 'Your Company Name',
  primaryColor: '#0ea5e9',
  secondaryColor: '#1e293b',
  accentColor: '#10b981',
  paymentTerms: 'Payment due within 14 days',
};

function toBrandingConfig(branding?: CompanyBranding | null): BrandingConfig {
  if (!branding) return DEFAULT_BRANDING;
  return {
    companyName: branding.companyName || DEFAULT_BRANDING.companyName,
    tradingName: branding.tradingName || undefined,
    phone: branding.phone || undefined,
    email: branding.email || undefined,
    website: branding.website || undefined,
    address: branding.address || undefined,
    city: branding.city || undefined,
    state: branding.state || undefined,
    postcode: branding.postcode || undefined,
    country: branding.country || undefined,
    abn: branding.abn || undefined,
    acn: branding.acn || undefined,
    bankName: branding.bankName || undefined,
    bankBsb: branding.bankBsb || undefined,
    bankAccount: branding.bankAccount || undefined,
    primaryColor: branding.primaryColor || DEFAULT_BRANDING.primaryColor,
    secondaryColor: branding.secondaryColor || DEFAULT_BRANDING.secondaryColor,
    accentColor: branding.accentColor || DEFAULT_BRANDING.accentColor,
    paymentTerms: branding.paymentTerms || DEFAULT_BRANDING.paymentTerms,
    invoiceNotes: branding.invoiceNotes || undefined,
    quoteNotes: branding.quoteNotes || undefined,
    logoUrl: branding.logoUrl || undefined,
  };
}

function formatFullAddress(brand: BrandingConfig): string {
  let address = brand.address || '';
  if (brand.city) address += (address ? ', ' : '') + brand.city;
  if (brand.state) address += (address ? ' ' : '') + brand.state;
  if (brand.postcode) address += (address ? ' ' : '') + brand.postcode;
  if (brand.country) address += (address ? ', ' : '') + brand.country;
  return address;
}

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

function getStatusColor(status: string, primaryColor: string): string {
  const statusColors: Record<string, string> = {
    'approved': primaryColor,
    'accepted': primaryColor,
    'paid': primaryColor,
    'sent': '#3B82F6',
    'draft': MEDIUM_GRAY,
    'declined': '#EF4444',
    'rejected': '#EF4444',
    'expired': '#F59E0B',
    'pending': '#F59E0B',
    'confirmed': primaryColor,
    'delivered': primaryColor,
    'cancelled': '#EF4444',
  };
  return statusColors[status.toLowerCase()] || MEDIUM_GRAY;
}

function drawColoredHeaderBar(doc: PDFKit.PDFDocument, color: string): void {
  doc.rect(0, 0, doc.page.width, 10).fill(color);
}

function drawStatusBadge(doc: PDFKit.PDFDocument, status: string, x: number, y: number, primaryColor: string): void {
  const text = status.toUpperCase();
  const color = getStatusColor(status, primaryColor);
  const padding = 8;
  const textWidth = doc.fontSize(9).widthOfString(text);
  
  doc.roundedRect(x - textWidth - padding * 2, y - 2, textWidth + padding * 2, 18, 3)
    .fill(color);
  
  doc.fillColor('#FFFFFF')
    .fontSize(9)
    .font('Helvetica-Bold')
    .text(text, x - textWidth - padding, y + 2, { width: textWidth, align: 'center' });
}

function drawHeader(doc: PDFKit.PDFDocument, docType: string, docNumber: string, dates: { label: string; value: string }[], brand: BrandingConfig, status?: string): number {
  const pageWidth = doc.page.width;
  const margin = 50;
  const rightX = pageWidth - margin;
  
  drawColoredHeaderBar(doc, brand.primaryColor);
  
  let y = 25;
  
  doc.rect(margin, y, 60, 40).stroke(VERY_LIGHT_GRAY);
  doc.fillColor(LIGHT_GRAY).fontSize(8).font('Helvetica');
  doc.text('LOGO', margin + 20, y + 15);
  
  y = 50;
  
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
    drawStatusBadge(doc, status, rightX, y, brand.primaryColor);
    y += 25;
  }
  
  return y + 10;
}

function drawAddressBlock(doc: PDFKit.PDFDocument, startY: number, brand: BrandingConfig, preparedFor: { name: string; company?: string; email?: string; address?: string; phone?: string }): number {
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
  doc.text(brand.companyName, margin, y);
  doc.text(preparedFor.name || '', margin + colWidth, y);
  
  y += 14;
  doc.font('Helvetica').fontSize(9).fillColor(MEDIUM_GRAY);
  if (brand.tradingName) {
    doc.text(`Trading as: ${brand.tradingName}`, margin, y);
    y += 12;
  }
  if (preparedFor.company) doc.text(preparedFor.company, margin + colWidth, y - (brand.tradingName ? 12 : 0));
  
  if (brand.phone) {
    doc.text(brand.phone, margin, y);
  }
  if (preparedFor.phone) doc.text(preparedFor.phone, margin + colWidth, y);
  
  y += 12;
  if (brand.email) {
    doc.text(brand.email, margin, y);
  }
  if (preparedFor.email) doc.text(preparedFor.email, margin + colWidth, y);
  
  y += 12;
  const fullAddress = formatFullAddress(brand);
  if (fullAddress) {
    doc.text(fullAddress, margin, y, { width: colWidth - 20 });
  }
  if (preparedFor.address) doc.text(preparedFor.address, margin + colWidth, y, { width: colWidth - 20 });
  
  y += 24;
  if (brand.abn) {
    doc.text(`ABN: ${brand.abn}`, margin, y);
  }
  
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

export function generatePurchaseOrderPDF(po: PurchaseOrder, items: PurchaseOrderItem[], branding?: CompanyBranding | null): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const brand = toBrandingConfig(branding);
      const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
      const chunks: Buffer[] = [];
      
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      
      let y = drawHeader(doc, 'Purchase Order', po.poNumber, [
        { label: 'Issue Date', value: formatDate(po.issueDate) },
      ], brand, po.status);
      
      y = drawAddressBlock(doc, y, brand, {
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
        'Delivery docket must quote our PO #, job name, and full itemisation (SKU, description, UOM, qty). On drop: record site contact name and capture a delivery photo where safe. Any shortages/damages must be noted on the docket before departure and notified within 24 hours.');
      
      y = drawFooterSection(doc, y, 'SITE REQUIREMENTS',
        'Respect access windows; coordinate if arriving outside the booked slot. Unload as per "Access & Delivery Notes" (manual/forklift/crane). Keep thoroughfares clear and waste removed.');
      
      y = drawFooterSection(doc, y, 'BILLING',
        `Invoice within 7 days of delivery to ${brand.email || 'accounts@company.com'}. Invoice must reference PO #, job name, delivery date, and match docket quantities. GST to be shown separately. Payment as per agreed trade terms.`);
      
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

export function generateInvoicePDF(invoice: CustomerInvoice, branding?: CompanyBranding | null): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const brand = toBrandingConfig(branding);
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
      
      let y = drawHeader(doc, 'Invoice', invoice.invoiceNumber, dates, brand, invoice.status);
      
      y = drawAddressBlock(doc, y, brand, {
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
        brand.paymentTerms || 'This progress payment claim is in accordance with your building contract and takes into account any adjustments to the contract price by variations which have been agreed, signed and accepted.',
        '1. Invoices must be paid within 7 business days. Failure to pay by the due date may result in a notice of intention to suspend work, and if not resolved, may also result in termination of the contract.',
        '2. The customer must notify the builder immediately if any financial delays arise.',
        '3. This invoice is calculated from the contract amount and includes any accepted variation amounts, if any exist.',
        '4. If you have any disputes about this invoice, you must notify the builder immediately.',
      ];
      
      if (brand.invoiceNotes) {
        paymentTerms.push(brand.invoiceNotes);
      }
      
      paymentTerms.forEach(term => {
        doc.text(term, margin, y, { width: doc.page.width - margin * 2 });
        y += doc.heightOfString(term, { width: doc.page.width - margin * 2 }) + 8;
      });
      
      y += 20;
      
      if (brand.bankName || brand.bankBsb || brand.bankAccount) {
        doc.fillColor(DARK_GRAY).font('Helvetica-Bold').fontSize(10);
        doc.text('Bank details', margin, y, { align: 'center', width: doc.page.width - margin * 2 });
        y += 16;
        
        doc.fillColor(DARK_GRAY).font('Helvetica').fontSize(9);
        if (brand.bankName) {
          doc.text(brand.bankName, margin, y, { align: 'center', width: doc.page.width - margin * 2 });
          y += 12;
        }
        doc.text(brand.companyName, margin, y, { align: 'center', width: doc.page.width - margin * 2 });
        y += 12;
        if (brand.bankBsb && brand.bankAccount) {
          doc.text(`BSB: ${brand.bankBsb} Account number: ${brand.bankAccount}`, margin, y, { align: 'center', width: doc.page.width - margin * 2 });
        }
        
        y += 40;
      }
      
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

export function generateQuotePDF(quote: Quote, lineItems: QuoteLineItem[], quoteGroups?: QuoteGroup[], branding?: CompanyBranding | null): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const brand = toBrandingConfig(branding);
      const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
      const chunks: Buffer[] = [];
      
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      
      const margin = 50;
      
      drawColoredHeaderBar(doc, brand.primaryColor);
      
      let y = 25;
      
      doc.rect(margin, y, 60, 40).stroke(VERY_LIGHT_GRAY);
      doc.fillColor(LIGHT_GRAY).fontSize(8).font('Helvetica');
      doc.text('LOGO', margin + 20, y + 15);
      
      y = 50;
      
      doc.fillColor(DARK_GRAY).font('Helvetica-Bold').fontSize(12);
      doc.text(`Job ${quote.quoteNumber.split('-')[0]}`, margin, y);
      y += 20;
      doc.fontSize(16);
      doc.text(`Quote ${quote.quoteNumber}`, margin, y);
      y += 25;
      
      doc.fillColor(MEDIUM_GRAY).font('Helvetica').fontSize(9);
      const introText = brand.quoteNotes || 'Thank you for the opportunity to provide a quotation for your new project. Please contact me if you have any questions or would like to discuss the estimate. If you wish to proceed, please let me know and we can schedule dates. Please note that items not included in the estimate costings have not been accounted for. We look forward to hearing from you.';
      doc.text(introText, margin, y, { width: doc.page.width - margin * 2 });
      y += doc.heightOfString(introText, { width: doc.page.width - margin * 2 }) + 25;
      
      y = drawAddressBlock(doc, y, brand, {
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
        drawStatusBadge(doc, quote.status, rightX, y, brand.primaryColor);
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
        { title: 'Payment Terms', content: brand.paymentTerms || 'Payment required within 7 days of invoice. A deposit may be required for orders over $5,000. Progress payments will be invoiced at agreed milestones.' },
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

export function generateRemittancePDF(data: RemittanceData, branding?: CompanyBranding | null): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const brand = toBrandingConfig(branding);
      const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
      const chunks: Buffer[] = [];
      
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      
      const paymentRef = data.payment.paymentReference || `PAY-${data.payment.id}`;
      
      let y = drawHeader(doc, 'Remittance Advice', paymentRef, [
        { label: 'Payment Date', value: formatDate(data.payment.paymentDate) },
      ], brand, data.payment.status);
      
      y = drawAddressBlock(doc, y, brand, {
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
        `For any queries regarding this payment, please contact ${brand.companyName} at ${brand.email || 'accounts@company.com'} or ${brand.phone || 'our office'}.`);
      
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

interface SwmsSignatureData {
  employeeName: string;
  signatureData: string;
  signedAt: Date | string;
  lat?: number | null;
  lng?: number | null;
}

interface SwmsPdfData {
  template: SwmsTemplate;
  document: JobSwmsDocument;
  signatures: SwmsSignatureData[];
}

const RISK_COLORS: Record<string, string> = {
  'high': '#EF4444',
  'medium': '#F59E0B', 
  'low': '#10B981',
};

function drawSwmsHeader(doc: PDFKit.PDFDocument, template: SwmsTemplate, document: JobSwmsDocument, brand: BrandingConfig): number {
  const margin = 50;
  const pageWidth = doc.page.width;
  
  drawColoredHeaderBar(doc, brand.primaryColor);
  
  let y = 25;
  
  doc.rect(margin, y, 60, 40).stroke(VERY_LIGHT_GRAY);
  doc.fillColor(LIGHT_GRAY).fontSize(8).font('Helvetica');
  doc.text('LOGO', margin + 20, y + 15);
  
  y = 50;
  
  doc.fillColor('#DC2626')
    .fontSize(10)
    .font('Helvetica-Bold')
    .text('SAFE WORK METHOD STATEMENT', margin, y, { align: 'center', width: pageWidth - margin * 2 });
  
  y += 25;
  
  doc.fillColor(DARK_GRAY)
    .fontSize(18)
    .font('Helvetica-Bold')
    .text(template.name, margin, y, { align: 'center', width: pageWidth - margin * 2 });
  
  y += 30;
  
  doc.rect(margin, y, pageWidth - margin * 2, 60)
    .fill('#F3F4F6');
  
  const boxY = y + 12;
  const col1 = margin + 15;
  const col2 = margin + 200;
  const col3 = margin + 380;
  
  doc.fillColor(MEDIUM_GRAY).fontSize(8).font('Helvetica-Bold');
  doc.text('JOB NAME', col1, boxY);
  doc.text('JOB ADDRESS', col2, boxY);
  doc.text('TASK TYPE', col3, boxY);
  
  doc.fillColor(DARK_GRAY).fontSize(10).font('Helvetica');
  doc.text(document.jobName || document.jobId, col1, boxY + 14, { width: 170 });
  doc.text(document.jobAddress || 'Not specified', col2, boxY + 14, { width: 170 });
  doc.text(template.taskType.charAt(0).toUpperCase() + template.taskType.slice(1), col3, boxY + 14, { width: 100 });
  
  return y + 75;
}

function drawHazardsTable(doc: PDFKit.PDFDocument, startY: number, hazards: Array<{ hazard: string; risk: string; controls: string[] }>): number {
  const margin = 50;
  const pageWidth = doc.page.width;
  const tableWidth = pageWidth - margin * 2;
  let y = startY;
  
  doc.fillColor(DARK_GRAY).fontSize(12).font('Helvetica-Bold');
  doc.text('HAZARDS & CONTROL MEASURES', margin, y);
  y += 20;
  
  const colWidths = {
    hazard: tableWidth * 0.25,
    risk: tableWidth * 0.12,
    controls: tableWidth * 0.63,
  };
  
  doc.rect(margin, y, tableWidth, 22).fill('#374151');
  y += 6;
  
  doc.fillColor('#FFFFFF').fontSize(9).font('Helvetica-Bold');
  doc.text('HAZARD', margin + 8, y);
  doc.text('RISK', margin + colWidths.hazard + 8, y);
  doc.text('CONTROL MEASURES', margin + colWidths.hazard + colWidths.risk + 8, y);
  
  y += 22;
  
  hazards.forEach((hazard, index) => {
    const controlsText = hazard.controls.map((c, i) => `${i + 1}. ${c}`).join('\n');
    const rowHeight = Math.max(40, doc.heightOfString(controlsText, { width: colWidths.controls - 16 }) + 16);
    
    if (y + rowHeight > doc.page.height - 100) {
      doc.addPage();
      y = 50;
    }
    
    if (index % 2 === 0) {
      doc.rect(margin, y - 4, tableWidth, rowHeight).fill('#F9FAFB');
    }
    
    doc.fillColor(DARK_GRAY).fontSize(9).font('Helvetica');
    doc.text(hazard.hazard, margin + 8, y, { width: colWidths.hazard - 16 });
    
    const riskColor = RISK_COLORS[hazard.risk.toLowerCase()] || MEDIUM_GRAY;
    const riskWidth = 50;
    doc.roundedRect(margin + colWidths.hazard + 8, y - 2, riskWidth, 18, 3).fill(riskColor);
    doc.fillColor('#FFFFFF').fontSize(8).font('Helvetica-Bold');
    doc.text(hazard.risk.toUpperCase(), margin + colWidths.hazard + 8, y + 2, { width: riskWidth, align: 'center' });
    
    doc.fillColor(DARK_GRAY).fontSize(9).font('Helvetica');
    doc.text(controlsText, margin + colWidths.hazard + colWidths.risk + 8, y, { width: colWidths.controls - 16 });
    
    y += rowHeight;
  });
  
  return y + 15;
}

function drawPpeSection(doc: PDFKit.PDFDocument, startY: number, ppeRequired: string[]): number {
  const margin = 50;
  const pageWidth = doc.page.width;
  let y = startY;
  
  if (y > doc.page.height - 150) {
    doc.addPage();
    y = 50;
  }
  
  doc.fillColor(DARK_GRAY).fontSize(12).font('Helvetica-Bold');
  doc.text('REQUIRED PPE (Personal Protective Equipment)', margin, y);
  y += 20;
  
  const colWidth = (pageWidth - margin * 2) / 3;
  let col = 0;
  
  ppeRequired.forEach((ppe) => {
    const x = margin + (col * colWidth);
    
    doc.rect(x, y, colWidth - 10, 28).stroke(VERY_LIGHT_GRAY);
    doc.fillColor(DARK_GRAY).fontSize(9).font('Helvetica');
    doc.text(`• ${ppe}`, x + 8, y + 8, { width: colWidth - 26 });
    
    col++;
    if (col >= 3) {
      col = 0;
      y += 32;
    }
  });
  
  if (col !== 0) y += 32;
  
  return y + 15;
}

function drawSignaturesSection(doc: PDFKit.PDFDocument, startY: number, signatures: SwmsSignatureData[]): number {
  const margin = 50;
  const pageWidth = doc.page.width;
  let y = startY;
  
  if (y > doc.page.height - 200) {
    doc.addPage();
    y = 50;
  }
  
  doc.fillColor(DARK_GRAY).fontSize(12).font('Helvetica-Bold');
  doc.text('WORKER SIGN-ON', margin, y);
  y += 8;
  
  doc.fillColor(MEDIUM_GRAY).fontSize(9).font('Helvetica');
  doc.text('By signing below, I confirm that I have read, understood, and agree to follow all safety procedures outlined in this SWMS.', margin, y, { width: pageWidth - margin * 2 });
  y += 25;
  
  const tableWidth = pageWidth - margin * 2;
  const colWidths = {
    name: tableWidth * 0.25,
    signature: tableWidth * 0.45,
    date: tableWidth * 0.30,
  };
  
  doc.rect(margin, y, tableWidth, 22).fill('#374151');
  y += 6;
  
  doc.fillColor('#FFFFFF').fontSize(9).font('Helvetica-Bold');
  doc.text('NAME', margin + 8, y);
  doc.text('SIGNATURE', margin + colWidths.name + 8, y);
  doc.text('DATE & TIME', margin + colWidths.name + colWidths.signature + 8, y);
  
  y += 22;
  
  signatures.forEach((sig, index) => {
    const rowHeight = 60;
    
    if (y + rowHeight > doc.page.height - 50) {
      doc.addPage();
      y = 50;
    }
    
    if (index % 2 === 0) {
      doc.rect(margin, y - 4, tableWidth, rowHeight).fill('#F9FAFB');
    }
    
    doc.fillColor(DARK_GRAY).fontSize(10).font('Helvetica-Bold');
    doc.text(sig.employeeName, margin + 8, y + 20);
    
    try {
      if (sig.signatureData && sig.signatureData.startsWith('data:image')) {
        const base64Data = sig.signatureData.split(',')[1];
        const imageBuffer = Buffer.from(base64Data, 'base64');
        doc.image(imageBuffer, margin + colWidths.name + 8, y + 2, { height: 50, fit: [colWidths.signature - 16, 50] });
      }
    } catch (e) {
      doc.fillColor(LIGHT_GRAY).fontSize(9).font('Helvetica-Oblique');
      doc.text('[Signature on file]', margin + colWidths.name + 8, y + 20);
    }
    
    const signedDate = typeof sig.signedAt === 'string' ? new Date(sig.signedAt) : sig.signedAt;
    doc.fillColor(DARK_GRAY).fontSize(9).font('Helvetica');
    doc.text(formatDate(signedDate), margin + colWidths.name + colWidths.signature + 8, y + 15);
    
    const timeStr = signedDate.toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' });
    doc.fillColor(MEDIUM_GRAY).fontSize(8);
    doc.text(timeStr, margin + colWidths.name + colWidths.signature + 8, y + 30);
    
    if (sig.lat && sig.lng) {
      doc.fillColor(LIGHT_GRAY).fontSize(7);
      doc.text(`GPS: ${sig.lat.toFixed(4)}, ${sig.lng.toFixed(4)}`, margin + colWidths.name + colWidths.signature + 8, y + 42);
    }
    
    y += rowHeight;
  });
  
  const emptyRows = Math.max(0, 3 - signatures.length);
  for (let i = 0; i < emptyRows; i++) {
    if (y + 50 > doc.page.height - 50) break;
    
    doc.rect(margin, y, colWidths.name, 50).stroke(VERY_LIGHT_GRAY);
    doc.rect(margin + colWidths.name, y, colWidths.signature, 50).stroke(VERY_LIGHT_GRAY);
    doc.rect(margin + colWidths.name + colWidths.signature, y, colWidths.date, 50).stroke(VERY_LIGHT_GRAY);
    
    y += 50;
  }
  
  return y + 15;
}

export function generateSwmsPDF(data: SwmsPdfData, branding?: CompanyBranding | null): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const brand = toBrandingConfig(branding);
      const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
      const chunks: Buffer[] = [];
      
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      
      let y = drawSwmsHeader(doc, data.template, data.document, brand);
      
      if (data.template.description) {
        doc.fillColor(MEDIUM_GRAY).fontSize(10).font('Helvetica');
        doc.text(data.template.description, 50, y, { width: doc.page.width - 100 });
        y += doc.heightOfString(data.template.description, { width: doc.page.width - 100 }) + 20;
      }
      
      if (data.template.hazards && data.template.hazards.length > 0) {
        y = drawHazardsTable(doc, y, data.template.hazards);
      }
      
      if (data.template.ppeRequired && data.template.ppeRequired.length > 0) {
        y = drawPpeSection(doc, y, data.template.ppeRequired);
      }
      
      y = drawSignaturesSection(doc, y, data.signatures);
      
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
