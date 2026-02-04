import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { 
  Plus, 
  FileText, 
  Edit2, 
  Trash2, 
  Copy, 
  Check, 
  Eye,
  FileCheck,
  FileSpreadsheet,
  Receipt,
  ClipboardList,
  Star,
  Download
} from "lucide-react";
import type { DocumentTemplate, InsertDocumentTemplate, CompanyBranding } from "@shared/schema";

const documentTypeConfig = {
  quote: { label: "Quote", icon: FileText, color: "text-blue-500" },
  work_order: { label: "Work Order", icon: ClipboardList, color: "text-amber-500" },
  purchase_order: { label: "Purchase Order", icon: FileSpreadsheet, color: "text-green-500" },
  invoice: { label: "Invoice", icon: Receipt, color: "text-purple-500" },
};

function TemplateCard({ template, onEdit, onDelete, onDuplicate, onSetDefault }: { 
  template: DocumentTemplate; 
  onEdit: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onSetDefault: () => void;
}) {
  const config = documentTypeConfig[template.documentType as keyof typeof documentTypeConfig];
  const Icon = config?.icon || FileText;
  
  return (
    <Card className="relative group">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <Icon className={`h-5 w-5 flex-shrink-0 ${config?.color || "text-muted-foreground"}`} />
            <div className="min-w-0">
              <CardTitle className="text-base truncate" data-testid={`text-template-name-${template.id}`}>
                {template.name}
              </CardTitle>
              <CardDescription className="text-xs">
                {config?.label || template.documentType}
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            {template.isDefault && (
              <Badge variant="secondary" className="text-xs">
                <Star className="h-3 w-3 mr-1" />
                Default
              </Badge>
            )}
            {!template.isActive && (
              <Badge variant="outline" className="text-xs text-muted-foreground">
                Inactive
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="text-sm text-muted-foreground space-y-1">
          <p>Due: {template.dueDays} days</p>
          <p>{template.requireSignature ? "Signature required" : "No signature"}</p>
        </div>
        <Separator className="my-3" />
        <div className="flex items-center gap-1 flex-wrap">
          <Button variant="ghost" size="sm" onClick={onEdit} data-testid={`button-edit-template-${template.id}`}>
            <Edit2 className="h-4 w-4 mr-1" />
            Edit
          </Button>
          <Button variant="ghost" size="sm" onClick={onDuplicate} data-testid={`button-duplicate-template-${template.id}`}>
            <Copy className="h-4 w-4 mr-1" />
            Duplicate
          </Button>
          {!template.isDefault && (
            <Button variant="ghost" size="sm" onClick={onSetDefault} data-testid={`button-default-template-${template.id}`}>
              <Star className="h-4 w-4 mr-1" />
              Set Default
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={onDelete} className="text-destructive" data-testid={`button-delete-template-${template.id}`}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function TemplateEditor({ 
  template, 
  onSave, 
  onCancel, 
  isNew = false 
}: { 
  template: Partial<InsertDocumentTemplate>; 
  onSave: (data: InsertDocumentTemplate) => void;
  onCancel: () => void;
  isNew?: boolean;
}) {
  const { data: branding } = useQuery<CompanyBranding>({
    queryKey: ["/api/company-branding"],
  });

  const [formData, setFormData] = useState<Partial<InsertDocumentTemplate>>({
    name: "",
    documentType: "quote",
    isDefault: false,
    isActive: true,
    headerHtml: "",
    showLogo: true,
    logoPosition: "left",
    showPreparedBy: true,
    preparedByName: "",
    preparedByOrganization: "",
    preparedByPhone: "",
    preparedByEmail: "",
    preparedByAddress: "",
    footerHtml: "",
    showPageNumbers: true,
    showLineItems: true,
    showAmounts: true,
    showQuantities: true,
    showUnitPrices: true,
    showDescriptions: true,
    showImages: false,
    requireSignature: false,
    signatureDisclaimer: "",
    dueDays: 14,
    paymentTermsText: "",
    primaryColor: "#3b82f6",
    accentColor: "#f59e0b",
    ...template,
  });

  const handleSubmit = () => {
    if (!formData.name || !formData.documentType) return;
    onSave(formData as InsertDocumentTemplate);
  };

  return (
    <div className="space-y-6">
      <Tabs defaultValue="general" className="w-full">
        <TabsList className="w-full justify-start flex-wrap gap-1">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="header">Header</TabsTrigger>
          <TabsTrigger value="content">Content</TabsTrigger>
          <TabsTrigger value="footer">Footer</TabsTrigger>
          <TabsTrigger value="preview">Preview</TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="space-y-4 mt-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="name">Template Name</Label>
              <Input
                id="name"
                value={formData.name || ""}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Standard Quote"
                data-testid="input-template-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="documentType">Document Type</Label>
              <Select
                value={formData.documentType || "quote"}
                onValueChange={(value) => setFormData({ ...formData, documentType: value })}
              >
                <SelectTrigger data-testid="select-document-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="quote">Quote</SelectItem>
                  <SelectItem value="work_order">Work Order</SelectItem>
                  <SelectItem value="purchase_order">Purchase Order</SelectItem>
                  <SelectItem value="invoice">Invoice</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="dueDays">Due Days</Label>
              <Input
                id="dueDays"
                type="number"
                value={formData.dueDays || 14}
                onChange={(e) => setFormData({ ...formData, dueDays: parseInt(e.target.value) || 14 })}
                data-testid="input-due-days"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="primaryColor">Primary Color</Label>
              <div className="flex gap-2">
                <Input
                  id="primaryColor"
                  type="color"
                  value={formData.primaryColor || "#3b82f6"}
                  onChange={(e) => setFormData({ ...formData, primaryColor: e.target.value })}
                  className="w-12 h-9 p-1 cursor-pointer"
                  data-testid="input-primary-color"
                />
                <Input
                  value={formData.primaryColor || "#3b82f6"}
                  onChange={(e) => setFormData({ ...formData, primaryColor: e.target.value })}
                  className="flex-1 font-mono"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <Label htmlFor="isActive">Active</Label>
              <Switch
                id="isActive"
                checked={formData.isActive ?? true}
                onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
                data-testid="switch-is-active"
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="isDefault">Set as Default</Label>
              <Switch
                id="isDefault"
                checked={formData.isDefault ?? false}
                onCheckedChange={(checked) => setFormData({ ...formData, isDefault: checked })}
                data-testid="switch-is-default"
              />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="header" className="space-y-4 mt-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="showLogo">Show Logo</Label>
              <Switch
                id="showLogo"
                checked={formData.showLogo ?? true}
                onCheckedChange={(checked) => setFormData({ ...formData, showLogo: checked })}
                data-testid="switch-show-logo"
              />
            </div>
            
            {formData.showLogo && (
              <div className="space-y-2">
                <Label htmlFor="logoPosition">Logo Position</Label>
                <Select
                  value={formData.logoPosition || "left"}
                  onValueChange={(value) => setFormData({ ...formData, logoPosition: value })}
                >
                  <SelectTrigger data-testid="select-logo-position">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="left">Left</SelectItem>
                    <SelectItem value="center">Center</SelectItem>
                    <SelectItem value="right">Right</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <Separator />

            <div className="flex items-center justify-between">
              <Label htmlFor="showPreparedBy">Show Prepared By Section</Label>
              <Switch
                id="showPreparedBy"
                checked={formData.showPreparedBy ?? true}
                onCheckedChange={(checked) => setFormData({ ...formData, showPreparedBy: checked })}
                data-testid="switch-show-prepared-by"
              />
            </div>

            {formData.showPreparedBy && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="preparedByName">Name</Label>
                  <Input
                    id="preparedByName"
                    value={formData.preparedByName || ""}
                    onChange={(e) => setFormData({ ...formData, preparedByName: e.target.value })}
                    placeholder="John Smith"
                    data-testid="input-prepared-by-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="preparedByOrganization">Organization</Label>
                  <Input
                    id="preparedByOrganization"
                    value={formData.preparedByOrganization || ""}
                    onChange={(e) => setFormData({ ...formData, preparedByOrganization: e.target.value })}
                    placeholder="Your Company Name"
                    data-testid="input-prepared-by-org"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="preparedByPhone">Phone</Label>
                  <Input
                    id="preparedByPhone"
                    value={formData.preparedByPhone || ""}
                    onChange={(e) => setFormData({ ...formData, preparedByPhone: e.target.value })}
                    placeholder="(555) 123-4567"
                    data-testid="input-prepared-by-phone"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="preparedByEmail">Email</Label>
                  <Input
                    id="preparedByEmail"
                    value={formData.preparedByEmail || ""}
                    onChange={(e) => setFormData({ ...formData, preparedByEmail: e.target.value })}
                    placeholder="email@company.com"
                    data-testid="input-prepared-by-email"
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="preparedByAddress">Address</Label>
                  <Textarea
                    id="preparedByAddress"
                    value={formData.preparedByAddress || ""}
                    onChange={(e) => setFormData({ ...formData, preparedByAddress: e.target.value })}
                    placeholder="123 Business St, City, State 12345"
                    rows={2}
                    data-testid="input-prepared-by-address"
                  />
                </div>
              </div>
            )}

            <Separator />

            <div className="space-y-2">
              <Label htmlFor="headerHtml">Custom Header Content</Label>
              <Textarea
                id="headerHtml"
                value={formData.headerHtml || ""}
                onChange={(e) => setFormData({ ...formData, headerHtml: e.target.value })}
                placeholder="Additional header content (supports basic HTML)"
                rows={4}
                data-testid="input-header-html"
              />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="content" className="space-y-4 mt-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label htmlFor="showLineItems">Show Line Items</Label>
              <Switch
                id="showLineItems"
                checked={formData.showLineItems ?? true}
                onCheckedChange={(checked) => setFormData({ ...formData, showLineItems: checked })}
                data-testid="switch-show-line-items"
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="showQuantities">Show Quantities</Label>
              <Switch
                id="showQuantities"
                checked={formData.showQuantities ?? true}
                onCheckedChange={(checked) => setFormData({ ...formData, showQuantities: checked })}
                data-testid="switch-show-quantities"
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="showUnitPrices">Show Unit Prices</Label>
              <Switch
                id="showUnitPrices"
                checked={formData.showUnitPrices ?? true}
                onCheckedChange={(checked) => setFormData({ ...formData, showUnitPrices: checked })}
                data-testid="switch-show-unit-prices"
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="showAmounts">Show Amounts</Label>
              <Switch
                id="showAmounts"
                checked={formData.showAmounts ?? true}
                onCheckedChange={(checked) => setFormData({ ...formData, showAmounts: checked })}
                data-testid="switch-show-amounts"
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="showDescriptions">Show Descriptions</Label>
              <Switch
                id="showDescriptions"
                checked={formData.showDescriptions ?? true}
                onCheckedChange={(checked) => setFormData({ ...formData, showDescriptions: checked })}
                data-testid="switch-show-descriptions"
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="showImages">Show Images</Label>
              <Switch
                id="showImages"
                checked={formData.showImages ?? false}
                onCheckedChange={(checked) => setFormData({ ...formData, showImages: checked })}
                data-testid="switch-show-images"
              />
            </div>
          </div>

          <Separator />

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label htmlFor="requireSignature">Require Signature</Label>
              <Switch
                id="requireSignature"
                checked={formData.requireSignature ?? false}
                onCheckedChange={(checked) => setFormData({ ...formData, requireSignature: checked })}
                data-testid="switch-require-signature"
              />
            </div>
            
            {formData.requireSignature && (
              <div className="space-y-2">
                <Label htmlFor="signatureDisclaimer">Signature Disclaimer</Label>
                <Textarea
                  id="signatureDisclaimer"
                  value={formData.signatureDisclaimer || ""}
                  onChange={(e) => setFormData({ ...formData, signatureDisclaimer: e.target.value })}
                  placeholder="By signing below, you agree to the terms and conditions outlined in this document."
                  rows={3}
                  data-testid="input-signature-disclaimer"
                />
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="footer" className="space-y-4 mt-4">
          <div className="flex items-center justify-between">
            <Label htmlFor="showPageNumbers">Show Page Numbers</Label>
            <Switch
              id="showPageNumbers"
              checked={formData.showPageNumbers ?? true}
              onCheckedChange={(checked) => setFormData({ ...formData, showPageNumbers: checked })}
              data-testid="switch-show-page-numbers"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="paymentTermsText">Payment Terms</Label>
            <Textarea
              id="paymentTermsText"
              value={formData.paymentTermsText || ""}
              onChange={(e) => setFormData({ ...formData, paymentTermsText: e.target.value })}
              placeholder="Payment is due within 14 days of invoice date. Late payments may incur additional fees."
              rows={3}
              data-testid="input-payment-terms"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="footerHtml">Custom Footer Content</Label>
            <Textarea
              id="footerHtml"
              value={formData.footerHtml || ""}
              onChange={(e) => setFormData({ ...formData, footerHtml: e.target.value })}
              placeholder="Thank you for your business!"
              rows={4}
              data-testid="input-footer-html"
            />
          </div>
        </TabsContent>

        <TabsContent value="preview" className="mt-4">
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Eye className="h-4 w-4" />
                    Document Preview
                  </CardTitle>
                  <CardDescription>This is a simplified preview of your template</CardDescription>
                </div>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={async () => {
                    try {
                      const response = await fetch('/api/document-templates/sample-pdf', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(formData),
                      });
                      if (!response.ok) throw new Error('Failed to generate PDF');
                      const blob = await response.blob();
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `sample-${formData.documentType || 'document'}.pdf`;
                      a.click();
                      URL.revokeObjectURL(url);
                    } catch (error) {
                      console.error('Error downloading sample:', error);
                    }
                  }}
                  data-testid="button-download-sample"
                >
                  <Download className="h-4 w-4 mr-1" />
                  Download Sample
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div 
                className="border rounded-md p-6 bg-white dark:bg-gray-900 min-h-[400px] space-y-4"
                style={{ borderColor: formData.primaryColor || "#3b82f6" }}
              >
                <div className={`flex items-start gap-4 ${
                  formData.logoPosition === "center" ? "justify-center" : 
                  formData.logoPosition === "right" ? "justify-end" : "justify-start"
                }`}>
                  {formData.showLogo && (
                    branding?.logoUrl ? (
                      <img 
                        src={branding.logoUrl} 
                        alt="Company Logo" 
                        className="h-12 max-w-[120px] object-contain"
                      />
                    ) : (
                      <div 
                        className="w-24 h-12 rounded flex items-center justify-center text-white text-xs font-medium"
                        style={{ backgroundColor: formData.primaryColor || "#3b82f6" }}
                      >
                        LOGO
                      </div>
                    )
                  )}
                </div>

                {formData.showPreparedBy && (
                  <div className="text-sm space-y-1">
                    <p className="font-medium">{formData.preparedByName || "Your Name"}</p>
                    <p className="text-muted-foreground">{formData.preparedByOrganization || "Your Organization"}</p>
                    <p className="text-muted-foreground">{formData.preparedByPhone || "(555) 123-4567"}</p>
                    <p className="text-muted-foreground">{formData.preparedByEmail || "email@example.com"}</p>
                  </div>
                )}

                <Separator />

                {formData.showLineItems && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-4 gap-2 text-xs font-medium text-muted-foreground pb-1 border-b">
                      <span>Item</span>
                      {formData.showQuantities && <span className="text-right">Qty</span>}
                      {formData.showUnitPrices && <span className="text-right">Price</span>}
                      {formData.showAmounts && <span className="text-right">Amount</span>}
                    </div>
                    <div className="grid grid-cols-4 gap-2 text-sm">
                      <span>Sample Item 1</span>
                      {formData.showQuantities && <span className="text-right">2</span>}
                      {formData.showUnitPrices && <span className="text-right">$50.00</span>}
                      {formData.showAmounts && <span className="text-right">$100.00</span>}
                    </div>
                    <div className="grid grid-cols-4 gap-2 text-sm">
                      <span>Sample Item 2</span>
                      {formData.showQuantities && <span className="text-right">1</span>}
                      {formData.showUnitPrices && <span className="text-right">$75.00</span>}
                      {formData.showAmounts && <span className="text-right">$75.00</span>}
                    </div>
                  </div>
                )}

                {formData.requireSignature && (
                  <div className="pt-4 border-t space-y-2">
                    <p className="text-xs text-muted-foreground">{formData.signatureDisclaimer || "Signature disclaimer text"}</p>
                    <div className="flex gap-4">
                      <div className="flex-1">
                        <div className="border-b border-dashed h-8"></div>
                        <p className="text-xs text-muted-foreground mt-1">Signature</p>
                      </div>
                      <div className="w-32">
                        <div className="border-b border-dashed h-8"></div>
                        <p className="text-xs text-muted-foreground mt-1">Date</p>
                      </div>
                    </div>
                  </div>
                )}

                {formData.paymentTermsText && (
                  <div className="pt-4 text-xs text-muted-foreground whitespace-pre-wrap">
                    {formData.paymentTermsText}
                  </div>
                )}

                {formData.footerHtml && (
                  <div className="pt-4 text-xs text-muted-foreground border-t mt-4">
                    <div className="pt-2 whitespace-pre-wrap space-y-2">
                      {formData.footerHtml.split(/\n\n+/).map((paragraph, index) => (
                        <p key={index}>{paragraph}</p>
                      ))}
                    </div>
                  </div>
                )}

                {formData.showPageNumbers && (
                  <div className="pt-4 text-center text-xs text-muted-foreground">
                    Page 1 of 1
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="flex justify-end gap-2 pt-4 border-t">
        <Button variant="outline" onClick={onCancel} data-testid="button-cancel-template">
          Cancel
        </Button>
        <Button onClick={handleSubmit} data-testid="button-save-template">
          <Check className="h-4 w-4 mr-2" />
          {isNew ? "Create Template" : "Save Changes"}
        </Button>
      </div>
    </div>
  );
}

export default function DocumentTemplatesPage() {
  const { toast } = useToast();
  const [editingTemplate, setEditingTemplate] = useState<DocumentTemplate | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [selectedType, setSelectedType] = useState<string>("all");

  const { data: templates, isLoading } = useQuery<DocumentTemplate[]>({
    queryKey: ["/api/document-templates"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: InsertDocumentTemplate) => {
      return apiRequest("POST", "/api/document-templates", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/document-templates"] });
      toast({ title: "Template created successfully" });
      setIsCreating(false);
    },
    onError: () => {
      toast({ title: "Failed to create template", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<InsertDocumentTemplate> }) => {
      return apiRequest("PATCH", `/api/document-templates/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/document-templates"] });
      toast({ title: "Template updated successfully" });
      setEditingTemplate(null);
    },
    onError: () => {
      toast({ title: "Failed to update template", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/document-templates/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/document-templates"] });
      toast({ title: "Template deleted" });
    },
    onError: () => {
      toast({ title: "Failed to delete template", variant: "destructive" });
    },
  });

  const setDefaultMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("POST", `/api/document-templates/${id}/set-default`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/document-templates"] });
      toast({ title: "Default template updated" });
    },
    onError: () => {
      toast({ title: "Failed to set default template", variant: "destructive" });
    },
  });

  const handleDuplicate = (template: DocumentTemplate) => {
    const duplicate: InsertDocumentTemplate = {
      ...template,
      name: `${template.name} (Copy)`,
      isDefault: false,
    };
    delete (duplicate as any).id;
    delete (duplicate as any).createdAt;
    delete (duplicate as any).updatedAt;
    createMutation.mutate(duplicate);
  };

  const filteredTemplates = templates?.filter(
    (t) => selectedType === "all" || t.documentType === selectedType
  );

  if (editingTemplate) {
    return (
      <div className="p-6">
        <h2 className="text-xl font-semibold mb-4">Edit Template: {editingTemplate.name}</h2>
        <TemplateEditor
          template={editingTemplate}
          onSave={(data) => updateMutation.mutate({ id: editingTemplate.id, data })}
          onCancel={() => setEditingTemplate(null)}
        />
      </div>
    );
  }

  if (isCreating) {
    return (
      <div className="p-6">
        <h2 className="text-xl font-semibold mb-4">Create New Template</h2>
        <TemplateEditor
          template={{}}
          onSave={(data) => createMutation.mutate(data)}
          onCancel={() => setIsCreating(false)}
          isNew
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">Document Templates</h2>
          <p className="text-sm text-muted-foreground">
            Customize headers, footers, and formatting for your documents
          </p>
        </div>
        <Button onClick={() => setIsCreating(true)} data-testid="button-create-template">
          <Plus className="h-4 w-4 mr-2" />
          New Template
        </Button>
      </div>

      <div className="flex gap-2 flex-wrap">
        <Button
          variant={selectedType === "all" ? "default" : "outline"}
          size="sm"
          onClick={() => setSelectedType("all")}
          data-testid="filter-all"
        >
          All
        </Button>
        {Object.entries(documentTypeConfig).map(([type, config]) => (
          <Button
            key={type}
            variant={selectedType === type ? "default" : "outline"}
            size="sm"
            onClick={() => setSelectedType(type)}
            data-testid={`filter-${type}`}
          >
            <config.icon className="h-4 w-4 mr-1" />
            {config.label}
          </Button>
        ))}
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-4 w-24" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-16 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : !filteredTemplates?.length ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FileCheck className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No templates yet</h3>
            <p className="text-sm text-muted-foreground text-center mb-4">
              Create your first document template to customize your quotes, invoices, and more.
            </p>
            <Button onClick={() => setIsCreating(true)} data-testid="button-create-first-template">
              <Plus className="h-4 w-4 mr-2" />
              Create Template
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTemplates.map((template) => (
            <TemplateCard
              key={template.id}
              template={template}
              onEdit={() => setEditingTemplate(template)}
              onDelete={() => deleteMutation.mutate(template.id)}
              onDuplicate={() => handleDuplicate(template)}
              onSetDefault={() => setDefaultMutation.mutate(template.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
