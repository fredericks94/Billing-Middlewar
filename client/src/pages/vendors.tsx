import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  Search, 
  ChevronRight,
  Users,
  Building2,
  Truck,
  HelpCircle,
  Mail,
  Phone,
  Plus,
  RefreshCw,
  Upload,
  Filter,
  Trash2
} from "lucide-react";
import type { JobtreadVendorCached } from "@shared/schema";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { ImportWizard } from "@/components/import-wizard";

const container = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.08 } }
};

const item = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" } }
};

const vendorTypeConfig: Record<string, { label: string; icon: typeof Users; badgeClass: string }> = {
  sub_contractor: { label: "Subbys", icon: Users, badgeClass: "jt-badge-info" },
  supplier: { label: "Suppliers", icon: Truck, badgeClass: "jt-badge-success" },
  employee: { label: "Employees", icon: Building2, badgeClass: "jt-badge-teal" },
  no_value: { label: "Uncategorized", icon: HelpCircle, badgeClass: "jt-badge-neutral" },
};

function VendorTypeGroup({ 
  type, 
  vendors, 
  onUpdateType,
  onDelete,
  index
}: { 
  type: string; 
  vendors: JobtreadVendorCached[];
  onUpdateType: (vendorId: string, newType: string) => void;
  onDelete: (vendor: JobtreadVendorCached) => void;
  index: number;
}) {
  const [isOpen, setIsOpen] = useState(true);
  const config = vendorTypeConfig[type] || vendorTypeConfig.no_value;
  const Icon = config.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1, duration: 0.4, ease: "easeOut" }}
    >
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <div 
            className="flex items-center gap-3 px-4 py-3 cursor-pointer hover-elevate rounded-md transition-all"
            data-testid={`collapsible-vendor-type-${type}`}
          >
            <motion.div
              animate={{ rotate: isOpen ? 90 : 0 }}
              transition={{ duration: 0.2 }}
            >
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </motion.div>
            <div className="p-1.5 rounded-md bg-primary/10">
              <Icon className="h-4 w-4 text-primary" />
            </div>
            <span className="font-semibold text-foreground">{config.label}</span>
            <Badge variant="secondary" className="ml-auto">
              {vendors.length}
            </Badge>
          </div>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="overflow-x-auto">
            <Table className="jt-table">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[35%]">Name</TableHead>
                  <TableHead className="w-[140px]">Type</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead className="text-right w-[120px]">Tasks Completed</TableHead>
                  <TableHead className="w-[60px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {vendors.map((vendor, vendorIndex) => {
                  const tasksPercentage = vendor.tasksTotal && vendor.tasksTotal > 0
                    ? Math.round((vendor.tasksCompleted || 0) / vendor.tasksTotal * 100)
                    : null;
                  
                  return (
                    <motion.tr
                      key={vendor.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: vendorIndex * 0.03, duration: 0.3 }}
                      className="border-b border-border/50 hover:bg-muted/30 transition-colors cursor-pointer"
                      data-testid={`row-vendor-${vendor.jobtreadId}`}
                    >
                      <TableCell>
                        <Link href={`/vendors/${vendor.jobtreadId}/details`}>
                          <span className="font-medium text-foreground hover:text-primary transition-colors" data-testid={`link-vendor-${vendor.jobtreadId}`}>
                            {vendor.name}
                          </span>
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Select
                          value={vendor.vendorType || "no_value"}
                          onValueChange={(value) => onUpdateType(vendor.jobtreadId, value)}
                        >
                          <SelectTrigger 
                            className="w-[130px] h-8 text-xs"
                            data-testid={`select-type-${vendor.jobtreadId}`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="sub_contractor">Sub Contractor</SelectItem>
                            <SelectItem value="supplier">Supplier</SelectItem>
                            <SelectItem value="employee">Employee</SelectItem>
                            <SelectItem value="no_value">No Value</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3 text-sm text-muted-foreground">
                          {vendor.email && (
                            <div className="flex items-center gap-1.5">
                              <Mail className="h-3.5 w-3.5 text-primary/60" />
                              <span className="truncate max-w-[180px]">{vendor.email}</span>
                            </div>
                          )}
                          {vendor.phone && (
                            <div className="flex items-center gap-1.5">
                              <Phone className="h-3.5 w-3.5 text-primary/60" />
                              <span>{vendor.phone}</span>
                            </div>
                          )}
                          {!vendor.email && !vendor.phone && (
                            <span className="text-muted-foreground/50 italic">No contact info</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {tasksPercentage !== null ? (
                          <span className={`jt-badge ${tasksPercentage >= 80 ? 'jt-badge-success' : tasksPercentage >= 50 ? 'jt-badge-warning' : 'jt-badge-neutral'}`}>
                            {tasksPercentage}%
                          </span>
                        ) : (
                          <span className="text-muted-foreground/50">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDelete(vendor);
                          }}
                          data-testid={`button-delete-vendor-${vendor.jobtreadId}`}
                        >
                          <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                        </Button>
                      </TableCell>
                    </motion.tr>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </motion.div>
  );
}

export default function VendorsPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [showImportWizard, setShowImportWizard] = useState(false);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [newVendor, setNewVendor] = useState({ name: "", email: "", phone: "", vendorType: "supplier", abn: "", address: "" });
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const { data: vendors = [], isLoading, refetch } = useQuery<JobtreadVendorCached[]>({
    queryKey: ["/api/jobtread/cached-vendors"],
  });

  const syncMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/jobtread/sync-vendors"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobtread/cached-vendors"] });
      toast({ title: "Vendors synced successfully" });
    },
    onError: () => {
      toast({ title: "Failed to sync vendors", variant: "destructive" });
    },
  });

  const createVendorMutation = useMutation({
    mutationFn: (data: typeof newVendor) => apiRequest("POST", "/api/jobtread/cached-vendors", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobtread/cached-vendors"] });
      toast({ title: "Vendor created successfully" });
      setShowAddDialog(false);
      setNewVendor({ name: "", email: "", phone: "", vendorType: "supplier", abn: "", address: "" });
    },
    onError: () => {
      toast({ title: "Failed to create vendor", variant: "destructive" });
    },
  });

  const updateTypeMutation = useMutation({
    mutationFn: ({ vendorId, vendorType }: { vendorId: string; vendorType: string }) =>
      apiRequest("PATCH", `/api/vendors/${vendorId}/type`, { vendorType }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobtread/cached-vendors"] });
    },
    onError: () => {
      toast({ title: "Failed to update vendor type", variant: "destructive" });
    },
  });

  const deleteVendorMutation = useMutation({
    mutationFn: (jobtreadId: string) =>
      apiRequest("DELETE", `/api/jobtread/cached-vendors/${jobtreadId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobtread/cached-vendors"] });
      toast({ title: "Vendor deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete vendor", variant: "destructive" });
    },
  });

  const filteredVendors = useMemo(() => {
    let result = vendors;
    
    // Apply type filter
    if (typeFilter !== "all") {
      result = result.filter(v => (v.vendorType || "no_value") === typeFilter);
    }
    
    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(v => 
        v.name.toLowerCase().includes(query) ||
        v.email?.toLowerCase().includes(query) ||
        v.phone?.includes(query)
      );
    }
    
    return result;
  }, [vendors, searchQuery, typeFilter]);

  const groupedVendors = useMemo(() => {
    const groups: Record<string, JobtreadVendorCached[]> = {
      employee: [],
      sub_contractor: [],
      supplier: [],
      no_value: [],
    };

    filteredVendors.forEach(vendor => {
      const type = vendor.vendorType || "no_value";
      if (groups[type]) {
        groups[type].push(vendor);
      } else {
        groups.no_value.push(vendor);
      }
    });

    Object.values(groups).forEach(group => {
      group.sort((a, b) => a.name.localeCompare(b.name));
    });

    return groups;
  }, [filteredVendors]);

  const totalCount = filteredVendors.length;

  const handleUpdateType = (vendorId: string, newType: string) => {
    updateTypeMutation.mutate({ vendorId, vendorType: newType });
  };

  const handleDeleteVendor = (vendor: JobtreadVendorCached) => {
    if (confirm(`Are you sure you want to delete "${vendor.name}"?`)) {
      deleteVendorMutation.mutate(vendor.jobtreadId);
    }
  };

  if (isLoading) {
    return (
      <div className="jt-page gradient-mesh">
        <div className="jt-page-header">
          <div>
            <Skeleton className="h-4 w-32 mb-2" />
            <Skeleton className="h-7 w-24" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-20" />
            <Skeleton className="h-9 w-24" />
            <Skeleton className="h-9 w-28" />
          </div>
        </div>
        <div className="jt-page-content p-6">
          <div className="max-w-6xl mx-auto space-y-4">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="jt-page gradient-mesh">
      <div className="jt-page-header">
        <div>
          <span className="jt-breadcrumb">DPS PLASTERING PTY LTD</span>
          <h1 className="jt-page-title mt-1">Vendors</h1>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending}
            data-testid="button-sync-vendors"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${syncMutation.isPending ? 'animate-spin' : ''}`} />
            Sync
          </Button>
          <Button
            variant="outline"
            onClick={() => setShowImportWizard(true)}
            data-testid="button-import-vendors"
          >
            <Upload className="h-4 w-4 mr-2" />
            Import with AI
          </Button>
          <Button
            className="neon-glow"
            onClick={() => setShowAddDialog(true)}
            data-testid="button-add-vendor"
          >
            <Plus className="h-4 w-4 mr-2" />
            New Vendor
          </Button>
        </div>
      </div>

      <div className="glass-panel mx-6 mt-4 px-4 py-3 rounded-md">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-[160px]" data-testid="select-vendor-filter">
                <SelectValue placeholder="All Vendors" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Vendors</SelectItem>
                <SelectItem value="sub_contractor">Subbys</SelectItem>
                <SelectItem value="supplier">Suppliers</SelectItem>
                <SelectItem value="employee">Employees</SelectItem>
                <SelectItem value="no_value">Uncategorized</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search vendors by name, email, or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
              data-testid="input-search-vendors"
            />
          </div>

          <div className="ml-auto text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{totalCount}</span> vendors
          </div>
        </div>
      </div>

      <div className="jt-page-content p-6">
        <motion.div
          variants={container}
          initial="hidden"
          animate="visible"
          className="max-w-6xl mx-auto"
        >
          <Card className="premium-card hover:neon-border overflow-hidden">
            <CardContent className="p-0">
              <div className="divide-y divide-border/50">
                {Object.entries(groupedVendors).map(([type, typeVendors], index) => (
                  typeVendors.length > 0 && (
                    <VendorTypeGroup
                      key={type}
                      type={type}
                      vendors={typeVendors}
                      onUpdateType={handleUpdateType}
                      onDelete={handleDeleteVendor}
                      index={index}
                    />
                  )
                ))}
              </div>
              
              {totalCount === 0 && (
                <div className="jt-empty py-16">
                  <div className="p-4 rounded-full bg-muted/50 mb-4">
                    <Users className="jt-empty-icon" />
                  </div>
                  <p className="jt-empty-title">No vendors found</p>
                  <p className="jt-empty-description">
                    {searchQuery ? "Try adjusting your search criteria" : "Add your first vendor to get started"}
                  </p>
                  {!searchQuery && (
                    <Button className="mt-4 neon-glow" onClick={() => setShowAddDialog(true)} data-testid="button-add-first-vendor">
                      <Plus className="h-4 w-4 mr-2" />
                      Add Vendor
                    </Button>
                  )}
                </div>
              )}
              
              {totalCount > 0 && (
                <div className="px-4 py-3 border-t border-border/50 bg-muted/20">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Total Count</span>
                    <span className="font-semibold text-foreground">{totalCount}</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {showImportWizard && (
        <ImportWizard
          entityType="vendors"
          onClose={() => setShowImportWizard(false)}
          onSuccess={() => {
            setShowImportWizard(false);
            refetch();
          }}
        />
      )}

      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle data-testid="text-add-vendor-title">Add New Vendor</DialogTitle>
            <DialogDescription>
              Create a new vendor in your system.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="vendor-name">Name *</Label>
              <Input
                id="vendor-name"
                value={newVendor.name}
                onChange={(e) => setNewVendor({ ...newVendor, name: e.target.value })}
                placeholder="Vendor name"
                data-testid="input-vendor-name"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="vendor-email">Email</Label>
                <Input
                  id="vendor-email"
                  type="email"
                  value={newVendor.email}
                  onChange={(e) => setNewVendor({ ...newVendor, email: e.target.value })}
                  placeholder="email@example.com"
                  data-testid="input-vendor-email"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="vendor-phone">Phone</Label>
                <Input
                  id="vendor-phone"
                  value={newVendor.phone}
                  onChange={(e) => setNewVendor({ ...newVendor, phone: e.target.value })}
                  placeholder="Phone number"
                  data-testid="input-vendor-phone"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="vendor-type">Type</Label>
                <Select value={newVendor.vendorType} onValueChange={(value) => setNewVendor({ ...newVendor, vendorType: value })}>
                  <SelectTrigger id="vendor-type" data-testid="select-new-vendor-type">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="supplier">Supplier</SelectItem>
                    <SelectItem value="sub_contractor">Subby</SelectItem>
                    <SelectItem value="employee">Employee</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="vendor-abn">ABN</Label>
                <Input
                  id="vendor-abn"
                  value={newVendor.abn}
                  onChange={(e) => setNewVendor({ ...newVendor, abn: e.target.value })}
                  placeholder="ABN"
                  data-testid="input-vendor-abn"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="vendor-address">Address</Label>
              <Input
                id="vendor-address"
                value={newVendor.address}
                onChange={(e) => setNewVendor({ ...newVendor, address: e.target.value })}
                placeholder="Address"
                data-testid="input-vendor-address"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)} data-testid="button-cancel-add-vendor">
              Cancel
            </Button>
            <Button
              onClick={() => createVendorMutation.mutate(newVendor)}
              disabled={!newVendor.name || createVendorMutation.isPending}
              data-testid="button-confirm-add-vendor"
            >
              {createVendorMutation.isPending ? "Creating..." : "Create Vendor"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
