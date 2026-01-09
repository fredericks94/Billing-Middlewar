import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { 
  Receipt,
  CreditCard,
  FileCheck,
  FileText,
  PiggyBank,
  Clock,
  Mail,
  TrendingUp,
  DollarSign,
  ArrowRight,
  RefreshCw,
  TrendingDown,
  BarChart3
} from "lucide-react";

const container = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } }
};

const item = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" } }
};

const financialSections = [
  { 
    id: "vendor-bills", 
    label: "Vendor Bills", 
    description: "Review and approve vendor invoices",
    icon: Receipt, 
    path: "/financial/vendor-bills" 
  },
  { 
    id: "vendor-payments", 
    label: "Vendor Payments", 
    description: "Manage payments to vendors and subcontractors",
    icon: CreditCard, 
    path: "/financial/vendor-payments" 
  },
  { 
    id: "client-invoicing", 
    label: "Client Invoicing", 
    description: "Create and send invoices to clients",
    icon: FileCheck, 
    path: "/financial/client-invoicing" 
  },
  { 
    id: "receipts", 
    label: "Receipts", 
    description: "Upload and process receipts",
    icon: FileText, 
    path: "/financial/receipts" 
  },
  { 
    id: "charge-out-calculator", 
    label: "Charge Out Rate Calculator", 
    description: "Calculate employee charge out rates and margins",
    icon: PiggyBank, 
    path: "/financial/charge-out-calculator" 
  },
  { 
    id: "invoice-aging", 
    label: "Invoice Aging", 
    description: "Track overdue invoices and receivables",
    icon: Clock, 
    path: "/financial/invoice-aging" 
  },
  { 
    id: "inbox", 
    label: "Email Inbox", 
    description: "Process financial emails and attachments",
    icon: Mail, 
    path: "/financial/inbox" 
  },
];

interface PnLSnapshot {
  id: number;
  reportName: string;
  fromDate: string;
  toDate: string;
  totalRevenue: number;
  totalExpenses: number;
  grossProfit: number;
  netProfit: number;
  operatingExpenses: number;
  createdAt: string;
}

function formatCurrency(value: number): string {
  const formatted = new Intl.NumberFormat('en-AU', {
    style: 'currency',
    currency: 'AUD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.abs(value));
  return value < 0 ? `-${formatted}` : formatted;
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-AU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function Financial() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const { data: pnlData, isLoading: pnlLoading } = useQuery<{ snapshot: PnLSnapshot | null }>({
    queryKey: ['/api/xero/profit-loss/latest'],
  });

  const importPnlMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest('POST', '/api/xero/profit-loss/import');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/xero/profit-loss/latest'] });
      toast({
        title: "P&L Imported",
        description: "Profit & Loss report has been imported from Xero.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Import Failed",
        description: error.message || "Failed to import P&L report from Xero.",
        variant: "destructive",
      });
    },
  });

  const pnlSnapshot = pnlData?.snapshot;

  return (
    <div className="jt-page gradient-mesh">
      <div className="jt-page-header">
        <div>
          <h1 className="jt-page-title">Financial Hub</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage vendor bills, payments, and client invoicing
          </p>
        </div>
        <Button className="neon-glow" data-testid="button-financial-overview">
          <TrendingUp className="h-4 w-4 mr-2" />
          Financial Overview
        </Button>
      </div>

      <div className="jt-page-content p-6 lg:p-8">
        <div className="glass-panel rounded-md p-5 mb-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-md bg-primary/10">
              <DollarSign className="h-5 w-5 text-primary" />
            </div>
            <span className="jt-section-header">Quick Summary</span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div className="jt-stat">
              <span className="jt-stat-value text-foreground">$42,580</span>
              <span className="jt-stat-label">Outstanding Bills</span>
            </div>
            <div className="jt-stat">
              <span className="jt-stat-value text-foreground">$128,450</span>
              <span className="jt-stat-label">Pending Invoices</span>
            </div>
            <div className="jt-stat">
              <span className="jt-stat-value text-foreground">12</span>
              <span className="jt-stat-label">Awaiting Approval</span>
            </div>
            <div className="jt-stat">
              <span className="jt-stat-value text-foreground">$15,200</span>
              <span className="jt-stat-label">Due This Week</span>
            </div>
          </div>
        </div>

        <div className="glass-panel rounded-md p-5 mb-8">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-md bg-primary/10">
                <BarChart3 className="h-5 w-5 text-primary" />
              </div>
              <div>
                <span className="jt-section-header">Xero Profit & Loss</span>
                {pnlSnapshot && (
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {formatDate(pnlSnapshot.fromDate)} - {formatDate(pnlSnapshot.toDate)}
                  </p>
                )}
              </div>
            </div>
            <Button 
              size="sm"
              variant="outline"
              onClick={() => importPnlMutation.mutate()}
              disabled={importPnlMutation.isPending}
              data-testid="button-import-pnl"
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${importPnlMutation.isPending ? 'animate-spin' : ''}`} />
              {importPnlMutation.isPending ? 'Importing...' : 'Import from Xero'}
            </Button>
          </div>
          
          {pnlLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-6">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="jt-stat">
                  <Skeleton className="h-8 w-24 mb-2" />
                  <Skeleton className="h-4 w-20" />
                </div>
              ))}
            </div>
          ) : pnlSnapshot ? (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-6">
              <div className="jt-stat">
                <span className="jt-stat-value text-green-600 dark:text-green-400">
                  {formatCurrency(pnlSnapshot.totalRevenue)}
                </span>
                <span className="jt-stat-label">Total Revenue</span>
              </div>
              <div className="jt-stat">
                <span className="jt-stat-value text-foreground">
                  {formatCurrency(pnlSnapshot.grossProfit)}
                </span>
                <span className="jt-stat-label">Gross Profit</span>
              </div>
              <div className="jt-stat">
                <span className="jt-stat-value text-orange-600 dark:text-orange-400">
                  {formatCurrency(pnlSnapshot.operatingExpenses)}
                </span>
                <span className="jt-stat-label">Operating Expenses</span>
              </div>
              <div className="jt-stat">
                <span className="jt-stat-value text-red-600 dark:text-red-400">
                  {formatCurrency(pnlSnapshot.totalExpenses)}
                </span>
                <span className="jt-stat-label">Total Expenses</span>
              </div>
              <div className="jt-stat">
                <div className="flex items-center gap-1.5">
                  {pnlSnapshot.netProfit >= 0 ? (
                    <TrendingUp className="h-4 w-4 text-green-600 dark:text-green-400" />
                  ) : (
                    <TrendingDown className="h-4 w-4 text-red-600 dark:text-red-400" />
                  )}
                  <span className={`jt-stat-value ${pnlSnapshot.netProfit >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                    {formatCurrency(pnlSnapshot.netProfit)}
                  </span>
                </div>
                <span className="jt-stat-label">Net Profit</span>
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <BarChart3 className="h-10 w-10 mx-auto mb-3 opacity-50" />
              <p className="text-sm">No P&L data available</p>
              <p className="text-xs mt-1">Connect to Xero and import your Profit & Loss report</p>
            </div>
          )}
        </div>

        <div className="mb-5">
          <span className="jt-section-header">Financial Modules</span>
        </div>

        <motion.div 
          className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          variants={container}
          initial="hidden"
          animate="visible"
        >
          {financialSections.map((section) => {
            const Icon = section.icon;
            return (
              <motion.div key={section.id} variants={item}>
                <Card 
                  className="premium-card hover:neon-border cursor-pointer group h-full"
                  onClick={() => setLocation(section.path)}
                  data-testid={`card-financial-${section.id}`}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-md bg-primary/10 group-hover:bg-primary/20 transition-colors">
                          <Icon className="h-5 w-5 text-primary" />
                        </div>
                        <CardTitle className="text-base font-semibold">{section.label}</CardTitle>
                      </div>
                      <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="text-sm">{section.description}</CardDescription>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </motion.div>
      </div>
    </div>
  );
}
