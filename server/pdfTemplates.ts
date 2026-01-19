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
  ownerName?: string;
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
    ownerName: (branding as any).ownerName || undefined,
  };
}

function formatFullAddress(brand: BrandingConfig): string {
  const parts: string[] = [];
  if (brand.address) parts.push(brand.address);
  if (brand.city) parts.push(brand.city);
  if (brand.state) parts.push(brand.state);
  if (brand.postcode) parts.push(brand.postcode);
  if (brand.country) parts.push(brand.country);
  return parts.join(', ');
}

const DARK_TEXT = '#1a1a2e';
const MEDIUM_TEXT = '#4a4a5c';
const LIGHT_TEXT = '#7a7a8c';
const BORDER_COLOR = '#e5e5e5';
const TABLE_HEADER_BG = '#f8f9fa';
const HIGHLIGHT_BG = '#fafbfc';

function formatDate(date: Date | string | null | undefined): string {
  if (!date) return '';
  const d = typeof date === 'string' ? new Date(date) : date;
  const day = d.getDate();
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${day} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

function formatCurrency(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return '$0.00';
  return `$${amount.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : { r: 14, g: 165, b: 233 };
}

async function loadLogoBuffer(logoUrl: string): Promise<Buffer | null> {
  try {
    if (logoUrl.startsWith('data:image')) {
      const base64Data = logoUrl.split(',')[1];
      return Buffer.from(base64Data, 'base64');
    }
    const response = await fetch(logoUrl);
    if (!response.ok) return null;
    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  } catch {
    return null;
  }
}

function drawLogoPlaceholder(doc: PDFKit.PDFDocument, x: number, y: number, width: number, height: number, brand: BrandingConfig, logoBuffer?: Buffer | null): void {
  if (logoBuffer) {
    try {
      doc.image(logoBuffer, x, y, { fit: [width, height], align: 'center', valign: 'center' });
      return;
    } catch {
    }
  }
  const rgb = hexToRgb(brand.primaryColor);
  doc.roundedRect(x, y, width, height, 4).fill(`rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`);
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(10);
  const initials = brand.companyName.split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();
  doc.text(initials, x, y + height / 2 - 5, { width, align: 'center' });
}

function drawProfessionalHeader(
  doc: PDFKit.PDFDocument, 
  jobNumber: string, 
  documentTitle: string, 
  documentNumber: string,
  introMessage: string,
  brand: BrandingConfig,
  preparedFor: { name: string; company?: string; email?: string; address?: string; phone?: string },
  logoBuffer?: Buffer | null
): number {
  const margin = 50;
  const pageWidth = doc.page.width;
  const contentWidth = pageWidth - margin * 2;
  
  let y = 40;
  
  drawLogoPlaceholder(doc, margin, y, 60, 50, brand, logoBuffer);
  
  y = 50;
  doc.fillColor(DARK_TEXT).font('Helvetica-Bold').fontSize(14);
  doc.text(`Job ${jobNumber}`, margin + 75, y);
  y += 22;
  doc.fontSize(22);
  doc.text(`${documentTitle} ${documentNumber}`, margin + 75, y);
  y += 40;
  
  if (introMessage) {
    doc.fillColor(MEDIUM_TEXT).font('Helvetica').fontSize(10);
    doc.text(introMessage, margin, y, { width: contentWidth, lineGap: 3 });
    y += doc.heightOfString(introMessage, { width: contentWidth }) + 20;
  }
  
  const colWidth = contentWidth / 2 - 10;
  
  doc.fillColor(LIGHT_TEXT).font('Helvetica-Bold').fontSize(9);
  doc.text('Prepared By', margin, y);
  doc.text('Prepared For', margin + colWidth + 20, y);
  y += 16;
  
  const leftColY = y;
  doc.fillColor(DARK_TEXT).font('Helvetica-Bold').fontSize(11);
  doc.text(brand.ownerName || 'Your Name', margin, y);
  y += 16;
  doc.fillColor(MEDIUM_TEXT).font('Helvetica').fontSize(10);
  doc.text(brand.companyName, margin, y);
  y += 14;
  if (brand.phone) {
    doc.text(brand.phone, margin, y);
    y += 14;
  }
  if (brand.email) {
    doc.fillColor(brand.primaryColor);
    doc.text(brand.email, margin, y);
    y += 14;
  }
  doc.fillColor(MEDIUM_TEXT);
  const fullAddress = formatFullAddress(brand);
  if (fullAddress) {
    doc.text(fullAddress, margin, y, { width: colWidth });
    y += doc.heightOfString(fullAddress, { width: colWidth }) + 4;
  }
  if (brand.abn) {
    doc.text(`ABN: ${brand.abn}`, margin, y);
    y += 14;
  }
  
  let rightY = leftColY;
  if (preparedFor.company) {
    doc.fillColor(DARK_TEXT).font('Helvetica-Bold').fontSize(11);
    doc.text(preparedFor.company, margin + colWidth + 20, rightY);
    rightY += 16;
  }
  doc.fillColor(MEDIUM_TEXT).font('Helvetica').fontSize(10);
  if (preparedFor.name) {
    doc.text(preparedFor.name, margin + colWidth + 20, rightY);
    rightY += 14;
  }
  if (preparedFor.email) {
    doc.fillColor(brand.primaryColor);
    doc.text(preparedFor.email, margin + colWidth + 20, rightY);
    rightY += 14;
  }
  doc.fillColor(MEDIUM_TEXT);
  if (preparedFor.address) {
    doc.text(preparedFor.address, margin + colWidth + 20, rightY, { width: colWidth });
    rightY += doc.heightOfString(preparedFor.address, { width: colWidth }) + 4;
  }
  
  return Math.max(y, rightY) + 25;
}

function drawSectionHeader(doc: PDFKit.PDFDocument, startY: number, title: string, primaryColor: string): number {
  const margin = 50;
  const pageWidth = doc.page.width;
  let y = startY;
  
  const rgb = hexToRgb(primaryColor);
  doc.rect(margin - 5, y - 2, 3, 18).fill(`rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`);
  doc.fillColor(DARK_TEXT).font('Helvetica-Bold').fontSize(13);
  doc.text(title, margin + 5, y);
  y += 24;
  
  return y;
}

function drawSubsectionHeader(doc: PDFKit.PDFDocument, startY: number, title: string): number {
  const margin = 50;
  let y = startY;
  
  doc.fillColor(DARK_TEXT).font('Helvetica-Bold').fontSize(11);
  doc.text(title, margin, y);
  y += 18;
  
  return y;
}

function drawDescriptionText(doc: PDFKit.PDFDocument, startY: number, text: string): number {
  const margin = 50;
  const pageWidth = doc.page.width;
  let y = startY;
  
  doc.fillColor(MEDIUM_TEXT).font('Helvetica').fontSize(10);
  doc.text(text, margin, y, { width: pageWidth - margin * 2, lineGap: 2 });
  y += doc.heightOfString(text, { width: pageWidth - margin * 2 }) + 10;
  
  return y;
}

function drawBulletPoint(doc: PDFKit.PDFDocument, startY: number, text: string, indent: number = 0): number {
  const margin = 50 + indent;
  const pageWidth = doc.page.width;
  let y = startY;
  
  doc.fillColor(MEDIUM_TEXT).font('Helvetica').fontSize(10);
  doc.text('•', margin, y);
  doc.text(text, margin + 12, y, { width: pageWidth - margin * 2 - 12 });
  y += doc.heightOfString(text, { width: pageWidth - margin * 2 - 12 }) + 6;
  
  return y;
}

function drawProfessionalTotalsTable(doc: PDFKit.PDFDocument, startY: number, subtotal: number, gst: number, total: number): number {
  const margin = 50;
  const pageWidth = doc.page.width;
  const tableWidth = 220;
  const startX = pageWidth - margin - tableWidth;
  let y = startY;
  
  doc.rect(startX, y, tableWidth, 90).fill(TABLE_HEADER_BG);
  
  y += 15;
  doc.fillColor(MEDIUM_TEXT).font('Helvetica').fontSize(10);
  doc.text('SUBTOTAL', startX + 15, y);
  doc.text(formatCurrency(subtotal), startX + tableWidth - 15, y, { width: 100, align: 'right' });
  
  y += 22;
  doc.text('GST (10%)', startX + 15, y);
  doc.text(formatCurrency(gst), startX + tableWidth - 15, y, { width: 100, align: 'right' });
  
  y += 22;
  doc.moveTo(startX + 15, y).lineTo(startX + tableWidth - 15, y).stroke(BORDER_COLOR);
  y += 12;
  
  doc.fillColor(DARK_TEXT).font('Helvetica-Bold').fontSize(12);
  doc.text('TOTAL', startX + 15, y);
  doc.text(formatCurrency(total), startX + tableWidth - 15, y, { width: 100, align: 'right' });
  
  return startY + 100;
}

function drawTermsSection(doc: PDFKit.PDFDocument, startY: number, title: string, content: string, primaryColor: string): number {
  const margin = 50;
  const pageWidth = doc.page.width;
  let y = startY;
  
  if (y > doc.page.height - 100) {
    doc.addPage();
    y = 50;
  }
  
  doc.fillColor(DARK_TEXT).font('Helvetica-Bold').fontSize(10);
  doc.text(title, margin, y);
  y += 14;
  
  doc.fillColor(MEDIUM_TEXT).font('Helvetica').fontSize(9);
  doc.text(content, margin, y, { width: pageWidth - margin * 2, lineGap: 2 });
  y += doc.heightOfString(content, { width: pageWidth - margin * 2 }) + 12;
  
  return y;
}

function drawPageFooter(doc: PDFKit.PDFDocument, pageNum: number, totalPages: number, brand: BrandingConfig): void {
  const margin = 50;
  const pageWidth = doc.page.width;
  const y = doc.page.height - 35;
  
  doc.moveTo(margin, y - 10).lineTo(pageWidth - margin, y - 10).stroke(BORDER_COLOR);
  
  doc.fillColor(LIGHT_TEXT).font('Helvetica').fontSize(8);
  doc.text(brand.companyName, margin, y);
  doc.text(`Page ${pageNum} of ${totalPages}`, margin, y, { width: pageWidth - margin * 2, align: 'right' });
}

function drawPortfolioSection(doc: PDFKit.PDFDocument, startY: number, brand: BrandingConfig): number {
  const margin = 50;
  const pageWidth = doc.page.width;
  let y = startY;
  
  if (y > doc.page.height - 200) {
    doc.addPage();
    y = 50;
  }
  
  y += 20;
  doc.fillColor(LIGHT_TEXT).font('Helvetica').fontSize(10);
  doc.text('OUR RECENT PROJECTS', margin, y, { width: pageWidth - margin * 2, align: 'center' });
  y += 25;
  
  const boxWidth = 150;
  const boxHeight = 90;
  const gap = 20;
  const totalWidth = boxWidth * 3 + gap * 2;
  const startX = (pageWidth - totalWidth) / 2;
  
  for (let i = 0; i < 3; i++) {
    const x = startX + i * (boxWidth + gap);
    doc.roundedRect(x, y, boxWidth, boxHeight, 6).fill('#f0f0f0');
    doc.fillColor(LIGHT_TEXT).fontSize(8);
    doc.text('Project Image', x, y + boxHeight / 2 - 4, { width: boxWidth, align: 'center' });
  }
  
  y += boxHeight + 30;
  
  doc.fillColor(MEDIUM_TEXT).font('Helvetica').fontSize(10);
  doc.text('If you\'re satisfied with our service, please leave us a review!', margin, y, { width: pageWidth - margin * 2, align: 'center' });
  y += 18;
  
  doc.fillColor('#F59E0B').font('Helvetica').fontSize(18);
  doc.text('★★★★★', margin, y, { width: pageWidth - margin * 2, align: 'center' });
  
  return y + 30;
}

export async function generatePurchaseOrderPDF(po: PurchaseOrder, items: PurchaseOrderItem[], branding?: CompanyBranding | null): Promise<Buffer> {
  const brand = toBrandingConfig(branding);
  const logoBuffer = brand.logoUrl ? await loadLogoBuffer(brand.logoUrl) : null;
  
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
      const chunks: Buffer[] = [];
      
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      
      const margin = 50;
      const pageWidth = doc.page.width;
      const contentWidth = pageWidth - margin * 2;
      
      const introMessage = `This Purchase Order confirms the materials and services requested for the project. Please deliver as specified below. Contact us if you have any questions regarding this order.`;
      
      let y = drawProfessionalHeader(
        doc,
        po.jobName?.split(' ')[0] || 'N/A',
        'Purchase Order',
        po.poNumber,
        introMessage,
        brand,
        {
          name: po.vendorName,
          email: po.vendorEmail || undefined,
          phone: po.vendorPhone || undefined,
        },
        logoBuffer
      );
      
      doc.moveTo(margin, y).lineTo(pageWidth - margin, y).stroke(BORDER_COLOR);
      y += 20;
      
      const colWidth = contentWidth / 3;
      doc.fillColor(LIGHT_TEXT).font('Helvetica-Bold').fontSize(8);
      doc.text('ISSUE DATE', margin, y);
      doc.text('REQUIRED BY', margin + colWidth, y);
      doc.text('JOB/PROJECT', margin + colWidth * 2, y);
      y += 12;
      
      doc.fillColor(DARK_TEXT).font('Helvetica').fontSize(10);
      doc.text(formatDate(po.issueDate), margin, y);
      doc.text(po.deliveryDate ? formatDate(po.deliveryDate) : 'ASAP', margin + colWidth, y);
      doc.text(po.jobName || 'N/A', margin + colWidth * 2, y);
      y += 25;
      
      doc.moveTo(margin, y).lineTo(pageWidth - margin, y).stroke(BORDER_COLOR);
      y += 20;
      
      if (po.deliveryAddress) {
        y = drawSubsectionHeader(doc, y, 'Delivery Address');
        y = drawDescriptionText(doc, y, po.deliveryAddress);
      }
      
      if (po.deliveryNotes) {
        y = drawSubsectionHeader(doc, y, 'Access & Delivery Notes');
        y = drawDescriptionText(doc, y, po.deliveryNotes);
      }
      
      y = drawSectionHeader(doc, y, 'Order Items', brand.primaryColor);
      
      doc.rect(margin, y, contentWidth, 25).fill(TABLE_HEADER_BG);
      y += 8;
      doc.fillColor(MEDIUM_TEXT).font('Helvetica-Bold').fontSize(8);
      doc.text('DESCRIPTION', margin + 10, y);
      doc.text('QTY', margin + contentWidth * 0.55, y, { width: 50, align: 'right' });
      doc.text('UNIT PRICE', margin + contentWidth * 0.70, y, { width: 70, align: 'right' });
      doc.text('TOTAL', margin + contentWidth * 0.85, y, { width: 60, align: 'right' });
      y += 22;
      
      items.forEach((item, index) => {
        if (y > doc.page.height - 100) {
          doc.addPage();
          y = 50;
        }
        
        if (index % 2 === 0) {
          doc.rect(margin, y - 5, contentWidth, 28).fill(HIGHLIGHT_BG);
        }
        
        doc.fillColor(DARK_TEXT).font('Helvetica').fontSize(9);
        doc.text(item.description, margin + 10, y, { width: contentWidth * 0.5 });
        doc.text(`${item.quantity} ${item.unit || 'Each'}`, margin + contentWidth * 0.55, y, { width: 50, align: 'right' });
        doc.text(formatCurrency(item.unitPrice), margin + contentWidth * 0.70, y, { width: 70, align: 'right' });
        doc.text(formatCurrency(item.amount), margin + contentWidth * 0.85, y, { width: 60, align: 'right' });
        y += 28;
      });
      
      y += 15;
      y = drawProfessionalTotalsTable(doc, y, po.subtotal || 0, po.gst || 0, po.total || 0);
      
      y += 20;
      y = drawSectionHeader(doc, y, 'Terms & Conditions', brand.primaryColor);
      
      y = drawTermsSection(doc, y, 'WHS & Standards',
        'Materials must comply with relevant AS/NZS standards and manufacturer specifications. Drivers must follow WHS Act 2011 obligations and site safety directions at all times.', brand.primaryColor);
      
      y = drawTermsSection(doc, y, 'Delivery & Evidence',
        `Delivery docket must quote our PO #${po.poNumber}, job name, and full itemisation. Record site contact name and capture a delivery photo. Any shortages or damages must be noted on the docket and notified within 24 hours.`, brand.primaryColor);
      
      y = drawTermsSection(doc, y, 'Billing',
        `Invoice within 7 days of delivery to ${brand.email || 'accounts@company.com'}. Invoice must reference PO #, job name, delivery date, and match docket quantities. GST to be shown separately.`, brand.primaryColor);
      
      const pages = doc.bufferedPageRange();
      for (let i = 0; i < pages.count; i++) {
        doc.switchToPage(i);
        drawPageFooter(doc, i + 1, pages.count, brand);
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

export async function generateInvoicePDF(invoice: CustomerInvoice, branding?: CompanyBranding | null): Promise<Buffer> {
  const brand = toBrandingConfig(branding);
  const logoBuffer = brand.logoUrl ? await loadLogoBuffer(brand.logoUrl) : null;
  
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
      const chunks: Buffer[] = [];
      
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      
      const margin = 50;
      const pageWidth = doc.page.width;
      const contentWidth = pageWidth - margin * 2;
      
      const introMessage = `Thank you for your continued partnership. This invoice is for work completed on your project. Please process payment by the due date shown below. Contact us if you have any questions.`;
      
      const jobNum = invoice.invoiceNumber.split('-')[0] || 'N/A';
      
      let y = drawProfessionalHeader(
        doc,
        jobNum,
        'Invoice',
        invoice.invoiceNumber,
        introMessage,
        brand,
        {
          name: invoice.customerName,
          email: invoice.customerEmail || undefined,
          address: invoice.customerAddress || undefined,
        },
        logoBuffer
      );
      
      doc.moveTo(margin, y).lineTo(pageWidth - margin, y).stroke(BORDER_COLOR);
      y += 20;
      
      const colWidth = contentWidth / 3;
      doc.fillColor(LIGHT_TEXT).font('Helvetica-Bold').fontSize(8);
      doc.text('INVOICE DATE', margin, y);
      doc.text('PAYMENT DUE', margin + colWidth, y);
      doc.text('PROJECT', margin + colWidth * 2, y);
      y += 12;
      
      doc.fillColor(DARK_TEXT).font('Helvetica').fontSize(10);
      doc.text(formatDate(invoice.invoiceDate), margin, y);
      doc.text(invoice.dueDate ? formatDate(invoice.dueDate) : 'On Receipt', margin + colWidth, y);
      doc.text(invoice.jobName || 'N/A', margin + colWidth * 2, y);
      y += 30;
      
      if (invoice.lineItems && invoice.lineItems.length > 0) {
        y = drawSectionHeader(doc, y, 'Invoice Items', brand.primaryColor);
        
        const groupedItems = new Map<string, typeof invoice.lineItems>();
        invoice.lineItems.forEach(item => {
          const category = item.category || 'Services';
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
          
          const groupTotal = items.reduce((sum, item) => sum + (item.amount || 0), 0);
          
          y = drawSubsectionHeader(doc, y, category);
          
          items.forEach(item => {
            doc.fillColor(MEDIUM_TEXT).font('Helvetica').fontSize(10);
            doc.text(item.description, margin + 15, y, { width: contentWidth - 120 });
            doc.text(formatCurrency(item.amount), pageWidth - margin - 80, y, { width: 80, align: 'right' });
            y += doc.heightOfString(item.description, { width: contentWidth - 120 }) + 8;
          });
          
          y += 10;
        });
      }
      
      y += 10;
      y = drawProfessionalTotalsTable(doc, y, invoice.subtotal || 0, invoice.gst || 0, invoice.total || 0);
      
      y += 30;
      y = drawSectionHeader(doc, y, 'Payment Terms', brand.primaryColor);
      
      const paymentTerms = brand.paymentTerms || 'Payment is due within 7 business days of the invoice date.';
      y = drawDescriptionText(doc, y, paymentTerms);
      
      y = drawBulletPoint(doc, y, 'Invoices must be paid by the due date. Failure to pay may result in suspension of work.');
      y = drawBulletPoint(doc, y, 'Please notify us immediately if any financial delays arise.');
      y = drawBulletPoint(doc, y, 'If you have any disputes about this invoice, please contact us within 7 days.');
      
      if (brand.bankName || brand.bankBsb || brand.bankAccount) {
        y += 20;
        y = drawSectionHeader(doc, y, 'Bank Details', brand.primaryColor);
        
        doc.fillColor(DARK_TEXT).font('Helvetica-Bold').fontSize(10);
        doc.text(brand.bankName || 'Bank', margin, y);
        y += 16;
        doc.fillColor(MEDIUM_TEXT).font('Helvetica').fontSize(10);
        doc.text(`Account Name: ${brand.companyName}`, margin, y);
        y += 14;
        if (brand.bankBsb) {
          doc.text(`BSB: ${brand.bankBsb}`, margin, y);
          y += 14;
        }
        if (brand.bankAccount) {
          doc.text(`Account Number: ${brand.bankAccount}`, margin, y);
          y += 14;
        }
      }
      
      y += 20;
      y = drawPortfolioSection(doc, y, brand);
      
      const pages = doc.bufferedPageRange();
      for (let i = 0; i < pages.count; i++) {
        doc.switchToPage(i);
        drawPageFooter(doc, i + 1, pages.count, brand);
      }
      
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

export async function generateQuotePDF(quote: Quote, lineItems: QuoteLineItem[], quoteGroups?: QuoteGroup[], branding?: CompanyBranding | null): Promise<Buffer> {
  const brand = toBrandingConfig(branding);
  const logoBuffer = brand.logoUrl ? await loadLogoBuffer(brand.logoUrl) : null;
  
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
      const chunks: Buffer[] = [];
      
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      
      const margin = 50;
      const pageWidth = doc.page.width;
      const contentWidth = pageWidth - margin * 2;
      
      const introMessage = brand.quoteNotes || 
        `Thank you for the opportunity to provide a quotation for your new project. Please contact me if you have any questions or would like to discuss the estimate. If you wish to proceed, please let me know and we can schedule dates. Please note that items not included in the estimate costings have not been accounted for. We look forward to hearing from you.`;
      
      const jobNum = quote.quoteNumber.split('-')[0] || 'N/A';
      
      let y = drawProfessionalHeader(
        doc,
        jobNum,
        'Quote',
        quote.quoteNumber,
        introMessage,
        brand,
        {
          name: quote.customerName,
          company: quote.customerName,
          email: quote.customerEmail || undefined,
          address: quote.customerAddress || undefined,
        },
        logoBuffer
      );
      
      doc.moveTo(margin, y).lineTo(pageWidth - margin, y).stroke(BORDER_COLOR);
      y += 20;
      
      const colWidth = contentWidth / 3;
      doc.fillColor(LIGHT_TEXT).font('Helvetica-Bold').fontSize(8);
      doc.text('QUOTE DATE', margin, y);
      doc.text('VALID UNTIL', margin + colWidth, y);
      doc.text('PROJECT ADDRESS', margin + colWidth * 2, y);
      y += 12;
      
      doc.fillColor(DARK_TEXT).font('Helvetica').fontSize(10);
      doc.text(formatDate(quote.issueDate), margin, y);
      doc.text(quote.expiryDate ? formatDate(quote.expiryDate) : '30 days', margin + colWidth, y);
      doc.text(quote.customerAddress || 'As specified', margin + colWidth * 2, y, { width: colWidth });
      y += 30;
      
      const groupedItems = new Map<string, QuoteLineItem[]>();
      lineItems.forEach(item => {
        const category = item.category || 'General';
        if (!groupedItems.has(category)) {
          groupedItems.set(category, []);
        }
        groupedItems.get(category)!.push(item);
      });
      
      doc.moveTo(margin, y).lineTo(pageWidth - margin, y).stroke(BORDER_COLOR);
      y += 8;
      doc.fillColor(MEDIUM_TEXT).font('Helvetica-Bold').fontSize(9);
      doc.text('DESCRIPTION', margin, y);
      y += 20;
      doc.moveTo(margin, y).lineTo(pageWidth - margin, y).stroke(BORDER_COLOR);
      y += 15;
      
      groupedItems.forEach((items, category) => {
        if (y > doc.page.height - 120) {
          doc.addPage();
          y = 50;
        }
        
        const groupTotal = items.reduce((sum, item) => {
          const amount = item.amount || (item.quantity || 1) * (item.unitPrice || 0);
          return sum + amount;
        }, 0);
        
        y = drawSectionHeader(doc, y, category, brand.primaryColor);
        
        items.forEach(item => {
          if (y > doc.page.height - 80) {
            doc.addPage();
            y = 50;
          }
          
          if (item.description.includes('\n')) {
            const lines = item.description.split('\n');
            lines.forEach((line, idx) => {
              if (line.trim()) {
                if (idx === 0) {
                  y = drawSubsectionHeader(doc, y, line);
                } else {
                  y = drawDescriptionText(doc, y, line);
                }
              }
            });
          } else {
            y = drawDescriptionText(doc, y, item.description);
          }
        });
        
        y += 5;
      });
      
      y += 10;
      y = drawProfessionalTotalsTable(doc, y, quote.subtotal || 0, quote.gst || 0, quote.total || 0);
      
      y += 25;
      y = drawSectionHeader(doc, y, 'Payment Terms', brand.primaryColor);
      y = drawDescriptionText(doc, y, brand.paymentTerms || 'A 50% progress payment is required after plasterboard hanging, with the remaining 50% due upon completion of all works. Payment terms are strictly 7 days from the invoice date.');
      
      y = drawSectionHeader(doc, y, 'Site Access & Preparation', brand.primaryColor);
      y = drawDescriptionText(doc, y, 'The builder is responsible for providing clear and safe access to the work area at all times. All areas must be free from obstructions, debris, or interference from other trades.');
      
      y = drawSectionHeader(doc, y, 'Variations & Additional Work', brand.primaryColor);
      y = drawDescriptionText(doc, y, 'Any work requested outside the original quoted scope will be treated as a variation and quoted separately before proceeding. This includes stairwells, overhead cupboards, return visits, extra reveals, bulkheads, and corrections of other trades\' work.');
      
      y = drawSectionHeader(doc, y, 'Warranty - Workmanship', brand.primaryColor);
      y = drawDescriptionText(doc, y, `${brand.companyName} provides a 12-month warranty on all workmanship, commencing from the date of practical completion or handover. All works are carried out in line with AS/NZS 2589 and delivered to a Level 4 finish standard unless otherwise agreed in writing.`);
      
      y = drawSectionHeader(doc, y, 'Quote Validity', brand.primaryColor);
      y = drawDescriptionText(doc, y, 'All quotations are valid for 28 days from the issue date. Quotes are based on the job being completed in one continuous stage.');
      
      y += 20;
      y = drawPortfolioSection(doc, y, brand);
      
      const pages = doc.bufferedPageRange();
      for (let i = 0; i < pages.count; i++) {
        doc.switchToPage(i);
        drawPageFooter(doc, i + 1, pages.count, brand);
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
  const contentWidth = pageWidth - margin * 2;
  let y = startY;
  
  doc.rect(margin, y, contentWidth, 28).fill(TABLE_HEADER_BG);
  y += 8;
  
  doc.fillColor(MEDIUM_TEXT).fontSize(9).font('Helvetica-Bold');
  doc.text('BILL NUMBER', margin + 15, y, { width: contentWidth * 0.25 });
  doc.text('BILL DATE', margin + contentWidth * 0.25, y, { width: contentWidth * 0.25, align: 'center' });
  doc.text('BILL AMOUNT', margin + contentWidth * 0.50, y, { width: contentWidth * 0.25, align: 'right' });
  doc.text('AMOUNT PAID', margin + contentWidth * 0.75, y, { width: contentWidth * 0.20, align: 'right' });
  
  y += 26;
  
  bills.forEach((bill, index) => {
    if (y > doc.page.height - 100) {
      doc.addPage();
      y = 50;
    }
    
    if (index % 2 === 0) {
      doc.rect(margin, y - 5, contentWidth, 26).fill(HIGHLIGHT_BG);
    }
    
    doc.fillColor(DARK_TEXT).font('Helvetica').fontSize(10);
    doc.text(bill.billNumber, margin + 15, y, { width: contentWidth * 0.25 });
    doc.text(formatDate(bill.billDate), margin + contentWidth * 0.25, y, { width: contentWidth * 0.25, align: 'center' });
    doc.text(formatCurrency(bill.billAmount), margin + contentWidth * 0.50, y, { width: contentWidth * 0.25, align: 'right' });
    doc.text(formatCurrency(bill.amountPaid), margin + contentWidth * 0.75, y, { width: contentWidth * 0.20, align: 'right' });
    
    y += 26;
  });
  
  return y + 10;
}

export async function generateRemittancePDF(data: RemittanceData, branding?: CompanyBranding | null): Promise<Buffer> {
  const brand = toBrandingConfig(branding);
  const logoBuffer = brand.logoUrl ? await loadLogoBuffer(brand.logoUrl) : null;
  
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
      const chunks: Buffer[] = [];
      
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      
      const margin = 50;
      const pageWidth = doc.page.width;
      const contentWidth = pageWidth - margin * 2;
      
      const paymentRef = data.payment.paymentReference || `PAY-${data.payment.id}`;
      const introMessage = `This remittance advice confirms payment has been made for the bills listed below. Please reconcile this payment against your records. Contact us if you have any queries.`;
      
      let y = drawProfessionalHeader(
        doc,
        paymentRef,
        'Remittance Advice',
        paymentRef,
        introMessage,
        brand,
        {
          name: data.vendorName,
          email: data.vendorEmail || undefined,
          phone: data.vendorPhone || undefined,
          address: data.vendorAddress || undefined,
        },
        logoBuffer
      );
      
      doc.moveTo(margin, y).lineTo(pageWidth - margin, y).stroke(BORDER_COLOR);
      y += 20;
      
      const methodLabels: Record<string, string> = {
        'bank_transfer': 'Bank Transfer',
        'cash': 'Cash',
        'cheque': 'Cheque',
        'other': 'Other',
      };
      
      const colWidth = contentWidth / 3;
      doc.fillColor(LIGHT_TEXT).font('Helvetica-Bold').fontSize(8);
      doc.text('PAYMENT DATE', margin, y);
      doc.text('PAYMENT METHOD', margin + colWidth, y);
      doc.text('REFERENCE', margin + colWidth * 2, y);
      y += 12;
      
      doc.fillColor(DARK_TEXT).font('Helvetica').fontSize(10);
      doc.text(formatDate(data.payment.paymentDate), margin, y);
      doc.text(methodLabels[data.payment.method] || data.payment.method, margin + colWidth, y);
      doc.text(data.payment.paymentReference || 'N/A', margin + colWidth * 2, y);
      y += 30;
      
      if (data.bills.length > 0) {
        y = drawSectionHeader(doc, y, 'Bills Paid', brand.primaryColor);
        y = drawBillsTable(doc, y, data.bills);
      }
      
      y += 10;
      
      const tableWidth = 220;
      const startX = pageWidth - margin - tableWidth;
      
      doc.rect(startX, y, tableWidth, 45).fill(TABLE_HEADER_BG);
      y += 15;
      
      doc.fillColor(DARK_TEXT).font('Helvetica-Bold').fontSize(12);
      doc.text('TOTAL PAYMENT', startX + 15, y);
      doc.text(formatCurrency(data.payment.amountTotal), startX + tableWidth - 15, y, { width: 100, align: 'right' });
      
      y += 60;
      
      y = drawTermsSection(doc, y, 'Payment Confirmation',
        `This remittance advice confirms payment of ${formatCurrency(data.payment.amountTotal)} to ${data.vendorName}. Payment was made on ${formatDate(data.payment.paymentDate)} via ${methodLabels[data.payment.method] || data.payment.method}.`, brand.primaryColor);
      
      y = drawTermsSection(doc, y, 'Contact',
        `For any queries regarding this payment, please contact ${brand.companyName} at ${brand.email || 'accounts@company.com'} or ${brand.phone || 'our office'}.`, brand.primaryColor);
      
      const pages = doc.bufferedPageRange();
      for (let i = 0; i < pages.count; i++) {
        doc.switchToPage(i);
        drawPageFooter(doc, i + 1, pages.count, brand);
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

function drawSwmsHeader(doc: PDFKit.PDFDocument, template: SwmsTemplate, document: JobSwmsDocument, brand: BrandingConfig, logoBuffer?: Buffer | null): number {
  const margin = 50;
  const pageWidth = doc.page.width;
  let y = 40;
  
  drawLogoPlaceholder(doc, margin, y, 60, 50, brand, logoBuffer);
  
  y = 50;
  const rgb = hexToRgb('#DC2626');
  doc.fillColor(`rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`).font('Helvetica-Bold').fontSize(10);
  doc.text('SAFE WORK METHOD STATEMENT', margin + 75, y);
  y += 22;
  
  doc.fillColor(DARK_TEXT).fontSize(18);
  doc.text(template.name, margin + 75, y);
  y += 40;
  
  doc.rect(margin, y, pageWidth - margin * 2, 60).fill(TABLE_HEADER_BG);
  
  const boxY = y + 12;
  const col1 = margin + 15;
  const col2 = margin + 200;
  const col3 = margin + 380;
  
  doc.fillColor(LIGHT_TEXT).fontSize(8).font('Helvetica-Bold');
  doc.text('JOB NAME', col1, boxY);
  doc.text('JOB ADDRESS', col2, boxY);
  doc.text('TASK TYPE', col3, boxY);
  
  doc.fillColor(DARK_TEXT).fontSize(10).font('Helvetica');
  doc.text(document.jobName || document.jobId, col1, boxY + 14, { width: 170 });
  doc.text(document.jobAddress || 'Not specified', col2, boxY + 14, { width: 170 });
  doc.text(template.taskType.charAt(0).toUpperCase() + template.taskType.slice(1), col3, boxY + 14, { width: 100 });
  
  return y + 75;
}

function drawHazardsTable(doc: PDFKit.PDFDocument, startY: number, hazards: Array<{ hazard: string; risk: string; controls: string[] }>, primaryColor: string): number {
  const margin = 50;
  const pageWidth = doc.page.width;
  const contentWidth = pageWidth - margin * 2;
  let y = startY;
  
  y = drawSectionHeader(doc, y, 'Hazards & Control Measures', primaryColor);
  
  doc.rect(margin, y, contentWidth, 25).fill(DARK_TEXT);
  y += 7;
  
  doc.fillColor('#FFFFFF').fontSize(9).font('Helvetica-Bold');
  doc.text('HAZARD', margin + 10, y, { width: contentWidth * 0.25 });
  doc.text('RISK', margin + contentWidth * 0.25, y, { width: contentWidth * 0.12 });
  doc.text('CONTROL MEASURES', margin + contentWidth * 0.37, y, { width: contentWidth * 0.63 });
  
  y += 23;
  
  hazards.forEach((hazard, index) => {
    const controlsText = hazard.controls.map((c, i) => `${i + 1}. ${c}`).join('\n');
    const rowHeight = Math.max(45, doc.heightOfString(controlsText, { width: contentWidth * 0.58 }) + 20);
    
    if (y + rowHeight > doc.page.height - 100) {
      doc.addPage();
      y = 50;
    }
    
    if (index % 2 === 0) {
      doc.rect(margin, y - 5, contentWidth, rowHeight).fill(HIGHLIGHT_BG);
    }
    
    doc.fillColor(DARK_TEXT).fontSize(9).font('Helvetica');
    doc.text(hazard.hazard, margin + 10, y, { width: contentWidth * 0.23 });
    
    const riskColor = RISK_COLORS[hazard.risk.toLowerCase()] || LIGHT_TEXT;
    doc.roundedRect(margin + contentWidth * 0.25, y - 2, 55, 20, 3).fill(riskColor);
    doc.fillColor('#FFFFFF').fontSize(8).font('Helvetica-Bold');
    doc.text(hazard.risk.toUpperCase(), margin + contentWidth * 0.25, y + 3, { width: 55, align: 'center' });
    
    doc.fillColor(MEDIUM_TEXT).fontSize(9).font('Helvetica');
    doc.text(controlsText, margin + contentWidth * 0.37, y, { width: contentWidth * 0.58 });
    
    y += rowHeight;
  });
  
  return y + 15;
}

function drawPpeSection(doc: PDFKit.PDFDocument, startY: number, ppeRequired: string[], primaryColor: string): number {
  const margin = 50;
  const pageWidth = doc.page.width;
  const contentWidth = pageWidth - margin * 2;
  let y = startY;
  
  if (y > doc.page.height - 150) {
    doc.addPage();
    y = 50;
  }
  
  y = drawSectionHeader(doc, y, 'Required PPE (Personal Protective Equipment)', primaryColor);
  
  const colWidth = contentWidth / 3;
  let col = 0;
  
  ppeRequired.forEach((ppe) => {
    const x = margin + (col * colWidth);
    
    doc.roundedRect(x, y, colWidth - 10, 32, 4).fill(TABLE_HEADER_BG);
    doc.fillColor(DARK_TEXT).fontSize(9).font('Helvetica');
    doc.text(`✓ ${ppe}`, x + 10, y + 10, { width: colWidth - 30 });
    
    col++;
    if (col >= 3) {
      col = 0;
      y += 38;
    }
  });
  
  if (col !== 0) y += 38;
  
  return y + 15;
}

function drawSignaturesSection(doc: PDFKit.PDFDocument, startY: number, signatures: SwmsSignatureData[], primaryColor: string): number {
  const margin = 50;
  const pageWidth = doc.page.width;
  const contentWidth = pageWidth - margin * 2;
  let y = startY;
  
  if (y > doc.page.height - 200) {
    doc.addPage();
    y = 50;
  }
  
  y = drawSectionHeader(doc, y, 'Worker Sign-On', primaryColor);
  
  doc.fillColor(MEDIUM_TEXT).fontSize(9).font('Helvetica');
  doc.text('By signing below, I confirm that I have read, understood, and agree to follow all safety procedures outlined in this SWMS.', margin, y, { width: contentWidth });
  y += 25;
  
  doc.rect(margin, y, contentWidth, 25).fill(DARK_TEXT);
  y += 7;
  
  doc.fillColor('#FFFFFF').fontSize(9).font('Helvetica-Bold');
  doc.text('NAME', margin + 10, y, { width: contentWidth * 0.25 });
  doc.text('SIGNATURE', margin + contentWidth * 0.25, y, { width: contentWidth * 0.45 });
  doc.text('DATE & TIME', margin + contentWidth * 0.70, y, { width: contentWidth * 0.30 });
  
  y += 23;
  
  signatures.forEach((sig, index) => {
    const rowHeight = 65;
    
    if (y + rowHeight > doc.page.height - 50) {
      doc.addPage();
      y = 50;
    }
    
    if (index % 2 === 0) {
      doc.rect(margin, y - 5, contentWidth, rowHeight).fill(HIGHLIGHT_BG);
    }
    
    doc.fillColor(DARK_TEXT).fontSize(10).font('Helvetica-Bold');
    doc.text(sig.employeeName, margin + 10, y + 22);
    
    try {
      if (sig.signatureData && sig.signatureData.startsWith('data:image')) {
        const base64Data = sig.signatureData.split(',')[1];
        const imageBuffer = Buffer.from(base64Data, 'base64');
        doc.image(imageBuffer, margin + contentWidth * 0.25, y + 5, { height: 50, fit: [contentWidth * 0.40, 50] });
      }
    } catch (e) {
      doc.fillColor(LIGHT_TEXT).fontSize(9).font('Helvetica-Oblique');
      doc.text('[Signature on file]', margin + contentWidth * 0.25, y + 22);
    }
    
    const signedDate = typeof sig.signedAt === 'string' ? new Date(sig.signedAt) : sig.signedAt;
    doc.fillColor(DARK_TEXT).fontSize(9).font('Helvetica');
    doc.text(formatDate(signedDate), margin + contentWidth * 0.70, y + 15);
    
    const timeStr = signedDate.toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' });
    doc.fillColor(LIGHT_TEXT).fontSize(8);
    doc.text(timeStr, margin + contentWidth * 0.70, y + 30);
    
    if (sig.lat && sig.lng) {
      doc.fillColor(LIGHT_TEXT).fontSize(7);
      doc.text(`GPS: ${sig.lat.toFixed(4)}, ${sig.lng.toFixed(4)}`, margin + contentWidth * 0.70, y + 44);
    }
    
    y += rowHeight;
  });
  
  const emptyRows = Math.max(0, 3 - signatures.length);
  for (let i = 0; i < emptyRows; i++) {
    if (y + 55 > doc.page.height - 50) break;
    
    const bgColor = (signatures.length + i) % 2 === 0 ? HIGHLIGHT_BG : '#FFFFFF';
    doc.rect(margin, y - 5, contentWidth, 55).fill(bgColor);
    doc.rect(margin, y - 5, contentWidth * 0.25, 55).stroke(BORDER_COLOR);
    doc.rect(margin + contentWidth * 0.25, y - 5, contentWidth * 0.45, 55).stroke(BORDER_COLOR);
    doc.rect(margin + contentWidth * 0.70, y - 5, contentWidth * 0.30, 55).stroke(BORDER_COLOR);
    
    y += 55;
  }
  
  return y + 15;
}

export async function generateSwmsPDF(data: SwmsPdfData, branding?: CompanyBranding | null): Promise<Buffer> {
  const brand = toBrandingConfig(branding);
  const logoBuffer = brand.logoUrl ? await loadLogoBuffer(brand.logoUrl) : null;
  
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
      const chunks: Buffer[] = [];
      
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      
      let y = drawSwmsHeader(doc, data.template, data.document, brand, logoBuffer);
      
      if (data.template.description) {
        doc.fillColor(MEDIUM_TEXT).fontSize(10).font('Helvetica');
        doc.text(data.template.description, 50, y, { width: doc.page.width - 100 });
        y += doc.heightOfString(data.template.description, { width: doc.page.width - 100 }) + 20;
      }
      
      if (data.template.hazards && data.template.hazards.length > 0) {
        y = drawHazardsTable(doc, y, data.template.hazards, brand.primaryColor);
      }
      
      if (data.template.ppeRequired && data.template.ppeRequired.length > 0) {
        y = drawPpeSection(doc, y, data.template.ppeRequired, brand.primaryColor);
      }
      
      y = drawSignaturesSection(doc, y, data.signatures, brand.primaryColor);
      
      const pages = doc.bufferedPageRange();
      for (let i = 0; i < pages.count; i++) {
        doc.switchToPage(i);
        drawPageFooter(doc, i + 1, pages.count, brand);
      }
      
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}
