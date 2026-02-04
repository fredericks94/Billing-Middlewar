import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Building2, Plus, Search, Pencil, Trash2, Upload } from "lucide-react";
import { ImportWizard } from "@/components/import-wizard";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Builder } from "@shared/schema";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const builderFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional().default(""),
  address: z.string().optional().default(""),
  abn: z.string().optional().default(""),
  notes: z.string().optional().default(""),
});

type BuilderFormValues = z.infer<typeof builderFormSchema>;

export default function BuildersPage() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingBuilder, setEditingBuilder] = useState<Builder | null>(null);
  const [deletingBuilder, setDeletingBuilder] = useState<Builder | null>(null);
  const [showImportWizard, setShowImportWizard] = useState(false);

  const form = useForm<BuilderFormValues>({
    resolver: zodResolver(builderFormSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      address: "",
      abn: "",
      notes: "",
    },
  });

  const { data: builders = [], isLoading } = useQuery<Builder[]>({
    queryKey: ["/api/builders"],
  });

  const filteredBuilders = useMemo(() => {
    if (!searchQuery) return builders;
    const query = searchQuery.toLowerCase();
    return builders.filter(
      (b) =>
        b.name.toLowerCase().includes(query) ||
        b.email?.toLowerCase().includes(query) ||
        b.phone?.toLowerCase().includes(query) ||
        b.abn?.toLowerCase().includes(query)
    );
  }, [builders, searchQuery]);

  const createMutation = useMutation({
    mutationFn: async (data: BuilderFormValues) => {
      const response = await apiRequest("POST", "/api/builders", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/builders"] });
      setIsDialogOpen(false);
      form.reset();
      toast({ title: "Customer created", description: "New customer has been added." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to create builder.", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<BuilderFormValues> }) => {
      const response = await apiRequest("PATCH", `/api/builders/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/builders"] });
      setIsDialogOpen(false);
      setEditingBuilder(null);
      form.reset();
      toast({ title: "Customer updated", description: "Customer has been updated successfully." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to update builder.", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/builders/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/builders"] });
      setDeletingBuilder(null);
      toast({ title: "Customer deleted", description: "Customer has been removed." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to delete builder.", variant: "destructive" });
    },
  });

  const handleOpenCreate = () => {
    form.reset({
      name: "",
      email: "",
      phone: "",
      address: "",
      abn: "",
      notes: "",
    });
    setEditingBuilder(null);
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (builder: Builder) => {
    form.reset({
      name: builder.name,
      email: builder.email || "",
      phone: builder.phone || "",
      address: builder.address || "",
      abn: builder.abn || "",
      notes: builder.notes || "",
    });
    setEditingBuilder(builder);
    setIsDialogOpen(true);
  };

  const handleDelete = (builder: Builder) => {
    setDeletingBuilder(builder);
  };

  const handleConfirmDelete = () => {
    if (deletingBuilder) {
      deleteMutation.mutate(deletingBuilder.id);
    }
  };

  const handleSubmit = (data: BuilderFormValues) => {
    if (editingBuilder) {
      updateMutation.mutate({ id: editingBuilder.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  return (
    <div className="jt-page">
      <div className="jt-page-header">
        <div className="flex items-center gap-3">
          <Building2 className="h-6 w-6 text-primary" />
          <h1 className="jt-page-title" data-testid="text-page-title">Customers</h1>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            onClick={() => setShowImportWizard(true)}
            data-testid="button-import-customers"
          >
            <Upload className="h-4 w-4 mr-2" />
            Import with AI
          </Button>
          <Button onClick={handleOpenCreate} data-testid="button-add-customer">
            <Plus className="h-4 w-4 mr-2" />
            Add Customer
          </Button>
        </div>
      </div>

      <div className="jt-toolbar">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px] max-w-[320px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search customers..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
              data-testid="input-search"
            />
          </div>
        </div>
        <div className="text-sm text-muted-foreground" data-testid="text-builder-count">
          {filteredBuilders.length} {filteredBuilders.length === 1 ? "customer" : "customers"}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Customers</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : filteredBuilders.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground" data-testid="text-no-builders">
              {searchQuery ? "No customers match your search" : "No customers yet. Add your first customer to get started."}
            </div>
          ) : (
            <Table data-testid="table-builders">
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>ABN</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredBuilders.map((builder) => (
                  <TableRow key={builder.id} data-testid={`row-builder-${builder.id}`}>
                    <TableCell className="font-medium">{builder.name}</TableCell>
                    <TableCell>{builder.email || "-"}</TableCell>
                    <TableCell>{builder.phone || "-"}</TableCell>
                    <TableCell>{builder.abn || "-"}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => handleOpenEdit(builder)}
                          data-testid={`button-edit-${builder.id}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => handleDelete(builder)}
                          data-testid={`button-delete-${builder.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle data-testid="text-dialog-title">
              {editingBuilder ? "Edit Customer" : "Add Customer"}
            </DialogTitle>
            <DialogDescription>
              {editingBuilder
                ? "Update the details for this customer."
                : "Add a new customer to your system."}
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name *</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g., ABC Construction"
                        {...field}
                        data-testid="input-builder-name"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g., contact@abc.com"
                          type="email"
                          {...field}
                          data-testid="input-builder-email"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g., 0400 123 456"
                          {...field}
                          data-testid="input-builder-phone"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="abn"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>ABN</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g., 12 345 678 901"
                        {...field}
                        data-testid="input-builder-abn"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Address</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g., 123 Main St, Sydney NSW 2000"
                        {...field}
                        data-testid="input-builder-address"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Any additional notes..."
                        {...field}
                        data-testid="input-builder-notes"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex justify-end gap-2 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                  data-testid="button-cancel"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  data-testid="button-save"
                >
                  {createMutation.isPending || updateMutation.isPending
                    ? "Saving..."
                    : editingBuilder
                    ? "Update"
                    : "Create"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingBuilder} onOpenChange={() => setDeletingBuilder(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle data-testid="text-delete-title">Delete Customer</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingBuilder?.name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              className="bg-destructive text-destructive-foreground"
              data-testid="button-confirm-delete"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {showImportWizard && (
        <ImportWizard
          entityType="customers"
          onClose={() => setShowImportWizard(false)}
          onSuccess={() => {
            setShowImportWizard(false);
            queryClient.invalidateQueries({ queryKey: ["/api/builders"] });
            toast({ title: "Import complete", description: "Customers have been imported successfully." });
          }}
        />
      )}
    </div>
  );
}
