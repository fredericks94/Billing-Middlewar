import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { 
  Plus, 
  Edit2, 
  Trash2,
  DollarSign,
  ShieldCheck,
  AlertCircle
} from "lucide-react";
import type { ApprovalRule, Role } from "@shared/schema";

type ApprovalRuleWithRole = ApprovalRule & { requiredRole?: Role | null };

const approvalRuleFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  minAmount: z.coerce.number().min(0, "Minimum amount must be 0 or greater"),
  maxAmount: z.coerce.number().min(0).nullable().optional(),
  requiredRoleId: z.coerce.number().nullable().optional(),
  isActive: z.boolean().default(true),
});

type ApprovalRuleFormValues = z.infer<typeof approvalRuleFormSchema>;

export default function ApprovalSettingsPage() {
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<ApprovalRuleWithRole | null>(null);
  
  const { data: rules, isLoading: rulesLoading } = useQuery<ApprovalRuleWithRole[]>({
    queryKey: ["/api/approval-rules"],
  });
  
  const { data: roles } = useQuery<Role[]>({
    queryKey: ["/api/roles"],
  });
  
  const form = useForm<ApprovalRuleFormValues>({
    resolver: zodResolver(approvalRuleFormSchema),
    defaultValues: {
      name: "",
      minAmount: 0,
      maxAmount: null,
      requiredRoleId: null,
      isActive: true,
    },
  });
  
  const createMutation = useMutation({
    mutationFn: (data: ApprovalRuleFormValues) => 
      apiRequest("/api/approval-rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/approval-rules"] });
      setIsDialogOpen(false);
      form.reset();
      toast({ title: "Approval rule created" });
    },
    onError: () => {
      toast({ title: "Failed to create rule", variant: "destructive" });
    },
  });
  
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<ApprovalRuleFormValues> }) =>
      apiRequest(`/api/approval-rules/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/approval-rules"] });
      setIsDialogOpen(false);
      setEditingRule(null);
      form.reset();
      toast({ title: "Approval rule updated" });
    },
    onError: () => {
      toast({ title: "Failed to update rule", variant: "destructive" });
    },
  });
  
  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      apiRequest(`/api/approval-rules/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/approval-rules"] });
      toast({ title: "Approval rule deleted" });
    },
    onError: () => {
      toast({ title: "Failed to delete rule", variant: "destructive" });
    },
  });
  
  const handleOpenCreate = () => {
    form.reset({
      name: "",
      minAmount: 0,
      maxAmount: null,
      requiredRoleId: null,
      isActive: true,
    });
    setEditingRule(null);
    setIsDialogOpen(true);
  };
  
  const handleOpenEdit = (rule: ApprovalRuleWithRole) => {
    form.reset({
      name: rule.name,
      minAmount: rule.minAmount,
      maxAmount: rule.maxAmount,
      requiredRoleId: rule.requiredRoleId,
      isActive: rule.isActive,
    });
    setEditingRule(rule);
    setIsDialogOpen(true);
  };
  
  const handleSubmit = (values: ApprovalRuleFormValues) => {
    if (editingRule) {
      updateMutation.mutate({ id: editingRule.id, data: values });
    } else {
      createMutation.mutate(values);
    }
  };
  
  const handleDelete = (id: number) => {
    if (confirm("Are you sure you want to delete this approval rule?")) {
      deleteMutation.mutate(id);
    }
  };
  
  const handleToggleActive = (rule: ApprovalRuleWithRole) => {
    updateMutation.mutate({
      id: rule.id,
      data: { isActive: !rule.isActive },
    });
  };
  
  const formatAmount = (amount: number | null) => {
    if (amount === null) return "Unlimited";
    return new Intl.NumberFormat("en-AU", {
      style: "currency",
      currency: "AUD",
    }).format(amount);
  };

  return (
    <div className="container max-w-5xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">
            Approval Settings
          </h1>
          <p className="text-muted-foreground">
            Configure approval thresholds and required roles for invoices
          </p>
        </div>
        <Button onClick={handleOpenCreate} data-testid="button-add-rule">
          <Plus className="h-4 w-4 mr-2" />
          Add Rule
        </Button>
      </div>
      
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5" />
            Approval Tiers
          </CardTitle>
          <CardDescription>
            Define amount thresholds that require different levels of approval
          </CardDescription>
        </CardHeader>
        <CardContent>
          {rulesLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : rules && rules.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tier Name</TableHead>
                  <TableHead>Amount Range</TableHead>
                  <TableHead>Required Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rules.map((rule) => (
                  <TableRow key={rule.id} data-testid={`row-rule-${rule.id}`}>
                    <TableCell className="font-medium">{rule.name}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <DollarSign className="h-4 w-4 text-muted-foreground" />
                        <span>
                          {formatAmount(rule.minAmount)} - {formatAmount(rule.maxAmount)}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {rule.requiredRole ? (
                        <Badge variant="secondary">
                          {rule.requiredRole.name}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">Any</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={rule.isActive}
                          onCheckedChange={() => handleToggleActive(rule)}
                          data-testid={`switch-active-${rule.id}`}
                        />
                        <span className="text-sm">
                          {rule.isActive ? "Active" : "Inactive"}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleOpenEdit(rule)}
                          data-testid={`button-edit-${rule.id}`}
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(rule.id)}
                          data-testid={`button-delete-${rule.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <AlertCircle className="h-10 w-10 text-muted-foreground mb-4" />
              <h3 className="font-medium">No Approval Rules</h3>
              <p className="text-muted-foreground text-sm mt-1">
                All invoices can be approved by any user. Add rules to require manager approval for large amounts.
              </p>
              <Button onClick={handleOpenCreate} variant="outline" className="mt-4">
                <Plus className="h-4 w-4 mr-2" />
                Add First Rule
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
          <CardTitle>How Approval Works</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>
            When a user approves an invoice, the system checks if the invoice amount falls within any approval tier:
          </p>
          <ul className="list-disc pl-6 space-y-1">
            <li>If the user has unlimited approval authority (admin/manager role), the invoice is approved immediately.</li>
            <li>If the user has a configured approval limit and the invoice is within that limit, it is approved.</li>
            <li>If the invoice exceeds the user&apos;s limit, it is marked as <Badge variant="outline">Escalated</Badge> for higher-level review.</li>
          </ul>
          <p className="pt-2">
            User approval limits can be set in the <a href="/user-management" className="underline">User Management</a> page.
          </p>
        </CardContent>
      </Card>
      
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingRule ? "Edit Approval Rule" : "Create Approval Rule"}
            </DialogTitle>
            <DialogDescription>
              Define an approval tier with amount thresholds
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tier Name</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="e.g., Standard, High Value, Executive" 
                        {...field} 
                        data-testid="input-rule-name"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="minAmount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Min Amount ($)</FormLabel>
                      <FormControl>
                        <Input 
                          type="number" 
                          step="0.01"
                          {...field}
                          data-testid="input-min-amount"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="maxAmount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Max Amount ($)</FormLabel>
                      <FormControl>
                        <Input 
                          type="number" 
                          step="0.01"
                          placeholder="Leave empty for unlimited"
                          value={field.value ?? ""}
                          onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : null)}
                          data-testid="input-max-amount"
                        />
                      </FormControl>
                      <FormDescription>Leave empty for no upper limit</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              
              <FormField
                control={form.control}
                name="requiredRoleId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Required Role</FormLabel>
                    <Select
                      value={field.value?.toString() ?? "any"}
                      onValueChange={(v) => field.onChange(v === "any" ? null : parseInt(v))}
                    >
                      <FormControl>
                        <SelectTrigger data-testid="select-required-role">
                          <SelectValue placeholder="Select role" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="any">Any Role</SelectItem>
                        {roles?.map((role) => (
                          <SelectItem key={role.id} value={role.id.toString()}>
                            {role.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      The minimum role required to approve invoices in this tier
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="isActive"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between rounded-lg border p-3">
                    <div className="space-y-0.5">
                      <FormLabel>Active</FormLabel>
                      <FormDescription>
                        Enable this approval rule
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        data-testid="switch-is-active"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              
              <DialogFooter>
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => setIsDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={createMutation.isPending || updateMutation.isPending}
                  data-testid="button-submit-rule"
                >
                  {editingRule ? "Save Changes" : "Create Rule"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
