import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BridgeLogo } from "@/components/bridge-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { useEffect, useState, useRef } from "react";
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
  Check,
  Play,
  ChevronRight,
  Quote
} from "lucide-react";
import { SiXero } from "react-icons/si";

function AnimatedCounter({ target, suffix = "", duration = 2000 }: { target: number; suffix?: string; duration?: number }) {
  const [count, setCount] = useState(0);
  const [hasAnimated, setHasAnimated] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasAnimated) {
          setHasAnimated(true);
          let start = 0;
          const increment = target / (duration / 16);
          const timer = setInterval(() => {
            start += increment;
            if (start >= target) {
              setCount(target);
              clearInterval(timer);
            } else {
              setCount(Math.floor(start));
            }
          }, 16);
        }
      },
      { threshold: 0.5 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [target, duration, hasAnimated]);

  return <span ref={ref}>{count}{suffix}</span>;
}

function FeatureCard({ 
  icon, 
  title, 
  description,
  staggerClass = ""
}: { 
  icon: React.ReactNode; 
  title: string; 
  description: string;
  staggerClass?: string;
}) {
  return (
    <Card className={`group card-premium shadow-premium border-0 bg-card/50 backdrop-blur-sm animate-fade-in-up opacity-0 ${staggerClass}`}>
      <CardContent className="p-6">
        <div className="mb-4 inline-flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 group-hover:from-primary/30 group-hover:to-primary/10 transition-all duration-300">
          <div className="text-primary group-hover:scale-110 transition-transform duration-300">
            {icon}
          </div>
        </div>
        <h3 className="text-lg font-semibold mb-2 group-hover:text-primary transition-colors duration-300">{title}</h3>
        <p className="text-muted-foreground text-sm leading-relaxed">{description}</p>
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
  cta,
  staggerClass = ""
}: {
  name: string;
  price: string;
  description: string;
  features: string[];
  popular?: boolean;
  cta: string;
  staggerClass?: string;
}) {
  return (
    <Card className={`card-premium shadow-premium relative animate-fade-in-up opacity-0 ${staggerClass} ${popular ? 'border-primary border-2 scale-105' : 'border-0'}`}>
      {popular && (
        <div className="absolute -top-4 left-1/2 -translate-x-1/2">
          <Badge className="badge-gradient-primary px-4 py-1 text-sm font-medium shadow-lg">
            <Star className="h-3 w-3 mr-1 fill-current" />
            Most Popular
          </Badge>
        </div>
      )}
      <CardContent className="p-8">
        <h3 className="text-xl font-bold mb-1">{name}</h3>
        <p className="text-muted-foreground text-sm mb-6">{description}</p>
        <div className="mb-8">
          <span className="text-5xl font-bold text-gradient-primary">{price}</span>
          {price !== "Custom" && <span className="text-muted-foreground ml-1">/month</span>}
        </div>
        <ul className="space-y-4 mb-8">
          {features.map((feature, i) => (
            <li key={i} className="flex items-start gap-3 text-sm">
              <div className="flex-shrink-0 w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center mt-0.5">
                <Check className="h-3 w-3 text-primary" />
              </div>
              <span>{feature}</span>
            </li>
          ))}
        </ul>
        <Button 
          className={`w-full ${popular ? 'shadow-lg' : ''}`}
          variant={popular ? "default" : "outline"}
          size="lg"
          onClick={() => window.location.href = "/api/login"}
          data-testid={`button-pricing-${name.toLowerCase()}`}
        >
          {cta}
          <ChevronRight className="h-4 w-4 ml-1" />
        </Button>
      </CardContent>
    </Card>
  );
}

function StatCard({ value, suffix, label, icon }: { value: number; suffix: string; label: string; icon: React.ReactNode }) {
  return (
    <div className="text-center group">
      <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 mb-4 group-hover:from-primary/30 group-hover:to-primary/10 transition-all duration-300 group-hover:scale-110">
        {icon}
      </div>
      <div className="text-4xl font-bold text-gradient-primary mb-1">
        <AnimatedCounter target={value} suffix={suffix} />
      </div>
      <div className="text-sm text-muted-foreground font-medium">{label}</div>
    </div>
  );
}

function TestimonialCard({ quote, author, role, company, staggerClass = "" }: { quote: string; author: string; role: string; company: string; staggerClass?: string }) {
  return (
    <Card className={`card-premium shadow-premium border-0 bg-card/50 backdrop-blur-sm animate-fade-in-up opacity-0 ${staggerClass}`}>
      <CardContent className="p-6">
        <Quote className="h-8 w-8 text-primary/20 mb-4" />
        <p className="text-foreground mb-6 leading-relaxed">{quote}</p>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white font-semibold">
            {author.charAt(0)}
          </div>
          <div>
            <p className="font-semibold text-sm">{author}</p>
            <p className="text-xs text-muted-foreground">{role}, {company}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function FloatingOrb({ className, delay = 0 }: { className?: string; delay?: number }) {
  return (
    <div 
      className={`absolute rounded-full blur-3xl opacity-30 animate-pulse ${className}`}
      style={{ animationDelay: `${delay}ms`, animationDuration: '4s' }}
    />
  );
}

export default function LandingPage() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="min-h-screen bg-background overflow-hidden scroll-smooth">
      {/* Animated Background */}
      <div className="fixed inset-0 pointer-events-none">
        <FloatingOrb className="w-96 h-96 bg-primary/20 -top-48 -left-48" delay={0} />
        <FloatingOrb className="w-80 h-80 bg-accent/20 top-1/4 -right-40" delay={1000} />
        <FloatingOrb className="w-64 h-64 bg-primary/15 bottom-1/4 left-1/4" delay={2000} />
        <FloatingOrb className="w-72 h-72 bg-accent/15 -bottom-36 right-1/4" delay={500} />
      </div>

      {/* Navigation */}
      <nav className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${scrolled ? 'bg-background/90 backdrop-blur-xl shadow-lg border-b border-border/50' : 'bg-transparent'}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <BridgeLogo className="h-10" />
            <div className="hidden md:flex items-center gap-8">
              <a href="#features" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors" data-testid="link-nav-features">Features</a>
              <a href="#how-it-works" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors" data-testid="link-nav-how-it-works">How It Works</a>
              <a href="#pricing" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors" data-testid="link-nav-pricing">Pricing</a>
            </div>
            <div className="flex items-center gap-3">
              <ThemeToggle />
              <Button 
                variant="ghost" 
                onClick={() => window.location.href = "/api/login"}
                data-testid="button-login"
              >
                Log In
              </Button>
              <Button 
                onClick={() => window.location.href = "/api/login"}
                data-testid="button-get-started"
                className="shadow-lg hover:shadow-xl transition-shadow"
              >
                Get Started
                <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-32 pb-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-8 animate-fade-in-up opacity-0">
            <Sparkles className="h-4 w-4 text-primary animate-pulse" />
            <span className="text-sm font-medium text-primary">AI-Powered Invoice Processing</span>
          </div>
          
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6 animate-fade-in-up opacity-0 stagger-1" data-testid="text-hero-title">
            Stop Manually Processing
            <span className="block mt-2">
              <span className="text-gradient-premium">Vendor Invoices</span>
            </span>
          </h1>
          
          <p className="text-xl md:text-2xl text-muted-foreground max-w-3xl mx-auto mb-10 animate-fade-in-up opacity-0 stagger-2 leading-relaxed">
            Bridge automatically extracts data from vendor invoices in your inbox, 
            matches them to jobs, and syncs to <span className="font-semibold text-foreground">JobTread</span> and <span className="font-semibold text-foreground">Xero</span>.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16 animate-fade-in-up opacity-0 stagger-3">
            <Button 
              size="lg" 
              className="gap-2 text-lg px-8 py-6 shadow-xl button-premium hover:shadow-2xl transition-all duration-300 hover:scale-[1.02]"
              onClick={() => window.location.href = "/api/login"}
              data-testid="button-hero-cta"
            >
              Start Free Trial
              <ArrowRight className="h-5 w-5" />
            </Button>
            <Button 
              size="lg" 
              variant="outline" 
              className="gap-2 text-lg px-8 py-6 group backdrop-blur-sm"
              onClick={() => document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' })}
              data-testid="button-see-how"
            >
              <Play className="h-4 w-4 mr-1 group-hover:text-primary transition-colors" />
              Watch Demo
            </Button>
          </div>

          {/* Trust Badges */}
          <div className="flex flex-wrap items-center justify-center gap-6 mb-16 animate-fade-in-up opacity-0 stagger-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 text-success" />
              <span>No credit card required</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 text-success" />
              <span>14-day free trial</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 text-success" />
              <span>Cancel anytime</span>
            </div>
          </div>
          
          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 max-w-4xl mx-auto animate-fade-in-up opacity-0 stagger-5" data-testid="section-stats">
            <StatCard value={90} suffix="%" label="Time Saved" icon={<Clock className="h-6 w-6 text-primary" />} />
            <StatCard value={99} suffix="%" label="Accuracy" icon={<CheckCircle2 className="h-6 w-6 text-primary" />} />
            <StatCard value={500} suffix="+" label="Contractors" icon={<Users className="h-6 w-6 text-primary" />} />
            <StatCard value={2} suffix="M+" label="Processed Monthly" icon={<TrendingUp className="h-6 w-6 text-primary" />} />
          </div>
        </div>
      </section>

      {/* Dashboard Preview */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 relative animate-fade-in-up opacity-0 stagger-6">
        <div className="max-w-6xl mx-auto">
          <div className="relative rounded-2xl overflow-hidden shadow-2xl border border-border/50 bg-gradient-to-b from-slate-900 to-slate-800">
            <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-transparent to-transparent z-10 pointer-events-none" />
            <div className="aspect-[16/9] flex items-center justify-center p-12">
              <div className="text-center">
                <div className="inline-flex items-center justify-center w-24 h-24 rounded-3xl bg-gradient-to-br from-primary to-accent mb-8 shadow-2xl">
                  <FileText className="h-12 w-12 text-white" />
                </div>
                <h3 className="text-3xl font-bold text-white mb-3">Intelligent Dashboard</h3>
                <p className="text-slate-400 text-lg max-w-md">See invoices, approvals, and sync status at a glance with real-time AI processing</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Integration Logos */}
      <section className="py-12 px-4 sm:px-6 lg:px-8 border-y border-border/50 bg-muted/20 animate-fade-in-up opacity-0">
        <div className="max-w-7xl mx-auto">
          <p className="text-center text-sm text-muted-foreground mb-8 font-medium uppercase tracking-wider">Seamlessly integrates with</p>
          <div className="flex flex-wrap items-center justify-center gap-12">
            <div className="flex items-center gap-3 text-muted-foreground hover:text-foreground transition-colors group">
              <div className="w-12 h-12 rounded-xl bg-card flex items-center justify-center shadow-md group-hover:shadow-lg transition-shadow">
                <Mail className="h-6 w-6 text-[#0078D4]" />
              </div>
              <span className="font-semibold">Microsoft 365</span>
            </div>
            <div className="flex items-center gap-3 text-muted-foreground hover:text-foreground transition-colors group">
              <div className="w-12 h-12 rounded-xl bg-card flex items-center justify-center shadow-md group-hover:shadow-lg transition-shadow">
                <Building2 className="h-6 w-6 text-primary" />
              </div>
              <span className="font-semibold">JobTread</span>
            </div>
            <div className="flex items-center gap-3 text-muted-foreground hover:text-foreground transition-colors group">
              <div className="w-12 h-12 rounded-xl bg-card flex items-center justify-center shadow-md group-hover:shadow-lg transition-shadow">
                <SiXero className="h-6 w-6 text-[#13B5EA]" />
              </div>
              <span className="font-semibold">Xero</span>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-24 px-4 sm:px-6 lg:px-8" data-testid="section-features">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16 animate-fade-in-up opacity-0">
            <Badge className="mb-4 badge-gradient-primary">Features</Badge>
            <h2 className="text-4xl md:text-5xl font-bold mb-6" data-testid="text-features-title">
              Everything You Need to
              <span className="block text-gradient-premium">Automate Invoice Processing</span>
            </h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              From email ingestion to accounting sync, Bridge handles the entire workflow
            </p>
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            <FeatureCard
              icon={<Mail className="h-6 w-6" />}
              title="Email Integration"
              description="Connect your Microsoft 365 inbox and automatically capture vendor invoices as they arrive"
              staggerClass="stagger-1"
            />
            <FeatureCard
              icon={<Sparkles className="h-6 w-6" />}
              title="AI Data Extraction"
              description="GPT-4 Vision reads your invoices and extracts vendor, amounts, line items, and job references"
              staggerClass="stagger-2"
            />
            <FeatureCard
              icon={<Building2 className="h-6 w-6" />}
              title="Job Matching"
              description="Automatically matches invoices to your jobs based on addresses, PO numbers, and references"
              staggerClass="stagger-3"
            />
            <FeatureCard
              icon={<CheckCircle2 className="h-6 w-6" />}
              title="Review & Approve"
              description="Quick review queue lets you approve, edit, or reject invoices before syncing"
              staggerClass="stagger-4"
            />
            <FeatureCard
              icon={<Zap className="h-6 w-6" />}
              title="JobTread Sync"
              description="Push approved bills directly to JobTread as vendor bills with full line item detail"
              staggerClass="stagger-5"
            />
            <FeatureCard
              icon={<SiXero className="h-6 w-6" />}
              title="Xero Integration"
              description="Sync bills to Xero for seamless accounting with correct GST and chart of accounts"
              staggerClass="stagger-6"
            />
            <FeatureCard
              icon={<Shield className="h-6 w-6" />}
              title="Duplicate Detection"
              description="Intelligent detection prevents the same invoice from being processed twice"
              staggerClass="stagger-7"
            />
            <FeatureCard
              icon={<BarChart3 className="h-6 w-6" />}
              title="Reports & Insights"
              description="Track processing stats, aging invoices, and vendor spending patterns"
              staggerClass="stagger-8"
            />
            <FeatureCard
              icon={<Users className="h-6 w-6" />}
              title="Team Collaboration"
              description="Multi-user support with approval workflows and audit logging"
              staggerClass="stagger-9"
            />
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-24 px-4 sm:px-6 lg:px-8 bg-muted/30 relative" data-testid="section-how-it-works">
        <div className="max-w-7xl mx-auto relative z-10">
          <div className="text-center mb-16 animate-fade-in-up opacity-0">
            <Badge className="mb-4 badge-gradient-accent">How It Works</Badge>
            <h2 className="text-4xl md:text-5xl font-bold mb-6" data-testid="text-how-it-works-title">
              Three Steps to
              <span className="block text-gradient-premium">Automated Invoicing</span>
            </h2>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8 relative">
            {/* Connection Lines */}
            <div className="hidden md:block absolute top-20 left-1/3 right-1/3 h-0.5 bg-gradient-to-r from-primary via-accent to-primary opacity-30" />
            
            <div className="text-center group">
              <div className="relative inline-block mb-8">
                <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center text-3xl font-bold text-white shadow-xl group-hover:shadow-2xl transition-all duration-300 group-hover:scale-110">
                  1
                </div>
                <div className="absolute -inset-2 bg-primary/20 rounded-3xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              </div>
              <h3 className="text-xl font-bold mb-3">Connect Your Accounts</h3>
              <p className="text-muted-foreground leading-relaxed">
                Link your Microsoft 365 email, JobTread, and Xero accounts in minutes with secure OAuth
              </p>
            </div>
            
            <div className="text-center group">
              <div className="relative inline-block mb-8">
                <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-accent to-accent/70 flex items-center justify-center text-3xl font-bold text-white shadow-xl group-hover:shadow-2xl transition-all duration-300 group-hover:scale-110">
                  2
                </div>
                <div className="absolute -inset-2 bg-accent/20 rounded-3xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              </div>
              <h3 className="text-xl font-bold mb-3">AI Processes Invoices</h3>
              <p className="text-muted-foreground leading-relaxed">
                Invoices are automatically read with GPT-4 Vision, extracted, and matched to your jobs
              </p>
            </div>
            
            <div className="text-center group">
              <div className="relative inline-block mb-8">
                <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-success to-success/70 flex items-center justify-center text-3xl font-bold text-white shadow-xl group-hover:shadow-2xl transition-all duration-300 group-hover:scale-110">
                  3
                </div>
                <div className="absolute -inset-2 bg-success/20 rounded-3xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              </div>
              <h3 className="text-xl font-bold mb-3">Review & Sync</h3>
              <p className="text-muted-foreground leading-relaxed">
                Approve invoices with one click and they sync to JobTread and Xero automatically
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16 animate-fade-in-up opacity-0">
            <Badge className="mb-4">Testimonials</Badge>
            <h2 className="text-4xl md:text-5xl font-bold mb-6">
              Trusted by Contractors
              <span className="block text-gradient-premium">Across Australia</span>
            </h2>
          </div>
          
          <div className="grid md:grid-cols-3 gap-6">
            <TestimonialCard
              quote="Bridge has completely transformed how we handle vendor bills. What used to take hours now happens automatically."
              author="Michael Chen"
              role="Operations Manager"
              company="Premier Plastering"
              staggerClass="stagger-1"
            />
            <TestimonialCard
              quote="The AI accuracy is incredible. It catches details I would have missed and the JobTread sync is seamless."
              author="Sarah Williams"
              role="Owner"
              company="Williams Construction"
              staggerClass="stagger-2"
            />
            <TestimonialCard
              quote="Finally, a solution that actually works. Our accounts team loves it and we've eliminated data entry errors."
              author="James Thompson"
              role="CFO"
              company="Thompson Builders"
              staggerClass="stagger-3"
            />
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-24 px-4 sm:px-6 lg:px-8 bg-muted/30" data-testid="section-pricing">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16 animate-fade-in-up opacity-0">
            <Badge className="mb-4 badge-gradient-primary">Pricing</Badge>
            <h2 className="text-4xl md:text-5xl font-bold mb-6" data-testid="text-pricing-title">
              Simple, Transparent
              <span className="block text-gradient-premium">Pricing</span>
            </h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Start free, upgrade when you're ready. No hidden fees.
            </p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto items-start">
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
              staggerClass="stagger-1"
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
              staggerClass="stagger-2"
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
              staggerClass="stagger-3"
            />
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-accent/5 to-primary/5" />
        <div className="max-w-4xl mx-auto text-center relative z-10">
          <h2 className="text-4xl md:text-5xl font-bold mb-6 animate-fade-in-up opacity-0">
            Ready to Automate Your
            <span className="block text-gradient-premium">Invoice Processing?</span>
          </h2>
          <p className="text-xl text-muted-foreground mb-10 max-w-2xl mx-auto animate-fade-in-up opacity-0 stagger-1">
            Join hundreds of contractors saving hours every week with Bridge. 
            Start your free trial today.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-8 animate-fade-in-up opacity-0 stagger-2">
            <Button 
              size="lg" 
              className="gap-2 text-lg px-10 py-6 shadow-xl button-premium hover:shadow-2xl transition-all duration-300 hover:scale-[1.02]"
              onClick={() => window.location.href = "/api/login"}
              data-testid="button-cta-trial"
            >
              Start Your Free Trial
              <ArrowRight className="h-5 w-5" />
            </Button>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-6 animate-fade-in-up opacity-0 stagger-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
              <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
              <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
              <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
              <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
              <span className="ml-1">5.0 from 50+ reviews</span>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 px-4 sm:px-6 lg:px-8 border-t border-border bg-card/50">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <BridgeLogo className="h-8" />
            <p className="text-sm text-muted-foreground">
              © {new Date().getFullYear()} Bridge by DPS Plastering. All rights reserved.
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
