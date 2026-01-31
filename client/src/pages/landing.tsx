import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/theme-toggle";
import { motion } from "framer-motion";
import {
  Brain,
  Shield,
  BarChart3,
  ArrowRight,
  Users,
  Clock,
  TrendingUp,
  Check,
  ChevronRight,
  FileText,
  Calculator,
  CheckCircle2,
  Building2,
  Zap
} from "lucide-react";
import crewIqLogo from "@assets/e95ed742-c511-482f-bd02-8218fd103ecc_1767152987539.png";

const fadeInUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } }
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.1
    }
  }
};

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
    <motion.div variants={fadeInUp}>
      <Card className="h-full border border-zinc-800 bg-zinc-900/50 backdrop-blur-sm hover:bg-zinc-900 transition-colors duration-200">
        <CardContent className="p-6">
          <div className="mb-4 inline-flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10 text-primary">
            {icon}
          </div>
          <h3 className="text-lg font-semibold mb-2 text-white">{title}</h3>
          <p className="text-zinc-400 text-sm leading-relaxed">{description}</p>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function StatCard({ value, label, icon }: { value: string; label: string; icon: React.ReactNode }) {
  return (
    <motion.div variants={fadeInUp} className="text-center">
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary/10 mb-3">
        {icon}
      </div>
      <div className="text-3xl font-bold text-white mb-1">{value}</div>
      <div className="text-sm text-zinc-400">{label}</div>
    </motion.div>
  );
}

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-zinc-950 overflow-hidden scroll-smooth">
      <nav className="fixed top-0 left-0 right-0 z-50 bg-zinc-950/80 backdrop-blur-md border-b border-zinc-800" style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4 }}
            >
              <img 
                src={crewIqLogo} 
                alt="CrewIQ" 
                className="h-8 w-auto" 
                data-testid="img-logo"
              />
            </motion.div>
            <div className="hidden md:flex items-center gap-8">
              <a href="#features" className="text-sm font-medium text-zinc-400 hover:text-white transition-colors" data-testid="link-nav-features">Features</a>
              <a href="#how-it-works" className="text-sm font-medium text-zinc-400 hover:text-white transition-colors" data-testid="link-nav-how-it-works">How It Works</a>
              <a href="#pricing" className="text-sm font-medium text-zinc-400 hover:text-white transition-colors" data-testid="link-nav-pricing">Pricing</a>
              <a href="#benefits" className="text-sm font-medium text-zinc-400 hover:text-white transition-colors" data-testid="link-nav-benefits">Benefits</a>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <ThemeToggle />
              <Button 
                variant="ghost" 
                size="sm"
                className="hidden sm:inline-flex"
                onClick={() => window.location.href = "/login"}
                data-testid="button-login"
              >
                Log In
              </Button>
              <Button 
                size="sm"
                className="text-xs sm:text-sm px-3 sm:px-4"
                onClick={() => window.location.href = "/login"}
                data-testid="button-get-started"
              >
                <span className="sm:hidden">Login</span>
                <span className="hidden sm:inline">Get Started</span>
                <ArrowRight className="h-3 w-3 sm:h-4 sm:w-4 ml-1" />
              </Button>
            </div>
          </div>
        </div>
      </nav>

      <section className="relative pt-32 pb-24 px-4 sm:px-6 lg:px-8" style={{ paddingTop: 'calc(8rem + env(safe-area-inset-top, 0px))' }}>
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[600px] bg-primary/5 rounded-full blur-3xl" />
        </div>
        
        <div className="max-w-5xl mx-auto text-center relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="mb-8"
          >
            <img 
              src={crewIqLogo} 
              alt="CrewIQ Logo" 
              className="h-16 md:h-20 w-auto mx-auto mb-8"
              data-testid="img-hero-logo"
            />
          </motion.div>
          
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-8"
          >
            <Zap className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium text-white">AI-Powered Construction Management</span>
          </motion.div>
          
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="text-4xl md:text-6xl lg:text-7xl font-bold tracking-tight mb-6 text-white"
            data-testid="text-hero-title"
          >
            Smart Construction.
            <span className="block mt-2 text-primary">Powered by AI.</span>
          </motion.h1>
          
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="text-lg md:text-xl text-zinc-400 max-w-2xl mx-auto mb-10 leading-relaxed"
          >
            The complete construction management platform that automates workflows, 
            streamlines operations, and delivers insights that drive profitability.
          </motion.p>
          
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.4 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12"
          >
            <Button 
              size="lg" 
              className="gap-2 text-base px-8"
              onClick={() => window.location.href = "/register"}
              data-testid="button-hero-cta"
            >
              Start Free Trial
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button 
              size="lg" 
              variant="outline" 
              className="gap-2 text-base px-8"
              onClick={() => document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' })}
              data-testid="button-learn-more"
            >
              Learn More
              <ChevronRight className="h-4 w-4" />
            </Button>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.5 }}
            className="flex flex-wrap items-center justify-center gap-6 mb-16"
          >
            <div className="flex items-center gap-2 text-sm text-zinc-400">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              <span>No credit card required</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-zinc-400">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              <span>14-day free trial</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-zinc-400">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              <span>Cancel anytime</span>
            </div>
          </motion.div>
          
          <motion.div 
            variants={staggerContainer}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="grid grid-cols-2 md:grid-cols-4 gap-8 max-w-3xl mx-auto"
            data-testid="section-stats"
          >
            <StatCard value="90%" label="Time Saved" icon={<Clock className="h-5 w-5 text-primary" />} />
            <StatCard value="99%" label="Accuracy" icon={<CheckCircle2 className="h-5 w-5 text-primary" />} />
            <StatCard value="500+" label="Contractors" icon={<Users className="h-5 w-5 text-primary" />} />
            <StatCard value="2M+" label="Documents" icon={<TrendingUp className="h-5 w-5 text-primary" />} />
          </motion.div>
        </div>
      </section>

      <section id="features" className="py-24 px-4 sm:px-6 lg:px-8 bg-muted/30" data-testid="section-features">
        <div className="max-w-7xl mx-auto">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <Badge variant="secondary" className="mb-4">Features</Badge>
            <h2 className="text-3xl md:text-4xl font-bold mb-4 text-white" data-testid="text-features-title">
              Everything You Need to Build Smarter
            </h2>
            <p className="text-lg text-zinc-400 max-w-2xl mx-auto">
              A complete suite of tools designed for modern construction companies
            </p>
          </motion.div>
          
          <motion.div 
            variants={staggerContainer}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="grid md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            <FeatureCard
              icon={<Brain className="h-5 w-5" />}
              title="AI-Powered Insights"
              description="Machine learning algorithms analyze your data to predict costs, optimize schedules, and identify risks before they become problems."
            />
            <FeatureCard
              icon={<FileText className="h-5 w-5" />}
              title="Document Processing"
              description="Automatically extract data from invoices, purchase orders, and quotes. No more manual data entry."
            />
            <FeatureCard
              icon={<Calculator className="h-5 w-5" />}
              title="Smart Estimating"
              description="Build accurate quotes faster with intelligent parameters, material catalogs, and historical data analysis."
            />
            <FeatureCard
              icon={<Users className="h-5 w-5" />}
              title="Workforce Management"
              description="Track time, manage schedules, and streamline payroll with integrated timekeeping and crew assignments."
            />
            <FeatureCard
              icon={<Shield className="h-5 w-5" />}
              title="Safety & Compliance"
              description="Digital SWMS, safety checklists, and compliance tracking to keep your sites safe and certified."
            />
            <FeatureCard
              icon={<BarChart3 className="h-5 w-5" />}
              title="Real-time Reporting"
              description="Live dashboards and customizable reports give you complete visibility into project performance and profitability."
            />
          </motion.div>
        </div>
      </section>

      <section id="how-it-works" className="py-24 px-4 sm:px-6 lg:px-8" data-testid="section-how-it-works">
        <div className="max-w-5xl mx-auto">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <Badge variant="secondary" className="mb-4">How It Works</Badge>
            <h2 className="text-3xl md:text-4xl font-bold mb-4 text-white" data-testid="text-how-it-works-title">
              Three Steps to Construction Excellence
            </h2>
          </motion.div>
          
          <div className="grid md:grid-cols-3 gap-8 relative">
            <div className="hidden md:block absolute top-16 left-[20%] right-[20%] h-px bg-border" />
            
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="text-center"
            >
              <div className="relative inline-block mb-6">
                <div className="w-16 h-16 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center text-2xl font-bold">
                  1
                </div>
              </div>
              <h3 className="text-lg font-semibold mb-2 text-white">Connect Your Systems</h3>
              <p className="text-zinc-400 text-sm">
                Integrate with Xero, Microsoft 365, and other tools you already use
              </p>
            </motion.div>
            
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
              className="text-center"
            >
              <div className="relative inline-block mb-6">
                <div className="w-16 h-16 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center text-2xl font-bold">
                  2
                </div>
              </div>
              <h3 className="text-lg font-semibold mb-2 text-white">AI Does the Work</h3>
              <p className="text-zinc-400 text-sm">
                Our AI processes documents, matches data, and automates repetitive tasks
              </p>
            </motion.div>
            
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.3 }}
              className="text-center"
            >
              <div className="relative inline-block mb-6">
                <div className="w-16 h-16 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center text-2xl font-bold">
                  3
                </div>
              </div>
              <h3 className="text-lg font-semibold mb-2 text-white">Grow Your Business</h3>
              <p className="text-zinc-400 text-sm">
                Focus on what matters while CrewIQ handles the admin and keeps you profitable
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      <section id="pricing" className="py-24 px-4 sm:px-6 lg:px-8 bg-muted/30">
        <div className="max-w-5xl mx-auto">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <Badge variant="secondary" className="mb-4">Simple Pricing</Badge>
            <h2 className="text-3xl md:text-4xl font-bold mb-4 text-white">
              No Hidden Fees. Just Great Value.
            </h2>
            <p className="text-lg text-zinc-400 max-w-2xl mx-auto">
              Built for Australian construction businesses. More features, less cost than the competition.
            </p>
          </motion.div>

          <motion.div 
            variants={staggerContainer}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="grid md:grid-cols-3 gap-6"
          >
            <motion.div variants={fadeInUp}>
              <Card className="h-full border border-border">
                <CardContent className="p-6">
                  <h3 className="text-lg font-semibold mb-2">Starter</h3>
                  <div className="mb-4">
                    <span className="text-3xl font-bold">$49</span>
                    <span className="text-zinc-400">/month</span>
                  </div>
                  <p className="text-sm text-zinc-400 mb-6">Perfect for small teams getting started</p>
                  <ul className="space-y-3 mb-6">
                    {["Up to 5 users", "Basic AI features", "Invoice processing", "Email support"].map((feature) => (
                      <li key={feature} className="flex items-center gap-2 text-sm">
                        <Check className="h-4 w-4 text-primary" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <Button variant="outline" className="w-full">Get Started</Button>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div variants={fadeInUp}>
              <Card className="h-full border-2 border-primary relative">
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge className="bg-primary text-primary-foreground">Most Popular</Badge>
                </div>
                <CardContent className="p-6">
                  <h3 className="text-lg font-semibold mb-2">Professional</h3>
                  <div className="mb-4">
                    <span className="text-3xl font-bold">$149</span>
                    <span className="text-zinc-400">/month</span>
                  </div>
                  <p className="text-sm text-zinc-400 mb-6">For growing construction businesses</p>
                  <ul className="space-y-3 mb-6">
                    {["Up to 25 users", "Full AI suite", "Xero integration", "Priority support", "Custom reports"].map((feature) => (
                      <li key={feature} className="flex items-center gap-2 text-sm">
                        <Check className="h-4 w-4 text-primary" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <Button className="w-full">Get Started</Button>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div variants={fadeInUp}>
              <Card className="h-full border border-border">
                <CardContent className="p-6">
                  <h3 className="text-lg font-semibold mb-2">Enterprise</h3>
                  <div className="mb-4">
                    <span className="text-3xl font-bold">Custom</span>
                  </div>
                  <p className="text-sm text-zinc-400 mb-6">For large organizations with custom needs</p>
                  <ul className="space-y-3 mb-6">
                    {["Unlimited users", "Custom AI training", "API access", "Dedicated support", "On-premise option"].map((feature) => (
                      <li key={feature} className="flex items-center gap-2 text-sm">
                        <Check className="h-4 w-4 text-primary" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <Button variant="outline" className="w-full">Contact Sales</Button>
                </CardContent>
              </Card>
            </motion.div>
          </motion.div>
        </div>
      </section>

      <section id="benefits" className="py-24 px-4 sm:px-6 lg:px-8" data-testid="section-benefits">
        <div className="max-w-5xl mx-auto text-center">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="mb-16"
          >
            <Badge variant="secondary" className="mb-4">Why CrewIQ</Badge>
            <h2 className="text-3xl md:text-4xl font-bold mb-4 text-white">
              Built for Construction Professionals
            </h2>
            <p className="text-lg text-zinc-400 max-w-2xl mx-auto">
              We understand the unique challenges of running a construction business
            </p>
          </motion.div>

          <motion.div 
            variants={staggerContainer}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="grid md:grid-cols-2 lg:grid-cols-3 gap-8"
          >
            {[
              { icon: Clock, title: "Save 20+ hours/week", description: "Automate admin tasks and focus on building" },
              { icon: TrendingUp, title: "Increase profitability", description: "Real-time visibility into costs and margins" },
              { icon: Shield, title: "Reduce risk", description: "Compliance tracking and safety management" },
              { icon: Users, title: "Empower your team", description: "Mobile-first tools for field and office" },
              { icon: Building2, title: "Scale confidently", description: "Systems that grow with your business" },
              { icon: Brain, title: "Work smarter", description: "AI that learns from your operations" }
            ].map((benefit) => (
              <motion.div key={benefit.title} variants={fadeInUp} className="text-left">
                <div className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10 text-primary mb-4">
                  <benefit.icon className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-semibold mb-2 text-white">{benefit.title}</h3>
                <p className="text-zinc-400 text-sm">{benefit.description}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      <section className="py-24 px-4 sm:px-6 lg:px-8 bg-primary">
        <div className="max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-6 text-primary-foreground">
              Ready to transform your construction business?
            </h2>
            <p className="text-lg text-primary-foreground/80 mb-8 max-w-2xl mx-auto">
              Join hundreds of construction professionals who are already saving time and increasing profitability with CrewIQ.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Button 
                size="lg"
                variant="secondary"
                className="gap-2"
                onClick={() => window.location.href = "/register"}
                data-testid="button-cta-register"
              >
                Start Free Trial
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button 
                size="lg"
                variant="outline"
                className="gap-2 bg-transparent border-primary-foreground/30 text-primary-foreground hover:bg-primary-foreground/10"
                data-testid="button-cta-demo"
              >
                Request Demo
              </Button>
            </div>
          </motion.div>
        </div>
      </section>

      <footer className="py-12 px-4 sm:px-6 lg:px-8 border-t border-border">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <img src={crewIqLogo} alt="CrewIQ" className="h-6 w-auto" />
              <span className="text-sm text-zinc-400">Smart Construction. Powered by AI.</span>
            </div>
            <div className="flex items-center gap-6 text-sm text-zinc-400">
              <a href="#" className="hover:text-white transition-colors">Privacy</a>
              <a href="#" className="hover:text-white transition-colors">Terms</a>
              <a href="#" className="hover:text-white transition-colors">Contact</a>
            </div>
          </div>
          <div className="mt-8 text-center text-sm text-zinc-400">
            &copy; {new Date().getFullYear()} CrewIQ. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
