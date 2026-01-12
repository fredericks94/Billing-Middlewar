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
  Sparkles,
  Check,
  ChevronRight,
  FileText,
  Calculator,
  Zap,
  CheckCircle2,
  Building2
} from "lucide-react";
import crewIqLogo from "@assets/e95ed742-c511-482f-bd02-8218fd103ecc_1767152987539.png";

const fadeInUp = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0 }
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.2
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
    <motion.div 
      variants={fadeInUp}
      whileHover={{ y: -8, transition: { duration: 0.3 } }}
    >
      <Card className="glass-card border-0 h-full group transition-all duration-300 hover:neon-border">
        <CardContent className="p-6">
          <div className="mb-4 inline-flex items-center justify-center w-12 h-12 rounded-xl premium-gradient group-hover:animate-glow-pulse transition-all duration-300 neon-glow-sm">
            <div className="text-white">
              {icon}
            </div>
          </div>
          <h3 className="text-lg font-semibold mb-2 text-foreground group-hover:text-primary transition-colors">{title}</h3>
          <p className="text-muted-foreground text-sm leading-relaxed">{description}</p>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function StatCard({ value, label, icon }: { value: string; label: string; icon: React.ReactNode }) {
  return (
    <motion.div 
      variants={fadeInUp}
      className="text-center group"
      whileHover={{ scale: 1.05 }}
      transition={{ type: "spring", stiffness: 300 }}
    >
      <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl premium-gradient mb-4 group-hover:scale-110 transition-all duration-300 neon-glow-sm group-hover:animate-glow-pulse">
        {icon}
      </div>
      <div className="text-4xl font-bold text-gradient-animated mb-1">
        {value}
      </div>
      <div className="text-sm text-on-dark-muted font-medium group-hover:text-on-dark transition-colors">{label}</div>
    </motion.div>
  );
}

function FloatingOrb({ className, delay = 0 }: { className?: string; delay?: number }) {
  return (
    <motion.div 
      className={`absolute rounded-full blur-3xl ${className}`}
      initial={{ opacity: 0.2, scale: 0.8 }}
      animate={{ 
        opacity: [0.2, 0.4, 0.2],
        scale: [0.8, 1.1, 0.8],
        x: [0, 30, 0],
        y: [0, -20, 0]
      }}
      transition={{ 
        duration: 8,
        delay,
        repeat: Infinity,
        ease: "easeInOut"
      }}
    />
  );
}

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-dark-navy overflow-hidden scroll-smooth">
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <FloatingOrb className="w-[500px] h-[500px] bg-primary/20 -top-64 -left-64" delay={0} />
        <FloatingOrb className="w-[400px] h-[400px] bg-accent/15 top-1/4 -right-48" delay={2} />
        <FloatingOrb className="w-[300px] h-[300px] bg-primary/10 bottom-1/3 left-1/4" delay={4} />
        <FloatingOrb className="w-[350px] h-[350px] bg-accent/10 -bottom-32 right-1/3" delay={1} />
      </div>
      <nav className="fixed top-0 left-0 right-0 z-50 nav-glass">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5 }}
            >
              <img 
                src={crewIqLogo} 
                alt="CrewIQ" 
                className="h-10 w-auto" 
                data-testid="img-logo"
              />
            </motion.div>
            <div className="hidden md:flex items-center gap-8">
              <a href="#features" className="text-sm font-medium text-on-dark-muted hover:text-on-dark transition-colors" data-testid="link-nav-features">Features</a>
              <a href="#how-it-works" className="text-sm font-medium text-on-dark-muted hover:text-on-dark transition-colors" data-testid="link-nav-how-it-works">How It Works</a>
              <a href="#pricing" className="text-sm font-medium text-on-dark-muted hover:text-on-dark transition-colors" data-testid="link-nav-pricing">Pricing</a>
              <a href="#benefits" className="text-sm font-medium text-on-dark-muted hover:text-on-dark transition-colors" data-testid="link-nav-benefits">Benefits</a>
            </div>
            <div className="flex items-center gap-3">
              <ThemeToggle />
              <Button 
                variant="ghost" 
                className="text-on-dark-muted hover:text-on-dark hover:bg-white/5"
                onClick={() => window.location.href = "/login"}
                data-testid="button-login"
              >
                Log In
              </Button>
              <Button 
                onClick={() => window.location.href = "/register"}
                data-testid="button-get-started"
                className="button-emerald-glow premium-gradient text-white border-0"
              >
                Get Started
                <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </div>
        </div>
      </nav>
      <section className="relative pt-40 pb-32 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto text-center relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="mb-12"
          >
            <div className="inline-block relative">
              <img 
                src={crewIqLogo} 
                alt="CrewIQ Logo" 
                className="h-24 md:h-32 w-auto mx-auto emerald-glow-subtle rounded-2xl"
                data-testid="img-hero-logo"
              />
            </div>
          </motion.div>
          
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full glass-card mb-8"
          >
            <Sparkles className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium text-on-dark">AI-Powered Construction Management</span>
          </motion.div>
          
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="text-5xl md:text-7xl lg:text-8xl font-bold tracking-tight mb-8 text-on-dark"
            data-testid="text-hero-title"
          >
            Smart Construction.
            <span className="block mt-2 text-gradient-animated animate-float">
              Powered by AI.
            </span>
          </motion.h1>
          
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="text-xl md:text-2xl text-on-dark-muted max-w-3xl mx-auto mb-12 leading-relaxed"
          >
            The complete construction management platform that automates workflows, 
            streamlines operations, and delivers insights that drive profitability.
          </motion.p>
          
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-20"
          >
            <Button 
              size="lg" 
              className="gap-2 text-lg px-10 py-7 button-emerald-glow premium-gradient text-white border-0 font-semibold sparkle-on-hover relative overflow-visible"
              onClick={() => window.location.href = "/register"}
              data-testid="button-hero-cta"
            >
              Start Free Trial
              <ArrowRight className="h-5 w-5" />
            </Button>
            <Button 
              size="lg" 
              variant="outline" 
              className="gap-2 text-lg px-10 py-7 glass-card border-white/10 text-on-dark hover:bg-white/5"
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
            transition={{ duration: 0.6, delay: 0.5 }}
            className="flex flex-wrap items-center justify-center gap-8 mb-20"
          >
            <div className="flex items-center gap-2 text-sm text-on-dark-muted">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              <span>No credit card required</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-on-dark-muted">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              <span>14-day free trial</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-on-dark-muted">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              <span>Cancel anytime</span>
            </div>
          </motion.div>
          
          <motion.div 
            variants={staggerContainer}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="grid grid-cols-2 md:grid-cols-4 gap-8 max-w-4xl mx-auto"
            data-testid="section-stats"
          >
            <StatCard value="90%" label="Time Saved" icon={<Clock className="h-7 w-7 text-primary" />} />
            <StatCard value="99%" label="Accuracy" icon={<CheckCircle2 className="h-7 w-7 text-primary" />} />
            <StatCard value="500+" label="Contractors" icon={<Users className="h-7 w-7 text-primary" />} />
            <StatCard value="2M+" label="Documents Processed" icon={<TrendingUp className="h-7 w-7 text-primary" />} />
          </motion.div>
        </div>
      </section>
      <section id="features" className="py-24 px-4 sm:px-6 lg:px-8 relative" data-testid="section-features">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-primary/5 to-transparent pointer-events-none" />
        <div className="max-w-7xl mx-auto relative z-10">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <Badge className="mb-4 premium-gradient text-white border-0 px-4 py-1">Features</Badge>
            <h2 className="text-4xl md:text-5xl font-bold mb-6 text-on-dark" data-testid="text-features-title">
              Everything You Need to
              <span className="block text-gradient-animated">Build Smarter</span>
            </h2>
            <p className="text-xl text-on-dark-muted max-w-2xl mx-auto">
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
              icon={<Brain className="h-6 w-6" />}
              title="AI-Powered Insights"
              description="Machine learning algorithms analyze your data to predict costs, optimize schedules, and identify risks before they become problems."
            />
            <FeatureCard
              icon={<FileText className="h-6 w-6" />}
              title="Document Processing"
              description="Automatically extract data from invoices, purchase orders, and quotes. No more manual data entry."
            />
            <FeatureCard
              icon={<Calculator className="h-6 w-6" />}
              title="Smart Estimating"
              description="Build accurate quotes faster with intelligent parameters, material catalogs, and historical data analysis."
            />
            <FeatureCard
              icon={<Users className="h-6 w-6" />}
              title="Workforce Management"
              description="Track time, manage schedules, and streamline payroll with integrated timekeeping and crew assignments."
            />
            <FeatureCard
              icon={<Shield className="h-6 w-6" />}
              title="Safety & Compliance"
              description="Digital SWMS, safety checklists, and compliance tracking to keep your sites safe and certified."
            />
            <FeatureCard
              icon={<BarChart3 className="h-6 w-6" />}
              title="Real-time Reporting"
              description="Live dashboards and customizable reports give you complete visibility into project performance and profitability."
            />
          </motion.div>
        </div>
      </section>
      <section id="how-it-works" className="py-24 px-4 sm:px-6 lg:px-8" data-testid="section-how-it-works">
        <div className="max-w-7xl mx-auto relative z-10">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <Badge className="mb-4 bg-accent text-white border-0 px-4 py-1">How It Works</Badge>
            <h2 className="text-4xl md:text-5xl font-bold mb-6 text-on-dark" data-testid="text-how-it-works-title">
              Three Steps to
              <span className="block text-gradient-animated">Construction Excellence</span>
            </h2>
          </motion.div>
          
          <div className="grid md:grid-cols-3 gap-8 relative">
            <div className="hidden md:block absolute top-24 left-1/4 right-1/4 h-0.5 bg-gradient-to-r from-primary/50 via-accent/50 to-primary/50" />
            
            <motion.div 
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="text-center group"
            >
              <div className="relative inline-block mb-8">
                <div className="w-24 h-24 rounded-3xl premium-gradient flex items-center justify-center text-4xl font-bold text-white group-hover:emerald-glow transition-all duration-300 bg-[#00dba8]">
                  1
                </div>
              </div>
              <h3 className="text-xl font-bold mb-3 text-on-dark">Connect Your Systems</h3>
              <p className="text-on-dark-muted leading-relaxed">
                Integrate with Xero, Microsoft 365, and other tools you already use
              </p>
            </motion.div>
            
            <motion.div 
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
              className="text-center group"
            >
              <div className="relative inline-block mb-8">
                <div className="w-24 h-24 rounded-3xl bg-accent flex items-center justify-center text-4xl font-bold text-white group-hover:glow-accent transition-all duration-300">
                  2
                </div>
              </div>
              <h3 className="text-xl font-bold mb-3 text-on-dark">AI Does the Work</h3>
              <p className="text-on-dark-muted leading-relaxed">
                Our AI processes documents, matches data, and automates repetitive tasks
              </p>
            </motion.div>
            
            <motion.div 
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.3 }}
              className="text-center group"
            >
              <div className="relative inline-block mb-8">
                <div className="w-24 h-24 rounded-3xl premium-gradient flex items-center justify-center text-4xl font-bold text-white group-hover:emerald-glow transition-all duration-300 bg-[#00dba8]">
                  3
                </div>
              </div>
              <h3 className="text-xl font-bold mb-3 text-on-dark">Grow Your Business</h3>
              <p className="text-on-dark-muted leading-relaxed">
                Focus on what matters while CrewIQ handles the admin and keeps you profitable
              </p>
            </motion.div>
          </div>
        </div>
      </section>
      <section id="pricing" className="py-24 px-4 sm:px-6 lg:px-8 relative">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-primary/5 to-transparent pointer-events-none" />
        <div className="max-w-7xl mx-auto relative z-10">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <Badge className="mb-4 premium-gradient text-white border-0 px-4 py-1">Simple Pricing</Badge>
            <h2 className="text-4xl md:text-5xl font-bold mb-6 text-on-dark">
              No Hidden Fees.
              <span className="block text-gradient-hero">Just Great Value.</span>
            </h2>
            <p className="text-lg text-on-dark-muted max-w-2xl mx-auto">
              Built for Australian construction businesses. More features, less cost than the competition.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
            >
              <Card className="glass-card border-0 h-full overflow-hidden bg-[#0e2130]">
                <CardContent className="p-8 bg-[#0e2130]">
                  <div className="text-center mb-8">
                    <Badge variant="outline" className="mb-4 border-on-dark-muted text-on-dark-muted">Monthly</Badge>
                    <div className="flex items-baseline justify-center gap-1">
                      <span className="text-5xl font-bold text-on-dark">$149</span>
                      <span className="text-on-dark-muted">/month</span>
                    </div>
                    <p className="text-sm text-on-dark-muted mt-2">First user</p>
                    <div className="mt-4 pt-4 border-t border-white/10">
                      <div className="flex items-baseline justify-center gap-1">
                        <span className="text-2xl font-semibold text-on-dark">+$15</span>
                        <span className="text-on-dark-muted">/user/month</span>
                      </div>
                      <p className="text-sm text-on-dark-muted mt-1">Additional users</p>
                    </div>
                  </div>
                  <ul className="space-y-3 mb-8">
                    {["Unlimited jobs & invoices", "AI invoice processing", "GPS time tracking", "Digital takeoffs", "Xero integration", "Email support"].map((feature, i) => (
                      <li key={i} className="flex items-center gap-3 text-on-dark-muted">
                        <Check className="h-5 w-5 text-primary flex-shrink-0" />
                        <span className="text-sm">{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <Button 
                    className="w-full bg-[#00dba8] hover:bg-[#00c99a] text-[#0e2130] font-semibold border-0"
                    onClick={() => window.location.href = "/register"}
                    data-testid="button-pricing-monthly"
                  >
                    Start Free Trial
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
            >
              <Card className="glass-card border-0 h-full overflow-hidden relative neon-border">
                <div className="absolute top-0 left-0 right-0 bg-gradient-to-r from-primary to-accent text-white text-center py-2 text-sm font-medium">
                  Save 20% - Best Value
                </div>
                <CardContent className="p-8 pt-14 bg-[#0e2130]">
                  <div className="text-center mb-8">
                    <Badge className="mb-4 premium-gradient text-white border-0">Annual</Badge>
                    <div className="flex items-baseline justify-center gap-1">
                      <span className="text-5xl font-bold bg-[#0e2030] text-[#f8fafc]">$119</span>
                      <span className="text-on-dark-muted">/month</span>
                    </div>
                    <p className="text-sm text-on-dark-muted mt-2">First user (billed annually)</p>
                    <div className="mt-4 pt-4 border-t border-white/10">
                      <div className="flex items-baseline justify-center gap-1">
                        <span className="text-2xl font-semibold text-gradient-hero">+$12</span>
                        <span className="text-on-dark-muted">/user/month</span>
                      </div>
                      <p className="text-sm text-on-dark-muted mt-1">Additional users (billed annually)</p>
                    </div>
                  </div>
                  <ul className="space-y-3 mb-8">
                    {["Everything in Monthly", "Priority support", "Custom branding", "API access", "Advanced analytics", "Dedicated account manager"].map((feature, i) => (
                      <li key={i} className="flex items-center gap-3 text-on-dark-muted">
                        <Check className="h-5 w-5 text-primary flex-shrink-0" />
                        <span className="text-sm">{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <Button 
                    className="w-full premium-gradient text-white border-0 button-emerald-glow"
                    onClick={() => window.location.href = "/register"}
                    data-testid="button-pricing-annual"
                  >
                    Start Free Trial
                    <ArrowRight className="h-4 w-4 ml-1" />
                  </Button>
                </CardContent>
              </Card>
            </motion.div>
          </div>

          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ delay: 0.4 }}
            className="text-center text-sm text-on-dark-muted mt-8"
          >
            14-day free trial. No credit card required. Cancel anytime.
          </motion.p>
        </div>
      </section>
      <section id="benefits" className="py-24 px-4 sm:px-6 lg:px-8 relative">
        <div className="absolute inset-0 bg-gradient-to-t from-transparent via-accent/5 to-transparent pointer-events-none" />
        <div className="max-w-7xl mx-auto relative z-10">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <Badge className="mb-4 premium-gradient text-white border-0 px-4 py-1">Benefits</Badge>
            <h2 className="text-4xl md:text-5xl font-bold mb-6 text-on-dark">
              Built for Construction
              <span className="block text-gradient-hero">Professionals</span>
            </h2>
          </motion.div>
          
          <motion.div 
            variants={staggerContainer}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto"
          >
            {[
              { icon: Zap, title: "10x Faster Processing", description: "Automate invoice processing and document management" },
              { icon: Building2, title: "Multi-Project Management", description: "Handle unlimited jobs with centralized control" },
              { icon: TrendingUp, title: "Improved Profitability", description: "Real-time cost tracking and margin analysis" },
              { icon: Shield, title: "Enterprise Security", description: "Bank-level encryption and compliance standards" }
            ].map((item, index) => (
              <motion.div key={index} variants={fadeInUp} className="flex items-start gap-4 glass-card rounded-xl p-6">
                <div className="flex-shrink-0 w-12 h-12 rounded-xl premium-gradient flex items-center justify-center">
                  <item.icon className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h3 className="font-semibold text-on-dark mb-1">{item.title}</h3>
                  <p className="text-sm text-on-dark-muted">{item.description}</p>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>
      <section className="py-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="glass-card rounded-3xl p-12 md:p-16 emerald-glow-subtle bg-[#0f172a]"
          >
            <h2 className="text-4xl md:text-5xl font-bold mb-6 text-on-dark">
              Ready to Transform Your
              <span className="block text-gradient-hero">Construction Business?</span>
            </h2>
            <p className="text-xl text-on-dark-muted mb-10 max-w-2xl mx-auto">
              Join hundreds of construction companies already using CrewIQ to work smarter, not harder.
            </p>
            <Button 
              size="lg" 
              className="gap-2 text-lg px-12 py-7 button-emerald-glow premium-gradient text-white border-0 font-semibold"
              onClick={() => window.location.href = "/register"}
              data-testid="button-cta-bottom"
            >
              Start Your Free Trial
              <ArrowRight className="h-5 w-5" />
            </Button>
          </motion.div>
        </div>
      </section>
      <footer className="py-12 px-4 sm:px-6 lg:px-8 border-t border-white/5">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <img 
              src={crewIqLogo} 
              alt="CrewIQ" 
              className="h-8 w-auto opacity-80"
            />
          </div>
          <p className="text-sm text-on-dark-muted">
            Smart Construction. Powered by AI.
          </p>
          <p className="text-sm text-on-dark-muted">
            2025 CrewIQ. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
