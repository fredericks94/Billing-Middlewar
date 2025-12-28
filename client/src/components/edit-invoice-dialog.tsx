import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Pencil, Plus, Trash2, Save, RefreshCw } from "lucide-react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { ProcessedEmail, ExpenseCategory, JobtreadJob, JobtreadVendorCached } from "@shared/schema";

interface EditInvoiceDialogProps {
  email: ProcessedEmail | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface LineItem {
  description: string;
  amount: number;
  category?: string;
  accountCode?: string;
}

interface XeroAccount {
  accountId: string;
  code: string;
  name: string;
  type: string;
}

export function EditInvoiceDialog({ email, open, onOpenChange }: EditInvoiceDialogProps) {
  const { toast } = useToast();
  
  const [vendorName, setVendorName] = useState("");
  const [jobId, setJobId] = useState("");
  const [jobName, setJobName] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceDate, setInvoiceDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [subtotal, setSubtotal] = useState("");
  const [gst, setGst] = useState("");
  const [total, setTotal] = useState("");
  const [lineItems, setLineItems] = useState<LineItem[]>([]);
  const [jobtreadJobId, setJobtreadJobId] = useState("");
  const [jobtreadVendorId, setJobtreadVendorId] = useState("");

  const { data: expenseCategories } = useQuery<ExpenseCategory[]>({
    queryKey: ["/api/settings/expense-categories"],
  });

  const { data: cachedJobs, refetch: refetchJobs, isLoading: isLoadingJobs } = useQuery<JobtreadJob[]>({
    queryKey: ["/api/jobtread/cached-jobs"],
  });

  const { data: cachedVendors, refetch: refetchVendors, isLoading: isLoadingVendors } = useQuery<JobtreadVendorCached[]>({
    queryKey: ["/api/jobtread/cached-vendors"],
  });

  const { data: xeroAccounts, refetch: refetchXeroAccounts, isLoading: isLoadingXeroAccounts } = useQuery<XeroAccount[]>({
    queryKey: ["/api/xero/accounts"],
    enabled: open,
  });

  const syncJobsMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/jobtread/sync-jobs");
    },
    onSuccess: () => {
      refetchJobs();
      toast({ title: "Jobs synced from JobTread" });
    },
    onError: () => {
      toast({ title: "Failed to sync jobs", variant: "destructive" });
    },
  });

  const syncVendorsMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/jobtread/sync-vendors");
    },
    onSuccess: () => {
      refetchVendors();
      toast({ title: "Vendors synced from JobTread" });
    },
    onError: () => {
      toast({ title: "Failed to sync vendors", variant: "destructive" });
    },
  });

  useEffect(() => {
    if (email) {
      setVendorName(email.vendorName || "");
      setJobId(email.jobId || "");
      setJobName(email.jobName || "");
      setInvoiceNumber(email.invoiceNumber || "");
      setInvoiceDate(email.invoiceDate || "");
      setDueDate(email.dueDate || "");
      setSubtotal(email.subtotal?.toString() || "");
      setGst(email.gst?.toString() || "");
      setTotal(email.total?.toString() || "");
      setLineItems(email.lineItems ? [...(email.lineItems as LineItem[])] : []);
      setJobtreadJobId((email as ProcessedEmail & { jobtreadJobId?: string }).jobtreadJobId || "");
      setJobtreadVendorId((email as ProcessedEmail & { jobtreadVendorId?: string }).jobtreadVendorId || "");
    }
  }, [email]);

  const handleJobSelect = (jobtreadId: string) => {
    setJobtreadJobId(jobtreadId);
    const selectedJob = cachedJobs?.find(j => j.jobtreadId === jobtreadId);
    if (selectedJob) {
      setJobId(selectedJob.jobtreadId);
      setJobName(selectedJob.name);
    }
  };

  const handleVendorSelect = (jobtreadId: string) => {
    setJobtreadVendorId(jobtreadId);
    const selectedVendor = cachedVendors?.find(v => v.jobtreadId === jobtreadId);
    if (selectedVendor) {
      setVendorName(selectedVendor.name);
    }
  };

  const editMutation = useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const response = await apiRequest("PATCH", `/api/emails/${email?.id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/emails"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/audit-logs"] });
      toast({
        title: "Invoice updated",
        description: "The invoice has been updated successfully.",
      });
      onOpenChange(false);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update invoice. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSave = () => {
    const parseNumber = (val: string): number | null => {
      if (!val || val.trim() === "") return null;
      const num = parseFloat(val);
      return isNaN(num) ? null : num;
    };

    const validLineItems = lineItems
      .filter(item => item.description.trim() !== "")
      .map(item => ({
        description: item.description,
        amount: isNaN(item.amount) ? 0 : item.amount,
        category: item.category || undefined,
        accountCode: item.accountCode || undefined,
      }));

    const data = {
      vendorName: vendorName || null,
      jobId: jobId || null,
      jobName: jobName || null,
      invoiceNumber: invoiceNumber || null,
      invoiceDate: invoiceDate || null,
      dueDate: dueDate || null,
      subtotal: parseNumber(subtotal),
      gst: parseNumber(gst),
      total: parseNumber(total),
      lineItems: validLineItems,
      jobtreadJobId: jobtreadJobId || null,
      jobtreadVendorId: jobtreadVendorId || null,
    };
    editMutation.mutate(data);
  };

  const addLineItem = () => {
    setLineItems([...lineItems, { description: "", amount: 0, category: "", accountCode: "" }]);
  };

  const removeLineItem = (index: number) => {
    setLineItems(lineItems.filter((_, i) => i !== index));
  };

  const updateLineItem = (index: number, field: keyof LineItem, value: string | number) => {
    const updated = [...lineItems];
    if (field === "amount") {
      updated[index] = { ...updated[index], [field]: parseFloat(value as string) || 0 };
    } else {
      updated[index] = { ...updated[index], [field]: value as string };
    }
    setLineItems(updated);
  };

  if (!email) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="h-5 w-5" />
            Edit Invoice
          </DialogTitle>
          <DialogDescription>
            Update the extracted invoice data before approval
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[60vh] pr-4">
          <div className="space-y-6">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label>JobTread Vendor</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => syncVendorsMutation.mutate()}
                  disabled={syncVendorsMutation.isPending}
                  data-testid="button-sync-vendors"
                >
                  <RefreshCw className={`h-3 w-3 mr-1 ${syncVendorsMutation.isPending ? "animate-spin" : ""}`} />
                  Sync
                </Button>
              </div>
              <Select value={jobtreadVendorId} onValueChange={handleVendorSelect}>
                <SelectTrigger data-testid="select-jobtread-vendor">
                  <SelectValue placeholder={isLoadingVendors ? "Loading..." : "Select vendor from JobTread"} />
                </SelectTrigger>
                <SelectContent>
                  {cachedVendors?.map((vendor) => (
                    <SelectItem key={vendor.jobtreadId} value={vendor.jobtreadId}>
                      {vendor.name}
                    </SelectItem>
                  ))}
                  {(!cachedVendors || cachedVendors.length === 0) && (
                    <div className="px-2 py-4 text-center text-sm text-muted-foreground">
                      No vendors cached. Click Sync to fetch from JobTread.
                    </div>
                  )}
                </SelectContent>
              </Select>
              <Input
                id="vendorName"
                data-testid="input-vendor-name"
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                placeholder="Or enter vendor name manually"
                className="mt-2"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label>JobTread Job</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => syncJobsMutation.mutate()}
                  disabled={syncJobsMutation.isPending}
                  data-testid="button-sync-jobs"
                >
                  <RefreshCw className={`h-3 w-3 mr-1 ${syncJobsMutation.isPending ? "animate-spin" : ""}`} />
                  Sync
                </Button>
              </div>
              <Select value={jobtreadJobId} onValueChange={handleJobSelect}>
                <SelectTrigger data-testid="select-jobtread-job">
                  <SelectValue placeholder={isLoadingJobs ? "Loading..." : "Select job from JobTread"} />
                </SelectTrigger>
                <SelectContent>
                  {cachedJobs?.map((job) => (
                    <SelectItem key={job.jobtreadId} value={job.jobtreadId}>
                      {job.address || job.name}{job.number ? ` (${job.number})` : ""}
                    </SelectItem>
                  ))}
                  {(!cachedJobs || cachedJobs.length === 0) && (
                    <div className="px-2 py-4 text-center text-sm text-muted-foreground">
                      No jobs cached. Click Sync to fetch from JobTread.
                    </div>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="invoiceNumber">Invoice Number</Label>
                <Input
                  id="invoiceNumber"
                  data-testid="input-invoice-number"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  placeholder="Enter invoice number"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="jobName">Job Name (Display)</Label>
                <Input
                  id="jobName"
                  data-testid="input-job-name"
                  value={jobName}
                  onChange={(e) => setJobName(e.target.value)}
                  placeholder="Job name for display"
                  disabled
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="invoiceDate">Invoice Date</Label>
                <Input
                  id="invoiceDate"
                  data-testid="input-invoice-date"
                  type="date"
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="dueDate">Due Date</Label>
                <Input
                  id="dueDate"
                  data-testid="input-due-date"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>

            <Separator />

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-base font-medium">Line Items</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addLineItem}
                  data-testid="button-add-line-item"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Add Item
                </Button>
              </div>

              {lineItems.map((item, index) => (
                <div key={index} className="space-y-2 p-3 border rounded-md">
                  <div className="flex gap-3 items-start">
                    <div className="flex-1">
                      <Input
                        placeholder="Description"
                        data-testid={`input-line-item-description-${index}`}
                        value={item.description}
                        onChange={(e) => updateLineItem(index, "description", e.target.value)}
                      />
                    </div>
                    <div className="w-28">
                      <Input
                        type="number"
                        placeholder="Amount"
                        data-testid={`input-line-item-amount-${index}`}
                        value={item.amount || ""}
                        onChange={(e) => updateLineItem(index, "amount", e.target.value)}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeLineItem(index)}
                      data-testid={`button-remove-line-item-${index}`}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                  <div className="flex gap-3">
                    <div className="flex-1">
                      <Select
                        value={item.accountCode || ""}
                        onValueChange={(value) => updateLineItem(index, "accountCode", value)}
                      >
                        <SelectTrigger data-testid={`select-line-item-account-${index}`}>
                          <SelectValue placeholder={isLoadingXeroAccounts ? "Loading Xero accounts..." : "Select Xero Account"} />
                        </SelectTrigger>
                        <SelectContent>
                          {xeroAccounts?.map((acc) => (
                            <SelectItem key={acc.accountId} value={acc.code}>
                              {acc.code} - {acc.name}
                            </SelectItem>
                          ))}
                          {(!xeroAccounts || xeroAccounts.length === 0) && (
                            <div className="px-2 py-4 text-center text-sm text-muted-foreground">
                              Connect to Xero to load accounts
                            </div>
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="w-36">
                      <Select
                        value={item.category || ""}
                        onValueChange={(value) => updateLineItem(index, "category", value)}
                      >
                        <SelectTrigger data-testid={`select-line-item-category-${index}`}>
                          <SelectValue placeholder="Category" />
                        </SelectTrigger>
                        <SelectContent>
                          {expenseCategories?.map((cat) => (
                            <SelectItem key={cat.id} value={cat.name}>
                              {cat.name}
                            </SelectItem>
                          ))}
                          {(!expenseCategories || expenseCategories.length === 0) && (
                            <SelectItem value="Materials">Materials</SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              ))}

              {lineItems.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No line items. Click "Add Item" to add one.
                </p>
              )}
            </div>

            <Separator />

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="subtotal">Subtotal</Label>
                <Input
                  id="subtotal"
                  data-testid="input-subtotal"
                  type="number"
                  step="0.01"
                  value={subtotal}
                  onChange={(e) => setSubtotal(e.target.value)}
                  placeholder="0.00"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="gst">GST</Label>
                <Input
                  id="gst"
                  data-testid="input-gst"
                  type="number"
                  step="0.01"
                  value={gst}
                  onChange={(e) => setGst(e.target.value)}
                  placeholder="0.00"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="total">Total</Label>
                <Input
                  id="total"
                  data-testid="input-total"
                  type="number"
                  step="0.01"
                  value={total}
                  onChange={(e) => setTotal(e.target.value)}
                  placeholder="0.00"
                />
              </div>
            </div>
          </div>
        </ScrollArea>

        <DialogFooter className="gap-3 pt-4 border-t">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            data-testid="button-cancel-edit"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={editMutation.isPending}
            data-testid="button-save-invoice"
          >
            <Save className="h-4 w-4 mr-2" />
            {editMutation.isPending ? "Saving..." : "Save Changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
