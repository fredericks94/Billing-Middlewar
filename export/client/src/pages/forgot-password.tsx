import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { motion } from "framer-motion";
import { Loader2, Mail, ArrowLeft, CheckCircle } from "lucide-react";
import crewIqLogo from "@assets/e95ed742-c511-482f-bd02-8218fd103ecc_1767152987539.png";
import { useToast } from "@/hooks/use-toast";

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

export default function ForgotPasswordPage() {
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();

      if (response.ok) {
        setEmailSent(true);
        toast({
          title: "Email sent",
          description: "Check your inbox for password reset instructions",
        });
      } else {
        toast({
          variant: "destructive",
          title: "Error",
          description: data.error || "Failed to send reset email",
        });
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "An error occurred. Please try again.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-dark-navy overflow-hidden flex items-center justify-center relative">
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <FloatingOrb className="w-[500px] h-[500px] bg-primary/20 -top-64 -left-64" delay={0} />
        <FloatingOrb className="w-[400px] h-[400px] bg-accent/15 top-1/4 -right-48" delay={2} />
        <FloatingOrb className="w-[300px] h-[300px] bg-primary/10 bottom-1/3 left-1/4" delay={4} />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md px-4 z-10"
      >
        <div className="text-center mb-8">
          <motion.img
            src={crewIqLogo}
            alt="CrewIQ"
            className="h-16 mx-auto mb-6"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
          />
          <h1 className="text-2xl font-bold text-white mb-2">Reset Password</h1>
          <p className="text-on-dark-muted">
            {emailSent 
              ? "Check your email for reset instructions" 
              : "Enter your email to receive a password reset link"}
          </p>
        </div>

        <Card className="glass-card border-0 bg-[#0e2130]">
          <CardContent className="p-6">
            {emailSent ? (
              <div className="text-center py-4">
                <CheckCircle className="h-16 w-16 text-primary mx-auto mb-4" />
                <h2 className="text-lg font-semibold text-foreground mb-2">Email Sent</h2>
                <p className="text-muted-foreground mb-6">
                  If an account exists for <strong>{email}</strong>, you'll receive a password reset link shortly.
                </p>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => window.location.href = "/login"}
                  data-testid="button-back-to-login"
                >
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Login
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-foreground">Email Address</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="Enter your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="bg-background/50 border-border/50"
                    required
                    data-testid="input-email"
                  />
                </div>

                <Button
                  type="submit"
                  className="w-full button-emerald-glow min-h-12"
                  disabled={isLoading}
                  data-testid="button-send-reset"
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <Mail className="h-4 w-4 mr-2" />
                      Send Reset Link
                    </>
                  )}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <p className="text-center text-on-dark-muted text-sm mt-6">
          <a href="/login" className="hover:text-primary transition-colors flex items-center justify-center gap-1">
            <ArrowLeft className="h-3 w-3" />
            Back to login
          </a>
        </p>
      </motion.div>
    </div>
  );
}
