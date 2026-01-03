import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useRoute, useLocation, Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
  ArrowLeft,
  Edit,
  MessageSquare,
  FileText,
  DollarSign,
  Calendar,
  CheckSquare,
  Folder,
  MapPin,
  Mail,
  Phone,
  Building2,
  Send,
  Filter,
  Plus,
  Clock,
  Users
} from "lucide-react";
import type { JobtreadVendorCached, VendorPayment, VendorBill } from "@shared/schema";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";

const vendorTypeLabels: Record<string, string> = {
  sub_contractor: "Sub Contractor",
  supplier: "Supplier",
  employee: "Employee",
  no_value: "No Value",
};

function ActivityItem({ 
  icon: Icon, 
  title, 
  subtitle, 
  date, 
  amount 
}: { 
  icon: typeof DollarSign; 
  title: string; 
  subtitle: string; 
  date: string;
  amount?: string;
}) {
  return (
    <div className="flex items-start gap-3 py-3">
      <div className="rounded-full p-2 bg-primary/10">
        <Icon className="h-4 w-4 text-primary" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium">{title}</p>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </div>
      {amount && (
        <div className="text-right">
          <p className="font-medium text-emerald-600">{amount}</p>
          <p className="text-xs text-muted-foreground">{date}</p>
        </div>
      )}
    </div>
  );
}

function MessagingPanel({ vendorId }: { vendorId: string }) {
  const [message, setMessage] = useState("");

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 p-3 border-b">
        <Badge variant="secondary">TO</Badge>
        <Badge variant="outline" className="gap-1">
          <Users className="h-3 w-3" />
          Internal Roles
        </Badge>
        <Button variant="ghost" size="sm">+ Add</Button>
      </div>
      <div className="p-3 border-b">
        <Input placeholder="Subject (Optional)" className="border-0 p-0 h-auto focus-visible:ring-0" />
      </div>
      <div className="flex-1 p-3">
        <Textarea 
          placeholder="Message" 
          className="min-h-[100px] resize-none border-0 focus-visible:ring-0"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </div>
      <div className="flex items-center justify-between p-3 border-t">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" data-testid="button-attach-file">
            <FileText className="h-4 w-4" />
          </Button>
        </div>
        <Button data-testid="button-send-message">
          <Send className="h-4 w-4 mr-2" />
          Send
        </Button>
      </div>
    </div>
  );
}

function DetailsTab({ vendor, onUpdate }: { vendor: JobtreadVendorCached; onUpdate: (updates: Partial<JobtreadVendorCached>) => void }) {
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({
    email: vendor.email || "",
    phone: vendor.phone || "",
    abn: vendor.abn || "",
    address: vendor.address || "",
    notes: vendor.notes || "",
  });

  const handleSave = () => {
    onUpdate(editData);
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <div className="space-y-4 p-4">
        <div className="grid gap-4">
          <div>
            <Label>Email</Label>
            <Input 
              value={editData.email} 
              onChange={(e) => setEditData(prev => ({ ...prev, email: e.target.value }))}
              data-testid="input-vendor-email"
            />
          </div>
          <div>
            <Label>Phone</Label>
            <Input 
              value={editData.phone}
              onChange={(e) => setEditData(prev => ({ ...prev, phone: e.target.value }))}
              data-testid="input-vendor-phone"
            />
          </div>
          <div>
            <Label>ABN</Label>
            <Input 
              value={editData.abn}
              onChange={(e) => setEditData(prev => ({ ...prev, abn: e.target.value }))}
              data-testid="input-vendor-abn"
            />
          </div>
          <div>
            <Label>Address</Label>
            <Input 
              value={editData.address}
              onChange={(e) => setEditData(prev => ({ ...prev, address: e.target.value }))}
              data-testid="input-vendor-address"
            />
          </div>
          <div>
            <Label>Notes</Label>
            <Textarea 
              value={editData.notes}
              onChange={(e) => setEditData(prev => ({ ...prev, notes: e.target.value }))}
              data-testid="input-vendor-notes"
            />
          </div>
        </div>
        <div className="flex gap-2">
          <Button onClick={handleSave} data-testid="button-save-vendor">Save</Button>
          <Button variant="outline" onClick={() => setIsEditing(false)}>Cancel</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={() => setIsEditing(true)} data-testid="button-edit-vendor">
          <Edit className="h-4 w-4 mr-2" />
          Edit
        </Button>
      </div>
      <div className="grid gap-4">
        <div>
          <Label className="text-muted-foreground">Email</Label>
          <p>{vendor.email || "Not set"}</p>
        </div>
        <div>
          <Label className="text-muted-foreground">Phone</Label>
          <p>{vendor.phone || "Not set"}</p>
        </div>
        <div>
          <Label className="text-muted-foreground">ABN</Label>
          <p>{vendor.abn || "Not set"}</p>
        </div>
        <div>
          <Label className="text-muted-foreground">Address</Label>
          <p>{vendor.address || "Not set"}</p>
        </div>
        <div>
          <Label className="text-muted-foreground">Notes</Label>
          <p>{vendor.notes || "No notes"}</p>
        </div>
      </div>
    </div>
  );
}

function PaymentsTab({ vendorId }: { vendorId: string }) {
  const { data: payments = [], isLoading } = useQuery<VendorPayment[]>({
    queryKey: ["/api/vendors", vendorId, "payments"],
  });

  if (isLoading) {
    return <div className="p-4"><Skeleton className="h-32 w-full" /></div>;
  }

  if (payments.length === 0) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        <DollarSign className="h-12 w-12 mx-auto mb-4 opacity-30" />
        <p>No payments recorded</p>
        <Button variant="outline" className="mt-4" data-testid="button-record-payment">
          <Plus className="h-4 w-4 mr-2" />
          Record Payment
        </Button>
      </div>
    );
  }

  return (
    <div className="p-4">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Reference</TableHead>
            <TableHead>Method</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {payments.map((payment) => (
            <TableRow key={payment.id} data-testid={`row-payment-${payment.id}`}>
              <TableCell>{format(new Date(payment.paymentDate), "dd MMM yyyy")}</TableCell>
              <TableCell>{payment.paymentReference || "-"}</TableCell>
              <TableCell className="capitalize">{payment.method.replace("_", " ")}</TableCell>
              <TableCell>
                <Badge variant={payment.status === "posted" ? "default" : "secondary"}>
                  {payment.status}
                </Badge>
              </TableCell>
              <TableCell className="text-right font-medium">
                ${payment.amountTotal.toLocaleString("en-AU", { minimumFractionDigits: 2 })}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function DocumentsTab({ vendorId }: { vendorId: string }) {
  const { data: bills = [], isLoading } = useQuery<VendorBill[]>({
    queryKey: ["/api/vendors", vendorId, "vendor-bills"],
  });

  if (isLoading) {
    return <div className="p-4"><Skeleton className="h-32 w-full" /></div>;
  }

  if (bills.length === 0) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        <FileText className="h-12 w-12 mx-auto mb-4 opacity-30" />
        <p>No documents found</p>
      </div>
    );
  }

  return (
    <div className="p-4">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Document</TableHead>
            <TableHead>Date</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {bills.map((bill) => (
            <TableRow key={bill.id} data-testid={`row-document-${bill.id}`}>
              <TableCell>
                <div>
                  <p className="font-medium">Invoice #{bill.billNumber || bill.id}</p>
                  <p className="text-sm text-muted-foreground">{bill.notes || "Vendor Bill"}</p>
                </div>
              </TableCell>
              <TableCell>{bill.receivedAt ? format(new Date(bill.receivedAt), "dd MMM yyyy") : "-"}</TableCell>
              <TableCell>
                <Badge variant={bill.status === "approved" ? "default" : "secondary"}>
                  {bill.status}
                </Badge>
              </TableCell>
              <TableCell className="text-right font-medium">
                ${(bill.total || 0).toLocaleString("en-AU", { minimumFractionDigits: 2 })}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export default function VendorDetailPage() {
  const [, params] = useRoute("/vendors/:vendorId/:tab?");
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const vendorId = params?.vendorId || "";
  const currentTab = params?.tab || "details";

  const { data: vendor, isLoading } = useQuery<JobtreadVendorCached>({
    queryKey: ["/api/vendors", vendorId],
    enabled: !!vendorId,
  });

  const { data: payments = [] } = useQuery<VendorPayment[]>({
    queryKey: ["/api/vendors", vendorId, "payments"],
    enabled: !!vendorId,
  });

  const updateMutation = useMutation({
    mutationFn: (updates: Partial<JobtreadVendorCached>) =>
      apiRequest("PATCH", `/api/vendors/${vendorId}`, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendors", vendorId] });
      toast({ title: "Vendor updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update vendor", variant: "destructive" });
    },
  });

  const activityItems = useMemo(() => {
    return payments.slice(0, 10).map((payment) => ({
      icon: DollarSign,
      title: "Payment sent",
      subtitle: `Recorded by ${payment.createdByUserId || "System"}`,
      date: format(new Date(payment.paymentDate), "HH:mm"),
      amount: `$${payment.amountTotal.toLocaleString("en-AU", { minimumFractionDigits: 2 })}`,
      dateLabel: format(new Date(payment.paymentDate), "dd MMM yyyy"),
    }));
  }, [payments]);

  const tabs = [
    { id: "details", label: "Details", icon: Building2 },
    { id: "messages", label: "Messages", icon: MessageSquare },
    { id: "documents", label: "Documents", icon: FileText },
    { id: "payments", label: "Payments", icon: DollarSign },
    { id: "schedule", label: "Schedule", icon: Calendar },
    { id: "todos", label: "To-Dos", icon: CheckSquare },
    { id: "files", label: "Files", icon: Folder },
    { id: "locations", label: "Locations", icon: MapPin },
  ];

  if (isLoading) {
    return (
      <div className="flex-1 overflow-auto p-6">
        <div className="max-w-6xl mx-auto space-y-6">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-[600px] w-full" />
        </div>
      </div>
    );
  }

  if (!vendor) {
    return (
      <div className="flex-1 overflow-auto p-6">
        <div className="max-w-6xl mx-auto">
          <Card>
            <CardContent className="p-8 text-center">
              <p className="text-muted-foreground">Vendor not found</p>
              <Button variant="outline" className="mt-4" asChild>
                <Link href="/vendors">Back to Vendors</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto">
      <div className="border-b bg-background">
        <div className="max-w-6xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="icon" asChild data-testid="button-back-to-vendors">
                <Link href="/vendors">
                  <ArrowLeft className="h-4 w-4" />
                </Link>
              </Button>
              <div>
                <p className="text-sm text-primary font-medium">VENDOR</p>
                <h1 className="text-2xl font-bold">{vendor.name}</h1>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" data-testid="button-edit-vendor-header">
                <Edit className="h-4 w-4 mr-2" />
                Edit
              </Button>
              <Button variant="outline" data-testid="button-message-vendor">
                + Message
              </Button>
              <Button variant="outline" data-testid="button-todo-vendor">
                + To-Do
              </Button>
              <Button variant="outline" data-testid="button-task-vendor">
                + Task
              </Button>
              <Button variant="outline" data-testid="button-location-vendor">
                + Location
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Card>
              <Tabs value={currentTab} onValueChange={(tab) => setLocation(`/vendors/${vendorId}/${tab}`)}>
                <TabsList className="w-full justify-start border-b rounded-none h-auto p-0 bg-transparent">
                  {tabs.map((tab) => (
                    <TabsTrigger
                      key={tab.id}
                      value={tab.id}
                      className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-3"
                      data-testid={`tab-${tab.id}`}
                    >
                      {tab.label}
                    </TabsTrigger>
                  ))}
                </TabsList>

                <TabsContent value="details" className="m-0">
                  <DetailsTab vendor={vendor} onUpdate={(updates) => updateMutation.mutate(updates)} />
                </TabsContent>

                <TabsContent value="messages" className="m-0">
                  <MessagingPanel vendorId={vendorId} />
                </TabsContent>

                <TabsContent value="documents" className="m-0">
                  <DocumentsTab vendorId={vendorId} />
                </TabsContent>

                <TabsContent value="payments" className="m-0">
                  <PaymentsTab vendorId={vendorId} />
                </TabsContent>

                <TabsContent value="schedule" className="m-0">
                  <div className="p-8 text-center text-muted-foreground">
                    <Calendar className="h-12 w-12 mx-auto mb-4 opacity-30" />
                    <p>No scheduled items</p>
                  </div>
                </TabsContent>

                <TabsContent value="todos" className="m-0">
                  <div className="p-8 text-center text-muted-foreground">
                    <CheckSquare className="h-12 w-12 mx-auto mb-4 opacity-30" />
                    <p>No to-dos</p>
                  </div>
                </TabsContent>

                <TabsContent value="files" className="m-0">
                  <div className="p-8 text-center text-muted-foreground">
                    <Folder className="h-12 w-12 mx-auto mb-4 opacity-30" />
                    <p>No files uploaded</p>
                  </div>
                </TabsContent>

                <TabsContent value="locations" className="m-0">
                  <div className="p-8 text-center text-muted-foreground">
                    <MapPin className="h-12 w-12 mx-auto mb-4 opacity-30" />
                    <p>No locations</p>
                  </div>
                </TabsContent>
              </Tabs>
            </Card>

            <div className="mt-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-primary">ACTIVITY</h3>
                <Button variant="ghost" size="sm" data-testid="button-activity-filters">
                  <Filter className="h-4 w-4 mr-2" />
                  Filters
                </Button>
              </div>

              <Card>
                <CardContent className="p-4">
                  {activityItems.length === 0 ? (
                    <p className="text-center text-muted-foreground py-4">No recent activity</p>
                  ) : (
                    <div className="divide-y">
                      {activityItems.map((item, index) => (
                        <div key={index}>
                          {index === 0 || activityItems[index - 1]?.dateLabel !== item.dateLabel ? (
                            <p className="text-sm text-muted-foreground py-2">{item.dateLabel}</p>
                          ) : null}
                          <ActivityItem
                            icon={item.icon}
                            title={item.title}
                            subtitle={item.subtitle}
                            date={item.date}
                            amount={item.amount}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>

          <div className="space-y-6">
            <Card>
              <CardContent className="p-4 space-y-4">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Email</span>
                </div>
                <p className="text-sm">{vendor.email || "Not set"}</p>

                <Separator />

                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Phone</span>
                </div>
                <p className="text-sm">{vendor.phone || "Not set"}</p>

                <Separator />

                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Type</span>
                </div>
                <p className="text-sm">{vendorTypeLabels[vendor.vendorType || "no_value"]}</p>

                <Separator />

                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">ABN</span>
                </div>
                <p className="text-sm">{vendor.abn || "Not set"}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm text-primary">ACCOUNT ACCESS</CardTitle>
                  <Button variant="ghost" size="sm" className="text-primary p-0 h-auto" data-testid="button-add-user">
                    + User
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-4 pt-0">
                <div className="flex items-center gap-3">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="bg-pink-500 text-white text-xs">DF</AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <p className="text-sm font-medium">Daniel Fredericks</p>
                    <Badge variant="secondary" className="text-xs">Director</Badge>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground mt-3">+ OTHER USERS WITH ACCESS</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm text-primary">CONTACTS</CardTitle>
                  <Button variant="ghost" size="sm" className="text-primary p-0 h-auto" data-testid="button-add-contact">
                    + Contact
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-4 pt-0">
                <p className="text-sm text-muted-foreground">There are no contacts for this account</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
