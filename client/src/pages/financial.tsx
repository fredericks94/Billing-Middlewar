import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
  ArrowRight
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

export default function Financial() {
  const [, setLocation] = useLocation();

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
