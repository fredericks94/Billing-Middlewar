import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { useToast } from "@/hooks/use-toast";
import { Plus, Pencil, Trash2, DollarSign } from "lucide-react";

interface AllowanceType {
  id: number;
  name: string;
  code: string;
  description: string | null;
  defaultRate: number;
  defaultRateType: string;
  isTaxable: boolean;
  includeInSuper: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

const rateTypeOptions = [
  { value: "hourly", label: "Per Hour" },
  { value: "daily", label: "Per Day" },
  { value: "weekly", label: "Per Week" },
  { value: "per_km", label: "Per Kilometre" },
  { value: "fixed", label: "Fixed Amount" },
];

function formatRateType(rateType: string): string {
  const option = rateTypeOptions.find(o => o.value === rateType);
  return option?.label || rateType;
}

export default function AllowanceTypesPage() {
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingType, setEditingType] = useState<AllowanceType | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    code: "",
    description: "",
    defaultRate: 0,
    defaultRateType: "hourly",
    isTaxable: true,
    includeInSuper: false,
    isActive: true,
  });

  const { data: allowanceTypes, isLoading } = useQuery<AllowanceType[]>({
    queryKey: ["/api/allowance-types"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      return apiRequest("POST", "/api/allowance-types", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/allowance-types"] });
      toast({ title: "Success", description: "Allowance type created" });
      handleCloseDialog();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: typeof formData }) => {
      return apiRequest("PATCH", `/api/allowance-types/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/allowance-types"] });
      toast({ title: "Success", description: "Allowance type updated" });
      handleCloseDialog();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/allowance-types/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/allowance-types"] });
      toast({ title: "Success", description: "Allowance type deleted" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const handleOpenCreate = () => {
    setEditingType(null);
    setFormData({
      name: "",
      code: "",
      description: "",
      defaultRate: 0,
      defaultRateType: "hourly",
      isTaxable: true,
      includeInSuper: false,
      isActive: true,
    });
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (type: AllowanceType) => {
    setEditingType(type);
    setFormData({
      name: type.name,
      code: type.code,
      description: type.description || "",
      defaultRate: type.defaultRate,
      defaultRateType: type.defaultRateType,
      isTaxable: type.isTaxable,
      includeInSuper: type.includeInSuper,
      isActive: type.isActive,
    });
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingType(null);
  };

  const handleSubmit = () => {
    if (!formData.name || !formData.code) {
      toast({ title: "Error", description: "Name and code are required", variant: "destructive" });
      return;
    }

    if (editingType) {
      updateMutation.mutate({ id: editingType.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleDelete = (id: number) => {
    if (confirm("Are you sure you want to delete this allowance type?")) {
      deleteMutation.mutate(id);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-40" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Allowance Types</h2>
          <p className="text-sm text-muted-foreground">
            Manage the types of allowances that can be assigned to employees
          </p>
        </div>
        <Button onClick={handleOpenCreate} data-testid="button-add-allowance-type">
          <Plus className="h-4 w-4 mr-2" />
          Add Allowance Type
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Default Rate</TableHead>
                <TableHead>Rate Type</TableHead>
                <TableHead>Taxable</TableHead>
                <TableHead>Super</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-[100px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {allowanceTypes?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    No allowance types defined. Click "Add Allowance Type" to create one.
                  </TableCell>
                </TableRow>
              ) : (
                allowanceTypes?.map((type) => (
                  <TableRow key={type.id} data-testid={`row-allowance-type-${type.id}`}>
                    <TableCell className="font-medium">{type.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{type.code}</Badge>
                    </TableCell>
                    <TableCell>${type.defaultRate.toFixed(2)}</TableCell>
                    <TableCell>{formatRateType(type.defaultRateType)}</TableCell>
                    <TableCell>
                      {type.isTaxable ? (
                        <Badge variant="secondary">Yes</Badge>
                      ) : (
                        <Badge variant="outline">No</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {type.includeInSuper ? (
                        <Badge variant="secondary">Yes</Badge>
                      ) : (
                        <Badge variant="outline">No</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {type.isActive ? (
                        <Badge className="bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20">
                          Active
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-muted-foreground">
                          Inactive
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleOpenEdit(type)}
                          data-testid={`button-edit-allowance-type-${type.id}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(type.id)}
                          data-testid={`button-delete-allowance-type-${type.id}`}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-primary" />
              {editingType ? "Edit Allowance Type" : "Add Allowance Type"}
            </DialogTitle>
            <DialogDescription>
              {editingType
                ? "Update the allowance type details"
                : "Create a new allowance type for your employees"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Name *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Tool Allowance"
                  data-testid="input-allowance-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="code">Code *</Label>
                <Input
                  id="code"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                  placeholder="TOOL"
                  data-testid="input-allowance-code"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Input
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Allowance for employee-owned tools"
                data-testid="input-allowance-description"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="defaultRate">Default Rate ($)</Label>
                <Input
                  id="defaultRate"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.defaultRate}
                  onChange={(e) => setFormData({ ...formData, defaultRate: parseFloat(e.target.value) || 0 })}
                  data-testid="input-allowance-rate"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="rateType">Rate Type</Label>
                <Select
                  value={formData.defaultRateType}
                  onValueChange={(value) => setFormData({ ...formData, defaultRateType: value })}
                >
                  <SelectTrigger data-testid="select-allowance-rate-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {rateTypeOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-2">
              <div className="flex items-center gap-2">
                <Switch
                  id="isTaxable"
                  checked={formData.isTaxable}
                  onCheckedChange={(checked) => setFormData({ ...formData, isTaxable: checked })}
                  data-testid="switch-allowance-taxable"
                />
                <Label htmlFor="isTaxable" className="text-sm">Taxable</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="includeInSuper"
                  checked={formData.includeInSuper}
                  onCheckedChange={(checked) => setFormData({ ...formData, includeInSuper: checked })}
                  data-testid="switch-allowance-super"
                />
                <Label htmlFor="includeInSuper" className="text-sm">Include in Super</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="isActive"
                  checked={formData.isActive}
                  onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
                  data-testid="switch-allowance-active"
                />
                <Label htmlFor="isActive" className="text-sm">Active</Label>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={handleCloseDialog} data-testid="button-cancel">
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={createMutation.isPending || updateMutation.isPending}
              data-testid="button-save-allowance-type"
            >
              {editingType ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
