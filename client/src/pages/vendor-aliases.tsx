import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { VendorAlias } from "@shared/schema";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Plus, Trash2, Tags, Loader2, Search, ArrowRight } from "lucide-react";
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

const vendorAliasFormSchema = z.object({
  aliasName: z.string().min(1, "Alias name is required"),
  canonicalName: z.string().min(1, "Canonical name is required"),
  jobtreadVendorId: z.string().optional(),
});

type VendorAliasFormValues = z.infer<typeof vendorAliasFormSchema>;

export default function VendorAliasesPage() {
  const { toast } = useToast();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const { data: aliases = [], isLoading } = useQuery<VendorAlias[]>({
    queryKey: ["/api/vendor-aliases"],
  });

  const filteredAliases = aliases.filter((alias) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      alias.aliasName.toLowerCase().includes(query) ||
      alias.canonicalName.toLowerCase().includes(query)
    );
  });

  const createMutation = useMutation({
    mutationFn: (data: VendorAliasFormValues) =>
      apiRequest("POST", "/api/vendor-aliases", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendor-aliases"] });
      setIsAddDialogOpen(false);
      toast({ title: "Vendor alias created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create vendor alias", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      apiRequest("DELETE", `/api/vendor-aliases/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendor-aliases"] });
      toast({ title: "Vendor alias deleted" });
    },
    onError: () => {
      toast({ title: "Failed to delete vendor alias", variant: "destructive" });
    },
  });

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold">Vendor Aliases</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Map alternate vendor names to canonical names for improved matching
          </p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-vendor-alias">
              <Plus className="h-4 w-4 mr-2" />
              Add Alias
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Vendor Alias</DialogTitle>
              <DialogDescription>
                Create an alias to map an alternate vendor name to its canonical form
              </DialogDescription>
            </DialogHeader>
            <VendorAliasForm
              onSubmit={(data) => createMutation.mutate(data)}
              isPending={createMutation.isPending}
            />
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Tags className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-lg">Vendor Name Mappings</CardTitle>
          </div>
          <CardDescription>
            When an invoice is processed, vendor names matching an alias will be normalized to the canonical name
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search aliases or canonical names..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
              data-testid="input-search-aliases"
            />
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : filteredAliases.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Tags className="h-12 w-12 mx-auto mb-4 opacity-50" />
              {searchQuery ? (
                <>
                  <p>No aliases matching "{searchQuery}"</p>
                  <p className="text-sm mt-1">Try a different search term</p>
                </>
              ) : (
                <>
                  <p>No vendor aliases configured yet</p>
                  <p className="text-sm mt-1">Add an alias to improve vendor matching</p>
                </>
              )}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Alias Name</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                  <TableHead>Canonical Name</TableHead>
                  <TableHead>JobTread Vendor ID</TableHead>
                  <TableHead className="w-[80px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAliases.map((alias) => (
                  <TableRow key={alias.id} data-testid={`row-vendor-alias-${alias.id}`}>
                    <TableCell className="font-medium">
                      {alias.aliasName}
                    </TableCell>
                    <TableCell>
                      <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    </TableCell>
                    <TableCell>
                      {alias.canonicalName}
                    </TableCell>
                    <TableCell>
                      {alias.jobtreadVendorId ? (
                        <span className="text-sm font-mono">{alias.jobtreadVendorId}</span>
                      ) : (
                        <span className="text-muted-foreground text-sm">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            size="icon"
                            variant="ghost"
                            data-testid={`button-delete-alias-${alias.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete Vendor Alias</AlertDialogTitle>
                            <AlertDialogDescription>
                              Are you sure you want to delete the alias "{alias.aliasName}"? This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => deleteMutation.mutate(alias.id)}
                              className="bg-destructive text-destructive-foreground"
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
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

function VendorAliasForm({
  onSubmit,
  isPending,
}: {
  onSubmit: (data: VendorAliasFormValues) => void;
  isPending: boolean;
}) {
  const form = useForm<VendorAliasFormValues>({
    resolver: zodResolver(vendorAliasFormSchema),
    defaultValues: {
      aliasName: "",
      canonicalName: "",
      jobtreadVendorId: "",
    },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="aliasName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Alias Name</FormLabel>
              <FormControl>
                <Input
                  placeholder="e.g., BUNNINGS WAREHOUSE"
                  {...field}
                  data-testid="input-alias-name"
                />
              </FormControl>
              <FormDescription>
                The vendor name as it appears on invoices
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="canonicalName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Canonical Name</FormLabel>
              <FormControl>
                <Input
                  placeholder="e.g., Bunnings"
                  {...field}
                  data-testid="input-canonical-name"
                />
              </FormControl>
              <FormDescription>
                The standardized vendor name to use
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="jobtreadVendorId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>JobTread Vendor ID (Optional)</FormLabel>
              <FormControl>
                <Input
                  placeholder="JobTread Vendor ID"
                  {...field}
                  data-testid="input-jobtread-vendor-id"
                />
              </FormControl>
              <FormDescription>
                Link to a specific JobTread vendor for auto-matching
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex justify-end pt-2">
          <Button type="submit" disabled={isPending} data-testid="button-submit-alias">
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Creating...
              </>
            ) : (
              "Create Alias"
            )}
          </Button>
        </div>
      </form>
    </Form>
  );
}
