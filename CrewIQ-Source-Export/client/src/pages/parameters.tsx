import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { 
  Calculator, 
  Plus, 
  Pencil, 
  Trash2, 
  Search, 
  Boxes,
  Clock,
  Wrench,
  DollarSign,
  Code,
  FileText
} from "lucide-react";
import type { ParameterDefinition, InsertParameterDefinition } from "@shared/schema";

const parameterFormSchema = z.object({
  code: z.string().min(1, "Code is required").regex(/^[a-z][a-z0-9_]*$/, "Code must start with a letter and contain only lowercase letters, numbers, and underscores"),
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
  expression: z.string().min(1, "Expression is required"),
  defaultValues: z.string().optional(),
  outputUnit: z.string().optional(),
  category: z.enum(["materials", "labor", "equipment", "overhead"]).optional(),
});

type ParameterFormData = z.infer<typeof parameterFormSchema>;

function getCategoryBadgeClass(category: string | null | undefined): string {
  switch (category) {
    case "materials":
      return "badge-gradient-primary";
    case "labor":
      return "badge-gradient-warning";
    case "equipment":
      return "badge-gradient-accent";
    case "overhead":
      return "badge-gradient-muted";
    default:
      return "badge-gradient-muted";
  }
}

function getCategoryIcon(category: string | null | undefined) {
  switch (category) {
    case "materials":
      return <Boxes className="h-3 w-3" />;
    case "labor":
      return <Clock className="h-3 w-3" />;
    case "equipment":
      return <Wrench className="h-3 w-3" />;
    case "overhead":
      return <DollarSign className="h-3 w-3" />;
    default:
      return <FileText className="h-3 w-3" />;
  }
}

function getCategoryLabel(category: string | null | undefined): string {
  switch (category) {
    case "materials":
      return "Materials";
    case "labor":
      return "Labor";
    case "equipment":
      return "Equipment";
    case "overhead":
      return "Overhead";
    default:
      return "Uncategorized";
  }
}

function parseDefaultValues(jsonString: string): Record<string, number> {
  try {
    const parsed = JSON.parse(jsonString);
    if (typeof parsed === "object" && parsed !== null) {
      return parsed as Record<string, number>;
    }
    return {};
  } catch {
    return {};
  }
}

function stringifyDefaultValues(obj: Record<string, number> | null | undefined): string {
  if (!obj || Object.keys(obj).length === 0) return "";
  return JSON.stringify(obj, null, 2);
}

export default function ParametersPage() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("__all__");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingParameter, setEditingParameter] = useState<ParameterDefinition | null>(null);
  const [deletingParameter, setDeletingParameter] = useState<ParameterDefinition | null>(null);

  const { data: parameters, isLoading } = useQuery<ParameterDefinition[]>({
    queryKey: ["/api/parameters"],
  });

  const form = useForm<ParameterFormData>({
    resolver: zodResolver(parameterFormSchema),
    defaultValues: {
      code: "",
      name: "",
      description: "",
      expression: "",
      defaultValues: "",
      outputUnit: "",
      category: undefined,
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: Partial<InsertParameterDefinition>) => {
      const response = await apiRequest("POST", "/api/parameters", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/parameters"] });
      setIsDialogOpen(false);
      form.reset();
      toast({
        title: "Parameter created",
        description: "New parameter definition has been saved.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create parameter.",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<InsertParameterDefinition> }) => {
      const response = await apiRequest("PATCH", `/api/parameters/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/parameters"] });
      setIsDialogOpen(false);
      setEditingParameter(null);
      form.reset();
      toast({
        title: "Parameter updated",
        description: "Parameter definition has been updated successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update parameter.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/parameters/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/parameters"] });
      setDeletingParameter(null);
      toast({
        title: "Parameter deleted",
        description: "Parameter definition has been removed successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete parameter.",
        variant: "destructive",
      });
    },
  });

  const handleOpenDialog = (parameter?: ParameterDefinition) => {
    if (parameter) {
      setEditingParameter(parameter);
      form.reset({
        code: parameter.code,
        name: parameter.name,
        description: parameter.description || "",
        expression: parameter.expression,
        defaultValues: stringifyDefaultValues(parameter.defaultValues),
        outputUnit: parameter.outputUnit || "",
        category: parameter.category as "materials" | "labor" | "equipment" | "overhead" | undefined,
      });
    } else {
      setEditingParameter(null);
      form.reset({
        code: "",
        name: "",
        description: "",
        expression: "",
        defaultValues: "",
        outputUnit: "",
        category: undefined,
      });
    }
    setIsDialogOpen(true);
  };

  const handleSubmit = (data: ParameterFormData) => {
    const defaultValuesObj = data.defaultValues ? parseDefaultValues(data.defaultValues) : null;
    
    const payload: Partial<InsertParameterDefinition> = {
      code: data.code,
      name: data.name,
      description: data.description || null,
      expression: data.expression,
      defaultValues: Object.keys(defaultValuesObj || {}).length > 0 ? defaultValuesObj : null,
      outputUnit: data.outputUnit || null,
      category: data.category || null,
    };

    if (editingParameter) {
      updateMutation.mutate({ id: editingParameter.id, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const filteredParameters = useMemo(() => {
    if (!parameters) return [];
    
    let filtered = parameters;

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(param => 
        param.code.toLowerCase().includes(query) ||
        param.name.toLowerCase().includes(query) ||
        (param.expression && param.expression.toLowerCase().includes(query))
      );
    }

    if (categoryFilter && categoryFilter !== "__all__") {
      filtered = filtered.filter(param => param.category === categoryFilter);
    }

    return filtered.sort((a, b) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [parameters, searchQuery, categoryFilter]);

  const totalParameters = parameters?.length || 0;
  const materialsCount = parameters?.filter(p => p.category === "materials").length || 0;
  const laborCount = parameters?.filter(p => p.category === "labor").length || 0;
  const equipmentCount = parameters?.filter(p => p.category === "equipment").length || 0;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Parameters</h1>
          <p className="text-sm text-muted-foreground">Define and manage reusable formulas for calculations</p>
        </div>
        <Button onClick={() => handleOpenDialog()} data-testid="button-new-parameter">
          <Plus className="h-4 w-4 mr-2" />
          New Parameter
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="card-lift stat-card stat-card-accent">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Parameters</CardTitle>
            <div className="icon-gradient-accent rounded-md p-2">
              <Calculator className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold kpi-value" data-testid="text-total-parameters">
              {isLoading ? <Skeleton className="h-9 w-16" /> : totalParameters}
            </div>
            <p className="text-xs text-muted-foreground mt-1">All formulas</p>
          </CardContent>
        </Card>

        <Card className="card-lift stat-card stat-card-primary">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Materials</CardTitle>
            <div className="icon-gradient-primary rounded-md p-2">
              <Boxes className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold kpi-value" data-testid="text-materials-count">
              {isLoading ? <Skeleton className="h-9 w-16" /> : materialsCount}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Material formulas</p>
          </CardContent>
        </Card>

        <Card className="card-lift stat-card stat-card-warning">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Labor</CardTitle>
            <div className="icon-gradient-warning rounded-md p-2">
              <Clock className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold kpi-value" data-testid="text-labor-count">
              {isLoading ? <Skeleton className="h-9 w-16" /> : laborCount}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Labor formulas</p>
          </CardContent>
        </Card>

        <Card className="card-lift stat-card">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Equipment</CardTitle>
            <div className="bg-muted rounded-md p-2">
              <Wrench className="h-4 w-4 text-muted-foreground" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold kpi-value" data-testid="text-equipment-count">
              {isLoading ? <Skeleton className="h-9 w-16" /> : equipmentCount}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Equipment formulas</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="border-b">
          <div className="flex flex-col sm:flex-row gap-4 sm:items-center justify-between">
            <CardTitle className="text-lg">Parameter Definitions</CardTitle>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search parameters..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 w-full sm:w-64"
                  data-testid="input-search"
                />
              </div>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-full sm:w-40" data-testid="select-category-filter">
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">All Categories</SelectItem>
                  <SelectItem value="materials">Materials</SelectItem>
                  <SelectItem value="labor">Labor</SelectItem>
                  <SelectItem value="equipment">Equipment</SelectItem>
                  <SelectItem value="overhead">Overhead</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : filteredParameters.length === 0 ? (
            <div className="p-12 text-center" data-testid="empty-state">
              <Calculator className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No parameters yet</h3>
              <p className="text-sm text-muted-foreground mb-4">
                {searchQuery || categoryFilter !== "__all__"
                  ? "No parameters match your search criteria."
                  : "Create reusable formulas for quotes, takeoffs, and work orders."}
              </p>
              {!searchQuery && categoryFilter === "__all__" && (
                <Button onClick={() => handleOpenDialog()} data-testid="button-create-first">
                  <Plus className="h-4 w-4 mr-2" />
                  Create First Parameter
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-32">Code</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead className="hidden md:table-cell">Expression</TableHead>
                    <TableHead className="hidden sm:table-cell">Category</TableHead>
                    <TableHead className="hidden lg:table-cell">Output Unit</TableHead>
                    <TableHead className="w-24 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredParameters.map((parameter) => (
                    <TableRow 
                      key={parameter.id} 
                      className="hover-elevate cursor-pointer"
                      data-testid={`row-parameter-${parameter.id}`}
                    >
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Code className="h-4 w-4 text-muted-foreground" />
                          <code className="text-sm font-mono bg-muted px-1.5 py-0.5 rounded" data-testid={`text-code-${parameter.id}`}>
                            {parameter.code}
                          </code>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <span className="font-medium" data-testid={`text-name-${parameter.id}`}>{parameter.name}</span>
                          {parameter.description && (
                            <p className="text-xs text-muted-foreground truncate max-w-48">
                              {parameter.description}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <code className="text-xs font-mono text-muted-foreground" data-testid={`text-expression-${parameter.id}`}>
                          {parameter.expression.length > 40 
                            ? parameter.expression.substring(0, 40) + "..." 
                            : parameter.expression}
                        </code>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        {parameter.category ? (
                          <Badge className={getCategoryBadgeClass(parameter.category)} data-testid={`badge-category-${parameter.id}`}>
                            {getCategoryIcon(parameter.category)}
                            <span className="ml-1">{getCategoryLabel(parameter.category)}</span>
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-sm">-</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <span className="text-sm" data-testid={`text-unit-${parameter.id}`}>
                          {parameter.outputUnit || "-"}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenDialog(parameter);
                            }}
                            data-testid={`button-edit-${parameter.id}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeletingParameter(parameter);
                            }}
                            data-testid={`button-delete-${parameter.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingParameter ? "Edit Parameter" : "New Parameter"}
            </DialogTitle>
            <DialogDescription>
              {editingParameter 
                ? "Update the parameter definition below." 
                : "Create a reusable formula for calculations."}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="code"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Code</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="plaster_per_sqm" 
                          {...field} 
                          disabled={!!editingParameter}
                          data-testid="input-code"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Category</FormLabel>
                      <Select 
                        value={field.value || ""} 
                        onValueChange={(value) => field.onChange(value || undefined)}
                      >
                        <FormControl>
                          <SelectTrigger data-testid="input-category">
                            <SelectValue placeholder="Select category" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="materials">Materials</SelectItem>
                          <SelectItem value="labor">Labor</SelectItem>
                          <SelectItem value="equipment">Equipment</SelectItem>
                          <SelectItem value="overhead">Overhead</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="Plaster per Square Meter" 
                        {...field} 
                        data-testid="input-name"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Optional description of what this parameter calculates..." 
                        className="resize-none"
                        rows={2}
                        {...field} 
                        data-testid="input-description"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="expression"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Expression</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="area * 1.1 * unitRate" 
                        className="font-mono"
                        {...field} 
                        data-testid="input-expression"
                      />
                    </FormControl>
                    <FormDescription>
                      Math formula with variable names (e.g., area, length, unitRate)
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="outputUnit"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Output Unit</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="sqm, hours, $" 
                          {...field} 
                          data-testid="input-output-unit"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div></div>
              </div>

              <FormField
                control={form.control}
                name="defaultValues"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Default Values (JSON)</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder='{"unitRate": 25, "wasteFactor": 1.1}'
                        className="resize-none font-mono text-sm"
                        rows={3}
                        {...field} 
                        data-testid="input-default-values"
                      />
                    </FormControl>
                    <FormDescription>
                      JSON object with default variable values
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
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
                  data-testid="button-submit"
                >
                  {createMutation.isPending || updateMutation.isPending
                    ? "Saving..."
                    : editingParameter
                    ? "Update Parameter"
                    : "Create Parameter"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingParameter} onOpenChange={(open) => !open && setDeletingParameter(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Parameter</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete the parameter "{deletingParameter?.name}"? 
              This action cannot be undone and may affect calculations that use this parameter.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingParameter && deleteMutation.mutate(deletingParameter.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
