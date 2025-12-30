import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BridgeLogo } from "@/components/bridge-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  Mail,
  FileText,
  CheckCircle2,
  Zap,
  Shield,
  BarChart3,
  ArrowRight,
  Star,
  Building2,
  Users,
  Clock,
  TrendingUp,
  Sparkles,
  Check
} from "lucide-react";
import { SiXero } from "react-icons/si";

function FeatureCard({ 
  icon, 
  title, 
  description 
}: { 
  icon: React.ReactNode; 
  title: string; 
  description: string;
}) {
  return (
    <Card className="shadow-premium border-0 bg-card/50 backdrop-blur-sm">
      <CardContent className="p-6">
        <div className="mb-4 inline-flex items-center justify-center w-12 h-12 rounded-lg bg-primary/10">
          {icon}
        </div>
        <h3 className="text-lg font-semibold mb-2">{title}</h3>
        <p className="text-muted-foreground text-sm">{description}</p>
      </CardContent>
    </Card>
  );
}

function PricingCard({
  name,
  price,
  description,
  features,
  popular,
  cta
}: {
  name: string;
  price: string;
  description: string;
  features: string[];
  popular?: boolean;
  cta: string;
}) {
  return (
    <Card className={`shadow-premium relative ${popular ? 'border-primary border-2' : 'border-0'}`}>
      {popular && (
        <Badge className="absolute -top-3 left-1/2 -translate-x-1/2 badge-gradient-primary">
          Most Popular
        </Badge>
      )}
      <CardContent className="p-6">
        <h3 className="text-xl font-bold mb-1">{name}</h3>
        <p className="text-muted-foreground text-sm mb-4">{description}</p>
        <div className="mb-6">
          <span className="text-4xl font-bold">{price}</span>
          {price !== "Custom" && <span className="text-muted-foreground">/month</span>}
        </div>
        <ul className="space-y-3 mb-6">
          {features.map((feature, i) => (
            <li key={i} className="flex items-start gap-2 text-sm">
              <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
        <Button 
          className="w-full" 
          variant={popular ? "default" : "outline"}
          onClick={() => window.location.href = "/api/login"}
          data-testid={`button-pricing-${name.toLowerCase()}`}
        >
          {cta}
        </Button>
      </CardContent>
    </Card>
  );
}

function StatCard({ value, label, icon }: { value: string; label: string; icon: React.ReactNode }) {
  return (
    <div className="text-center">
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 mb-3">
        {icon}
      </div>
      <div className="text-3xl font-bold text-gradient-primary mb-1">{value}</div>
      <div className="text-sm text-muted-foreground">{label}</div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-background to-muted/20">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-lg border-b border-border/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <BridgeLogo className="h-10" />
            <div className="hidden md:flex items-center gap-8">
              <a href="#features" className="text-sm text-muted-foreground hover:text-foreground transition-colors" data-testid="link-nav-features">Features</a>
              <a href="#pricing" className="text-sm text-muted-foreground hover:text-foreground transition-colors" data-testid="link-nav-pricing">Pricing</a>
              <a href="#how-it-works" className="text-sm text-muted-foreground hover:text-foreground transition-colors" data-testid="link-nav-how-it-works">How It Works</a>
            </div>
            <div className="flex items-center gap-3">
              <ThemeToggle />
              <Button 
                variant="outline" 
                onClick={() => window.location.href = "/api/login"}
                data-testid="button-login"
              >
                Log In
              </Button>
              <Button 
                onClick={() => window.location.href = "/api/login"}
                data-testid="button-get-started"
              >
                Get Started
              </Button>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto text-center">
          <Badge className="mb-6 badge-gradient-primary">
            <Sparkles className="h-3 w-3 mr-1" />
            AI-Powered Invoice Processing
          </Badge>
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-6" data-testid="text-hero-title">
            Stop Manually Processing
            <span className="text-gradient-primary block">Vendor Invoices</span>
          </h1>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto mb-8">
            Bridge automatically extracts data from vendor invoices in your inbox, 
            matches them to jobs, and syncs to JobTread and Xero. 
            Save hours every week on data entry.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            <Button 
              size="lg" 
              className="gap-2 text-lg px-8"
              onClick={() => window.location.href = "/api/login"}
              data-testid="button-hero-cta"
            >
              Start Free Trial
              <ArrowRight className="h-5 w-5" />
            </Button>
            <Button 
              size="lg" 
              variant="outline" 
              className="gap-2 text-lg px-8"
              onClick={() => document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' })}
              data-testid="button-see-how"
            >
              See How It Works
            </Button>
          </div>
          
          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 max-w-4xl mx-auto" data-testid="section-stats">
            <StatCard value="90%" label="Time Saved" icon={<Clock className="h-5 w-5 text-primary" />} />
            <StatCard value="99%" label="Accuracy" icon={<CheckCircle2 className="h-5 w-5 text-primary" />} />
            <StatCard value="500+" label="Contractors" icon={<Users className="h-5 w-5 text-primary" />} />
            <StatCard value="$2M+" label="Processed Monthly" icon={<TrendingUp className="h-5 w-5 text-primary" />} />
          </div>
        </div>
      </section>

      {/* Screenshot/Demo Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-muted/30">
        <div className="max-w-7xl mx-auto">
          <div className="relative rounded-2xl overflow-hidden shadow-2xl border border-border/50 bg-background">
            <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent z-10 pointer-events-none" />
            <div className="aspect-[16/9] bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center">
              <div className="text-center p-8">
                <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-primary/20 mb-6">
                  <FileText className="h-10 w-10 text-primary" />
                </div>
                <h3 className="text-2xl font-bold text-white mb-2">Dashboard Preview</h3>
                <p className="text-slate-400">See your invoices, approvals, and sync status at a glance</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 px-4 sm:px-6 lg:px-8" data-testid="section-features">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <Badge className="mb-4">Features</Badge>
            <h2 className="text-3xl md:text-4xl font-bold mb-4" data-testid="text-features-title">
              Everything You Need to Automate Invoice Processing
            </h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              From email ingestion to accounting sync, Bridge handles the entire workflow
            </p>
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            <FeatureCard
              icon={<Mail className="h-6 w-6 text-primary" />}
              title="Email Integration"
              description="Connect your Microsoft 365 inbox and automatically capture vendor invoices as they arrive"
            />
            <FeatureCard
              icon={<Sparkles className="h-6 w-6 text-primary" />}
              title="AI Data Extraction"
              description="GPT-4 Vision reads your invoices and extracts vendor, amounts, line items, and job references"
            />
            <FeatureCard
              icon={<Building2 className="h-6 w-6 text-primary" />}
              title="Job Matching"
              description="Automatically matches invoices to your jobs based on addresses, PO numbers, and references"
            />
            <FeatureCard
              icon={<CheckCircle2 className="h-6 w-6 text-primary" />}
              title="Review & Approve"
              description="Quick review queue lets you approve, edit, or reject invoices before syncing"
            />
            <FeatureCard
              icon={<Zap className="h-6 w-6 text-primary" />}
              title="JobTread Sync"
              description="Push approved bills directly to JobTread as vendor bills with full line item detail"
            />
            <FeatureCard
              icon={<SiXero className="h-6 w-6 text-primary" />}
              title="Xero Integration"
              description="Sync bills to Xero for seamless accounting with correct GST and chart of accounts"
            />
            <FeatureCard
              icon={<Shield className="h-6 w-6 text-primary" />}
              title="Duplicate Detection"
              description="Intelligent detection prevents the same invoice from being processed twice"
            />
            <FeatureCard
              icon={<BarChart3 className="h-6 w-6 text-primary" />}
              title="Reports & Insights"
              description="Track processing stats, aging invoices, and vendor spending patterns"
            />
            <FeatureCard
              icon={<Users className="h-6 w-6 text-primary" />}
              title="Team Collaboration"
              description="Multi-user support with approval workflows and audit logging"
            />
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-20 px-4 sm:px-6 lg:px-8 bg-muted/30" data-testid="section-how-it-works">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <Badge className="mb-4">How It Works</Badge>
            <h2 className="text-3xl md:text-4xl font-bold mb-4" data-testid="text-how-it-works-title">
              Three Steps to Automated Invoicing
            </h2>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8">
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary text-primary-foreground text-2xl font-bold mb-6">
                1
              </div>
              <h3 className="text-xl font-semibold mb-3">Connect Your Accounts</h3>
              <p className="text-muted-foreground">
                Link your Microsoft 365 email, JobTread, and Xero accounts in minutes
              </p>
            </div>
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary text-primary-foreground text-2xl font-bold mb-6">
                2
              </div>
              <h3 className="text-xl font-semibold mb-3">AI Processes Invoices</h3>
              <p className="text-muted-foreground">
                Invoices are automatically read, extracted, and matched to your jobs
              </p>
            </div>
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary text-primary-foreground text-2xl font-bold mb-6">
                3
              </div>
              <h3 className="text-xl font-semibold mb-3">Review & Sync</h3>
              <p className="text-muted-foreground">
                Approve invoices and they sync to JobTread and Xero automatically
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-20 px-4 sm:px-6 lg:px-8" data-testid="section-pricing">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <Badge className="mb-4">Pricing</Badge>
            <h2 className="text-3xl md:text-4xl font-bold mb-4" data-testid="text-pricing-title">
              Simple, Transparent Pricing
            </h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              Start free, upgrade when you're ready
            </p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            <PricingCard
              name="Starter"
              price="$49"
              description="Perfect for small contractors"
              features={[
                "Up to 100 invoices/month",
                "1 email account",
                "JobTread integration",
                "Basic reports",
                "Email support"
              ]}
              cta="Start Free Trial"
            />
            <PricingCard
              name="Professional"
              price="$149"
              description="For growing businesses"
              features={[
                "Up to 500 invoices/month",
                "3 email accounts",
                "JobTread + Xero integration",
                "Advanced reports",
                "Duplicate detection",
                "Priority support"
              ]}
              popular
              cta="Start Free Trial"
            />
            <PricingCard
              name="Enterprise"
              price="Custom"
              description="For large operations"
              features={[
                "Unlimited invoices",
                "Unlimited email accounts",
                "All integrations",
                "Custom workflows",
                "API access",
                "Dedicated support"
              ]}
              cta="Contact Sales"
            />
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-primary/5">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Ready to Automate Your Invoice Processing?
          </h2>
          <p className="text-muted-foreground text-lg mb-8">
            Join hundreds of contractors saving hours every week with Bridge
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button 
              size="lg" 
              className="gap-2 text-lg px-8"
              onClick={() => window.location.href = "/api/login"}
              data-testid="button-cta-trial"
            >
              Start Your Free Trial
              <ArrowRight className="h-5 w-5" />
            </Button>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
              <span>No credit card required</span>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 px-4 sm:px-6 lg:px-8 border-t border-border">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <BridgeLogo className="h-8" />
            <p className="text-sm text-muted-foreground">
              © {new Date().getFullYear()} Bridge. All rights reserved.
            </p>
            <div className="flex items-center gap-6">
              <a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors" data-testid="link-privacy">Privacy</a>
              <a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors" data-testid="link-terms">Terms</a>
              <a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors" data-testid="link-support">Support</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
