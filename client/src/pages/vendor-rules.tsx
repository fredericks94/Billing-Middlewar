import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { VendorRule } from "@shared/schema";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { Plus, Pencil, Trash2, FileText, Loader2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const vendorRuleFormSchema = z.object({
  vendorNamePattern: z.string().min(1, "Vendor pattern is required"),
  defaultJobId: z.string().optional(),
  defaultJobName: z.string().optional(),
  defaultAccountCode: z.string().optional(),
  defaultCategory: z.string().optional(),
  isActive: z.boolean().default(true),
});

type VendorRuleFormValues = z.infer<typeof vendorRuleFormSchema>;

export default function VendorRulesPage() {
  const { toast } = useToast();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<VendorRule | null>(null);

  const { data: rules = [], isLoading } = useQuery<VendorRule[]>({
    queryKey: ["/api/vendor-rules"],
  });

  const createMutation = useMutation({
    mutationFn: (data: VendorRuleFormValues) =>
      apiRequest("/api/vendor-rules", {
        method: "POST",
        body: JSON.stringify(data),
        headers: { "Content-Type": "application/json" },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendor-rules"] });
      setIsAddDialogOpen(false);
      toast({ title: "Vendor rule created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create vendor rule", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<VendorRuleFormValues> }) =>
      apiRequest(`/api/vendor-rules/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
        headers: { "Content-Type": "application/json" },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendor-rules"] });
      setEditingRule(null);
      toast({ title: "Vendor rule updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update vendor rule", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      apiRequest(`/api/vendor-rules/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendor-rules"] });
      toast({ title: "Vendor rule deleted" });
    },
    onError: () => {
      toast({ title: "Failed to delete vendor rule", variant: "destructive" });
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: number; isActive: boolean }) =>
      apiRequest(`/api/vendor-rules/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive }),
        headers: { "Content-Type": "application/json" },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendor-rules"] });
    },
    onError: () => {
      toast({ title: "Failed to update rule status", variant: "destructive" });
    },
  });

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold">Vendor Rules</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Auto-assign jobs and cost codes for recurring vendors
          </p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-vendor-rule">
              <Plus className="h-4 w-4 mr-2" />
              Add Rule
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Vendor Rule</DialogTitle>
              <DialogDescription>
                Create a rule to auto-assign job and cost code when a vendor name matches
              </DialogDescription>
            </DialogHeader>
            <VendorRuleForm
              onSubmit={(data) => createMutation.mutate(data)}
              isPending={createMutation.isPending}
            />
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-lg">Vendor Matching Rules</CardTitle>
          </div>
          <CardDescription>
            When an invoice is processed, these rules will automatically match vendors and pre-fill job/cost code fields
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : rules.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No vendor rules configured yet</p>
              <p className="text-sm mt-1">Add a rule to get started</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vendor Pattern</TableHead>
                  <TableHead>Default Job</TableHead>
                  <TableHead>Account Code</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Active</TableHead>
                  <TableHead className="w-[100px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rules.map((rule) => (
                  <TableRow key={rule.id} data-testid={`row-vendor-rule-${rule.id}`}>
                    <TableCell className="font-medium">
                      {rule.vendorNamePattern}
                    </TableCell>
                    <TableCell>
                      {rule.defaultJobName ? (
                        <span className="text-sm">{rule.defaultJobName}</span>
                      ) : (
                        <span className="text-muted-foreground text-sm">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {rule.defaultAccountCode ? (
                        <Badge variant="secondary" className="font-mono">
                          {rule.defaultAccountCode}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground text-sm">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {rule.defaultCategory ? (
                        <span className="text-sm">{rule.defaultCategory}</span>
                      ) : (
                        <span className="text-muted-foreground text-sm">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={rule.isActive ?? true}
                        onCheckedChange={(checked) =>
                          toggleActiveMutation.mutate({ id: rule.id, isActive: checked })
                        }
                        data-testid={`switch-active-${rule.id}`}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Dialog
                          open={editingRule?.id === rule.id}
                          onOpenChange={(open) => setEditingRule(open ? rule : null)}
                        >
                          <DialogTrigger asChild>
                            <Button
                              size="icon"
                              variant="ghost"
                              data-testid={`button-edit-${rule.id}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Edit Vendor Rule</DialogTitle>
                              <DialogDescription>
                                Update the matching rule for this vendor
                              </DialogDescription>
                            </DialogHeader>
                            <VendorRuleForm
                              defaultValues={{
                                vendorNamePattern: rule.vendorNamePattern,
                                defaultJobId: rule.defaultJobId ?? "",
                                defaultJobName: rule.defaultJobName ?? "",
                                defaultAccountCode: rule.defaultAccountCode ?? "",
                                defaultCategory: rule.defaultCategory ?? "",
                                isActive: rule.isActive ?? true,
                              }}
                              onSubmit={(data) =>
                                updateMutation.mutate({ id: rule.id, data })
                              }
                              isPending={updateMutation.isPending}
                            />
                          </DialogContent>
                        </Dialog>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              size="icon"
                              variant="ghost"
                              data-testid={`button-delete-${rule.id}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete Vendor Rule</AlertDialogTitle>
                              <AlertDialogDescription>
                                Are you sure you want to delete the rule for "{rule.vendorNamePattern}"? This action cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => deleteMutation.mutate(rule.id)}
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              >
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function VendorRuleForm({
  defaultValues,
  onSubmit,
  isPending,
}: {
  defaultValues?: VendorRuleFormValues;
  onSubmit: (data: VendorRuleFormValues) => void;
  isPending: boolean;
}) {
  const form = useForm<VendorRuleFormValues>({
    resolver: zodResolver(vendorRuleFormSchema),
    defaultValues: defaultValues ?? {
      vendorNamePattern: "",
      defaultJobId: "",
      defaultJobName: "",
      defaultAccountCode: "",
      defaultCategory: "",
      isActive: true,
    },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="vendorNamePattern"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Vendor Pattern</FormLabel>
              <FormControl>
                <Input
                  placeholder="e.g., Bunnings, Total Tools"
                  {...field}
                  data-testid="input-vendor-pattern"
                />
              </FormControl>
              <FormDescription>
                Text to match in vendor names (case-insensitive)
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="defaultJobName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Default Job Name</FormLabel>
              <FormControl>
                <Input
                  placeholder="e.g., Smith Renovation"
                  {...field}
                  data-testid="input-default-job-name"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="defaultJobId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Default Job ID (Optional)</FormLabel>
              <FormControl>
                <Input
                  placeholder="JobTread Job ID"
                  {...field}
                  data-testid="input-default-job-id"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="defaultAccountCode"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Default Account Code</FormLabel>
              <FormControl>
                <Input
                  placeholder="e.g., 300"
                  {...field}
                  data-testid="input-default-account-code"
                />
              </FormControl>
              <FormDescription>
                Xero account code for categorization
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="defaultCategory"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Default Category</FormLabel>
              <FormControl>
                <Input
                  placeholder="e.g., Materials, Subcontractor"
                  {...field}
                  data-testid="input-default-category"
                />
              </FormControl>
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
                  Enable this rule for matching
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
          <Button type="submit" disabled={isPending} data-testid="button-submit-rule">
            {isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            {defaultValues ? "Update Rule" : "Create Rule"}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}
