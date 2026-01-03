import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  ChevronDown, 
  ChevronRight,
  Users,
  Building2,
  Truck,
  HelpCircle,
  Mail,
  Phone,
  Plus,
  RefreshCw,
  UserPlus
} from "lucide-react";
import type { JobtreadVendorCached } from "@shared/schema";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";

const vendorTypeConfig: Record<string, { label: string; icon: typeof Users; color: string }> = {
  sub_contractor: { label: "Sub Contractor", icon: Users, color: "bg-blue-500/10 text-blue-600 dark:text-blue-400" },
  supplier: { label: "Supplier", icon: Truck, color: "bg-green-500/10 text-green-600 dark:text-green-400" },
  employee: { label: "Employee", icon: Building2, color: "bg-purple-500/10 text-purple-600 dark:text-purple-400" },
  no_value: { label: "No Value", icon: HelpCircle, color: "bg-muted text-muted-foreground" },
};

function VendorTypeGroup({ 
  type, 
  vendors, 
  onUpdateType 
}: { 
  type: string; 
  vendors: JobtreadVendorCached[];
  onUpdateType: (vendorId: string, newType: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(true);
  const config = vendorTypeConfig[type] || vendorTypeConfig.no_value;
  const Icon = config.icon;

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger asChild>
        <div 
          className="flex items-center gap-2 p-3 cursor-pointer hover-elevate rounded-md"
          data-testid={`collapsible-vendor-type-${type}`}
        >
          {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          <Icon className="h-4 w-4" />
          <span className="font-medium">{config.label}</span>
          <Badge variant="secondary" className="ml-auto">
            {vendors.length}
          </Badge>
        </div>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[40%]">Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead className="text-right">% Tasks Completed</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {vendors.map((vendor) => {
              const tasksPercentage = vendor.tasksTotal && vendor.tasksTotal > 0
                ? Math.round((vendor.tasksCompleted || 0) / vendor.tasksTotal * 100)
                : null;
              
              return (
                <TableRow 
                  key={vendor.id} 
                  className="cursor-pointer hover-elevate"
                  data-testid={`row-vendor-${vendor.jobtreadId}`}
                >
                  <TableCell>
                    <Link href={`/vendors/${vendor.jobtreadId}/details`}>
                      <span className="font-medium hover:underline" data-testid={`link-vendor-${vendor.jobtreadId}`}>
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
                        className="w-[140px]"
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
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      {vendor.email && (
                        <div className="flex items-center gap-1">
                          <Mail className="h-3 w-3" />
                          <span className="truncate max-w-[150px]">{vendor.email}</span>
                        </div>
                      )}
                      {vendor.phone && (
                        <div className="flex items-center gap-1">
                          <Phone className="h-3 w-3" />
                          <span>{vendor.phone}</span>
                        </div>
                      )}
                      {!vendor.email && !vendor.phone && (
                        <span className="text-muted-foreground/60">No contact info</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    {tasksPercentage !== null ? (
                      <span>{tasksPercentage}%</span>
                    ) : (
                      <span className="text-muted-foreground/60">-</span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CollapsibleContent>
    </Collapsible>
  );
}

export default function VendorsPage() {
  const [searchQuery, setSearchQuery] = useState("");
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

  const filteredVendors = useMemo(() => {
    if (!searchQuery.trim()) return vendors;
    const query = searchQuery.toLowerCase();
    return vendors.filter(v => 
      v.name.toLowerCase().includes(query) ||
      v.email?.toLowerCase().includes(query) ||
      v.phone?.includes(query)
    );
  }, [vendors, searchQuery]);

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

  if (isLoading) {
    return (
      <div className="flex-1 overflow-auto p-6">
        <div className="max-w-6xl mx-auto space-y-6">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-[400px] w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <p className="text-sm text-primary font-medium">DPS PLASTERING PTY LTD</p>
            <h1 className="text-2xl font-bold">Vendors</h1>
          </div>
          <div className="flex items-center gap-2">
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
              data-testid="button-import-vendors"
            >
              Import
            </Button>
            <Button
              data-testid="button-add-vendor"
            >
              <Plus className="h-4 w-4 mr-2" />
              Vendor
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <Select defaultValue="all">
            <SelectTrigger className="w-[140px]" data-testid="select-vendor-filter">
              <SelectValue placeholder="All Vendors" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Vendors</SelectItem>
              <SelectItem value="sub_contractor">Sub Contractors</SelectItem>
              <SelectItem value="supplier">Suppliers</SelectItem>
              <SelectItem value="employee">Employees</SelectItem>
            </SelectContent>
          </Select>

          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search Vendors"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
              data-testid="input-search-vendors"
            />
          </div>
        </div>

        <Card>
          <CardContent className="p-0">
            <div className="divide-y">
              {Object.entries(groupedVendors).map(([type, typeVendors]) => (
                typeVendors.length > 0 && (
                  <VendorTypeGroup
                    key={type}
                    type={type}
                    vendors={typeVendors}
                    onUpdateType={handleUpdateType}
                  />
                )
              ))}
            </div>
            
            <div className="p-4 border-t bg-muted/30">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">COUNT</span>
                <span className="font-medium">{totalCount}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
