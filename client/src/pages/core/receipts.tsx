import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { 
  Receipt, 
  ArrowLeft,
  Upload,
  Calendar,
  DollarSign,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Sparkles
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { CoreReceipt, CoreEmployee } from "@shared/schema";

export default function CoreReceipts() {
  const { data: receipts, isLoading } = useQuery<CoreReceipt[]>({
    queryKey: ["/api/core/receipts"],
  });

  const { data: employees } = useQuery<CoreEmployee[]>({
    queryKey: ["/api/core/employees"],
  });

  const employeeMap = new Map(employees?.map(e => [e.id, e]) ?? []);

  const formatCurrency = (amount: number | null) => {
    if (!amount) return "-";
    return new Intl.NumberFormat("en-AU", {
      style: "currency",
      currency: "AUD",
    }).format(amount);
  };

  const formatDate = (date: string | Date | null) => {
    if (!date) return "-";
    return new Date(date).toLocaleDateString("en-AU", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return <Badge variant="default" className="bg-green-500 gap-1"><CheckCircle2 className="h-3 w-3" />Approved</Badge>;
      case "rejected":
        return <Badge variant="destructive" className="gap-1"><XCircle className="h-3 w-3" />Rejected</Badge>;
      case "needs_review":
        return <Badge variant="secondary" className="bg-amber-500 text-white gap-1"><AlertCircle className="h-3 w-3" />Needs Review</Badge>;
      default:
        return <Badge variant="secondary" className="gap-1"><AlertCircle className="h-3 w-3" />Pending</Badge>;
    }
  };

  const getCategoryBadge = (category: string | null) => {
    if (!category) return null;
    const colors: Record<string, string> = {
      materials: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-100",
      fuel: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100",
      meals: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-100",
      tools: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-100",
    };
    return (
      <Badge variant="outline" className={colors[category] || ""}>
        {category}
      </Badge>
    );
  };

  const pendingCount = receipts?.filter(r => r.reviewStatus === "pending").length ?? 0;

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/core/dashboard">
            <Button variant="ghost" size="icon" data-testid="button-back">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold" data-testid="text-page-title">Core Receipts</h1>
            <p className="text-muted-foreground">AI-powered receipt processing</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {pendingCount > 0 && (
            <Badge variant="secondary">
              {pendingCount} pending review
            </Badge>
          )}
          <Button data-testid="button-upload-receipt">
            <Upload className="h-4 w-4 mr-2" />
            Upload Receipt
          </Button>
        </div>
      </div>

      <Card data-testid="card-receipts">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Receipt className="h-5 w-5" />
            Receipts
            <Badge variant="outline" className="ml-2 gap-1">
              <Sparkles className="h-3 w-3" />
              AI Extracted
            </Badge>
          </CardTitle>
          <CardDescription>
            {receipts?.length ?? 0} receipts in Core system
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : !receipts || receipts.length === 0 ? (
            <div className="text-center py-12" data-testid="empty-state">
              <Receipt className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
              <h3 className="text-lg font-medium mb-2">No receipts yet</h3>
              <p className="text-muted-foreground mb-4">
                Upload a receipt to have it automatically processed by AI.
              </p>
              <Button data-testid="button-upload-first-receipt">
                <Upload className="h-4 w-4 mr-2" />
                Upload First Receipt
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Employee</TableHead>
                    <TableHead>AI Confidence</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {receipts.map((receipt) => {
                    const employee = receipt.employeeId ? employeeMap.get(receipt.employeeId) : null;
                    return (
                      <TableRow key={receipt.id} data-testid={`row-receipt-${receipt.id}`}>
                        <TableCell className="font-medium">
                          {receipt.vendorName || "Unknown Vendor"}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 text-muted-foreground">
                            <Calendar className="h-3 w-3" />
                            {formatDate(receipt.receiptDate)}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <DollarSign className="h-3 w-3 text-muted-foreground" />
                            {formatCurrency(receipt.total)}
                          </div>
                        </TableCell>
                        <TableCell>{getCategoryBadge(receipt.category)}</TableCell>
                        <TableCell>
                          {employee ? `${employee.firstName} ${employee.lastName}` : "-"}
                        </TableCell>
                        <TableCell>
                          {receipt.aiConfidence ? (
                            <Badge variant={receipt.aiConfidence > 0.8 ? "default" : "secondary"}>
                              {(receipt.aiConfidence * 100).toFixed(0)}%
                            </Badge>
                          ) : "-"}
                        </TableCell>
                        <TableCell>{getStatusBadge(receipt.reviewStatus)}</TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="sm">
                            Review
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
