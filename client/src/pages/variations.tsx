import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { 
  Plus, 
  FileText, 
  DollarSign, 
  Trash2, 
  Edit, 
  Eye,
  Send,
  Check,
  X,
  Building2,
  Calendar,
  Image
} from "lucide-react";
import type { JobVariation, JobVariationLineItem, JobtreadJob } from "@shared/schema";

type VariationWithLineItems = JobVariation & { lineItems: JobVariationLineItem[] };

const STATUS_CONFIG: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  draft: { label: "Draft", variant: "secondary" },
  submitted: { label: "Submitted", variant: "default" },
  approved: { label: "Approved", variant: "outline" },
  rejected: { label: "Rejected", variant: "destructive" },
};

function formatCurrency(amount: number | null | undefined): string {
  return new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" }).format(amount || 0);
}

export default function VariationsPage() {
  const { toast } = useToast();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [selectedVariation, setSelectedVariation] = useState<VariationWithLineItems | null>(null);
  const [showViewDialog, setShowViewDialog] = useState(false);
  
  const [newVariation, setNewVariation] = useState({
    jobId: "",
    title: "",
    description: "",
    reason: "",
  });
  
  const [lineItems, setLineItems] = useState<Array<{
    description: string;
    quantity: number;
    unit: string;
    unitCost: number;
  }>>([]);

  const { data: variations = [], isLoading } = useQuery<VariationWithLineItems[]>({
    queryKey: ["/api/variations"],
  });

  const { data: jobs = [] } = useQuery<JobtreadJob[]>({
    queryKey: ["/api/jobtread/cached-jobs"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: { variation: typeof newVariation; lineItems: typeof lineItems }) => {
      const res = await apiRequest("POST", "/api/variations", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/variations"] });
      setShowCreateDialog(false);
      resetForm();
      toast({ title: "Variation Created", description: "The variation has been created successfully." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to create variation.", variant: "destructive" });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      const res = await apiRequest("PATCH", `/api/variations/${id}/status`, { status });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/variations"] });
      toast({ title: "Status Updated", description: "Variation status has been updated." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to update status.", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("DELETE", `/api/variations/${id}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/variations"] });
      setShowViewDialog(false);
      toast({ title: "Variation Deleted", description: "The variation has been deleted." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to delete variation.", variant: "destructive" });
    },
  });

  const resetForm = () => {
    setNewVariation({ jobId: "", title: "", description: "", reason: "" });
    setLineItems([]);
  };

  const addLineItem = () => {
    setLineItems([...lineItems, { description: "", quantity: 1, unit: "ea", unitCost: 0 }]);
  };

  const updateLineItem = (index: number, field: string, value: string | number) => {
    const updated = [...lineItems];
    updated[index] = { ...updated[index], [field]: value };
    setLineItems(updated);
  };

  const removeLineItem = (index: number) => {
    setLineItems(lineItems.filter((_, i) => i !== index));
  };

  const calculateSubtotal = () => {
    return lineItems.reduce((sum, item) => sum + (item.quantity * item.unitCost), 0);
  };

  const handleCreate = () => {
    if (!newVariation.title.trim()) {
      toast({ title: "Error", description: "Title is required.", variant: "destructive" });
      return;
    }
    if (!newVariation.jobId) {
      toast({ title: "Error", description: "Please select a job.", variant: "destructive" });
      return;
    }
    createMutation.mutate({ variation: newVariation, lineItems });
  };

  const handleViewVariation = (variation: VariationWithLineItems) => {
    setSelectedVariation(variation);
    setShowViewDialog(true);
  };

  if (isLoading) {
    return (
      <div className="p-4 space-y-4">
        <div className="flex justify-between items-center">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-9 w-32" />
        </div>
        <div className="grid gap-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">Variations</h2>
          <p className="text-sm text-muted-foreground">Extra charges to builders for additional work</p>
        </div>
        <Button onClick={() => setShowCreateDialog(true)} data-testid="button-create-variation">
          <Plus className="h-4 w-4 mr-2" />
          New Variation
        </Button>
      </div>

      {variations.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FileText className="h-12 w-12 text-muted-foreground/50 mb-4" />
            <p className="text-muted-foreground">No variations yet</p>
            <p className="text-sm text-muted-foreground/70">Create your first variation to charge for extra work</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {variations.map((variation) => (
            <Card 
              key={variation.id} 
              className="hover-elevate cursor-pointer"
              onClick={() => handleViewVariation(variation)}
              data-testid={`card-variation-${variation.id}`}
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium truncate">{variation.title}</span>
                      {variation.variationNumber && (
                        <Badge variant="outline" className="text-xs">{variation.variationNumber}</Badge>
                      )}
                      <Badge variant={STATUS_CONFIG[variation.status]?.variant || "secondary"}>
                        {STATUS_CONFIG[variation.status]?.label || variation.status}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Building2 className="h-3.5 w-3.5" />
                        {variation.jobName || "No job"}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {new Date(variation.createdAt).toLocaleDateString()}
                      </span>
                      <span className="flex items-center gap-1">
                        <FileText className="h-3.5 w-3.5" />
                        {variation.lineItems?.length || 0} items
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-lg">{formatCurrency(variation.totalAmount)}</div>
                    <div className="text-xs text-muted-foreground">Total (inc. GST)</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>Create Variation</DialogTitle>
            <DialogDescription>Add a new variation for extra work charges</DialogDescription>
          </DialogHeader>
          
          <ScrollArea className="flex-1 -mx-6 px-6">
            <div className="space-y-4 py-2">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Job</Label>
                  <Select value={newVariation.jobId} onValueChange={(v) => setNewVariation({ ...newVariation, jobId: v })}>
                    <SelectTrigger data-testid="select-variation-job">
                      <SelectValue placeholder="Select a job" />
                    </SelectTrigger>
                    <SelectContent>
                      {jobs.map((job) => (
                        <SelectItem key={job.jobtreadId} value={job.jobtreadId}>
                          {job.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Title</Label>
                  <Input
                    placeholder="e.g., Additional plastering work"
                    value={newVariation.title}
                    onChange={(e) => setNewVariation({ ...newVariation, title: e.target.value })}
                    data-testid="input-variation-title"
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea
                  placeholder="Describe the additional work..."
                  value={newVariation.description}
                  onChange={(e) => setNewVariation({ ...newVariation, description: e.target.value })}
                  data-testid="input-variation-description"
                />
              </div>
              
              <div className="space-y-2">
                <Label>Reason</Label>
                <Input
                  placeholder="Why is this variation needed?"
                  value={newVariation.reason}
                  onChange={(e) => setNewVariation({ ...newVariation, reason: e.target.value })}
                  data-testid="input-variation-reason"
                />
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Line Items</Label>
                  <Button type="button" variant="outline" size="sm" onClick={addLineItem} data-testid="button-add-line-item">
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    Add Item
                  </Button>
                </div>
                
                {lineItems.length > 0 && (
                  <div className="border rounded-md overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Description</TableHead>
                          <TableHead className="w-20">Qty</TableHead>
                          <TableHead className="w-20">Unit</TableHead>
                          <TableHead className="w-28">Unit Cost</TableHead>
                          <TableHead className="w-28 text-right">Total</TableHead>
                          <TableHead className="w-10"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {lineItems.map((item, index) => (
                          <TableRow key={index}>
                            <TableCell>
                              <Input
                                placeholder="Description"
                                value={item.description}
                                onChange={(e) => updateLineItem(index, "description", e.target.value)}
                                className="h-8"
                                data-testid={`input-line-item-description-${index}`}
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                type="number"
                                value={item.quantity}
                                onChange={(e) => updateLineItem(index, "quantity", parseFloat(e.target.value) || 0)}
                                className="h-8"
                                data-testid={`input-line-item-qty-${index}`}
                              />
                            </TableCell>
                            <TableCell>
                              <Select value={item.unit} onValueChange={(v) => updateLineItem(index, "unit", v)}>
                                <SelectTrigger className="h-8">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="ea">ea</SelectItem>
                                  <SelectItem value="m2">m2</SelectItem>
                                  <SelectItem value="m">m</SelectItem>
                                  <SelectItem value="hrs">hrs</SelectItem>
                                  <SelectItem value="lm">lm</SelectItem>
                                </SelectContent>
                              </Select>
                            </TableCell>
                            <TableCell>
                              <Input
                                type="number"
                                value={item.unitCost}
                                onChange={(e) => updateLineItem(index, "unitCost", parseFloat(e.target.value) || 0)}
                                className="h-8"
                                data-testid={`input-line-item-cost-${index}`}
                              />
                            </TableCell>
                            <TableCell className="text-right font-medium">
                              {formatCurrency(item.quantity * item.unitCost)}
                            </TableCell>
                            <TableCell>
                              <Button 
                                type="button" 
                                variant="ghost" 
                                size="icon" 
                                onClick={() => removeLineItem(index)}
                                className="h-8 w-8"
                              >
                                <Trash2 className="h-3.5 w-3.5 text-destructive" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    <div className="p-3 border-t bg-muted/30">
                      <div className="flex justify-end gap-6 text-sm">
                        <span>Subtotal: <strong>{formatCurrency(calculateSubtotal())}</strong></span>
                        <span>GST (10%): <strong>{formatCurrency(calculateSubtotal() * 0.1)}</strong></span>
                        <span>Total: <strong className="text-lg">{formatCurrency(calculateSubtotal() * 1.1)}</strong></span>
                      </div>
                    </div>
                  </div>
                )}
                
                {lineItems.length === 0 && (
                  <div className="border border-dashed rounded-md p-6 text-center text-muted-foreground">
                    <DollarSign className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No line items yet. Click "Add Item" to add costs.</p>
                  </div>
                )}
              </div>
            </div>
          </ScrollArea>
          
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => { setShowCreateDialog(false); resetForm(); }}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={createMutation.isPending} data-testid="button-submit-variation">
              {createMutation.isPending ? "Creating..." : "Create Variation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showViewDialog} onOpenChange={setShowViewDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {selectedVariation?.title}
              {selectedVariation && (
                <Badge variant={STATUS_CONFIG[selectedVariation.status]?.variant || "secondary"}>
                  {STATUS_CONFIG[selectedVariation.status]?.label || selectedVariation.status}
                </Badge>
              )}
            </DialogTitle>
            <DialogDescription>
              {selectedVariation?.variationNumber && `${selectedVariation.variationNumber} - `}
              {selectedVariation?.jobName}
            </DialogDescription>
          </DialogHeader>
          
          {selectedVariation && (
            <ScrollArea className="flex-1 -mx-6 px-6">
              <div className="space-y-4 py-2">
                {selectedVariation.description && (
                  <div>
                    <Label className="text-muted-foreground">Description</Label>
                    <p className="mt-1">{selectedVariation.description}</p>
                  </div>
                )}
                
                {selectedVariation.reason && (
                  <div>
                    <Label className="text-muted-foreground">Reason</Label>
                    <p className="mt-1">{selectedVariation.reason}</p>
                  </div>
                )}
                
                <div>
                  <Label className="text-muted-foreground">Line Items</Label>
                  {selectedVariation.lineItems?.length > 0 ? (
                    <div className="mt-2 border rounded-md overflow-hidden">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Description</TableHead>
                            <TableHead className="text-right">Qty</TableHead>
                            <TableHead>Unit</TableHead>
                            <TableHead className="text-right">Unit Cost</TableHead>
                            <TableHead className="text-right">Total</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {selectedVariation.lineItems.map((item) => (
                            <TableRow key={item.id}>
                              <TableCell>{item.description}</TableCell>
                              <TableCell className="text-right">{item.quantity}</TableCell>
                              <TableCell>{item.unit}</TableCell>
                              <TableCell className="text-right">{formatCurrency(item.unitCost)}</TableCell>
                              <TableCell className="text-right font-medium">{formatCurrency(item.totalCost)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                      <div className="p-3 border-t bg-muted/30">
                        <div className="flex justify-end gap-6 text-sm">
                          <span>Subtotal: <strong>{formatCurrency(selectedVariation.subtotal)}</strong></span>
                          <span>GST: <strong>{formatCurrency(selectedVariation.taxAmount)}</strong></span>
                          <span>Total: <strong className="text-lg">{formatCurrency(selectedVariation.totalAmount)}</strong></span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-1 text-muted-foreground">No line items</p>
                  )}
                </div>
              </div>
            </ScrollArea>
          )}
          
          <DialogFooter className="mt-4 gap-2">
            {selectedVariation?.status === "draft" && (
              <>
                <Button 
                  variant="destructive" 
                  onClick={() => selectedVariation && deleteMutation.mutate(selectedVariation.id)}
                  disabled={deleteMutation.isPending}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </Button>
                <Button 
                  onClick={() => selectedVariation && updateStatusMutation.mutate({ id: selectedVariation.id, status: "submitted" })}
                  disabled={updateStatusMutation.isPending}
                >
                  <Send className="h-4 w-4 mr-2" />
                  Submit
                </Button>
              </>
            )}
            {selectedVariation?.status === "submitted" && (
              <>
                <Button 
                  variant="destructive"
                  onClick={() => selectedVariation && updateStatusMutation.mutate({ id: selectedVariation.id, status: "rejected" })}
                  disabled={updateStatusMutation.isPending}
                >
                  <X className="h-4 w-4 mr-2" />
                  Reject
                </Button>
                <Button 
                  onClick={() => selectedVariation && updateStatusMutation.mutate({ id: selectedVariation.id, status: "approved" })}
                  disabled={updateStatusMutation.isPending}
                >
                  <Check className="h-4 w-4 mr-2" />
                  Approve
                </Button>
              </>
            )}
            <Button variant="outline" onClick={() => setShowViewDialog(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
