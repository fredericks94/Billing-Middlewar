import { useState, useEffect } from "react";
import { useParams } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { motion } from "framer-motion";
import { Loader2, Lock, Eye, EyeOff, CheckCircle, XCircle } from "lucide-react";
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

export default function ResetPasswordPage() {
  const { toast } = useToast();
  const params = useParams<{ token?: string }>();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isValidating, setIsValidating] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [resetComplete, setResetComplete] = useState(false);
  const [token, setToken] = useState("");

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const tokenParam = params.token || urlParams.get("token");
    
    if (!tokenParam) {
      setIsValidating(false);
      setTokenValid(false);
      return;
    }
    
    setToken(tokenParam);
    
    fetch(`/api/auth/validate-reset-token?token=${tokenParam}`)
      .then(res => res.json())
      .then(data => {
        setTokenValid(data.valid);
        setIsValidating(false);
      })
      .catch(() => {
        setTokenValid(false);
        setIsValidating(false);
      });
  }, [params.token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (password !== confirmPassword) {
      toast({
        variant: "destructive",
        title: "Passwords don't match",
        description: "Please make sure both passwords are the same",
      });
      return;
    }
    
    if (password.length < 8) {
      toast({
        variant: "destructive",
        title: "Password too short",
        description: "Password must be at least 8 characters",
      });
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ token, password }),
      });

      const data = await response.json();

      if (response.ok) {
        setResetComplete(true);
        toast({
          title: "Password reset successful",
          description: "You can now log in with your new password",
        });
      } else {
        toast({
          variant: "destructive",
          title: "Error",
          description: data.error || "Failed to reset password",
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

  const renderContent = () => {
    if (isValidating) {
      return (
        <div className="text-center py-8">
          <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto mb-4" />
          <p className="text-muted-foreground">Validating reset link...</p>
        </div>
      );
    }

    if (!tokenValid) {
      return (
        <div className="text-center py-4">
          <XCircle className="h-16 w-16 text-destructive mx-auto mb-4" />
          <h2 className="text-lg font-semibold text-foreground mb-2">Invalid or Expired Link</h2>
          <p className="text-muted-foreground mb-6">
            This password reset link is invalid or has expired. Please request a new one.
          </p>
          <Button
            className="w-full button-emerald-glow"
            onClick={() => window.location.href = "/forgot-password"}
            data-testid="button-request-new"
          >
            Request New Reset Link
          </Button>
        </div>
      );
    }

    if (resetComplete) {
      return (
        <div className="text-center py-4">
          <CheckCircle className="h-16 w-16 text-primary mx-auto mb-4" />
          <h2 className="text-lg font-semibold text-foreground mb-2">Password Reset Complete</h2>
          <p className="text-muted-foreground mb-6">
            Your password has been successfully reset. You can now log in with your new password.
          </p>
          <Button
            className="w-full button-emerald-glow"
            onClick={() => window.location.href = "/login"}
            data-testid="button-go-to-login"
          >
            Go to Login
          </Button>
        </div>
      );
    }

    return (
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="password" className="text-foreground">New Password</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter new password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="bg-background/50 border-border/50 pr-10"
              required
              minLength={8}
              data-testid="input-password"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute right-0 top-0 h-full px-3 text-muted-foreground hover:text-foreground"
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">Minimum 8 characters</p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirmPassword" className="text-foreground">Confirm Password</Label>
          <div className="relative">
            <Input
              id="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              placeholder="Confirm new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="bg-background/50 border-border/50 pr-10"
              required
              data-testid="input-confirm-password"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute right-0 top-0 h-full px-3 text-muted-foreground hover:text-foreground"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
            >
              {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        <Button
          type="submit"
          className="w-full button-emerald-glow min-h-12"
          disabled={isLoading}
          data-testid="button-reset-password"
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <>
              <Lock className="h-4 w-4 mr-2" />
              Reset Password
            </>
          )}
        </Button>
      </form>
    );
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
          <h1 className="text-2xl font-bold text-white mb-2">Set New Password</h1>
          <p className="text-on-dark-muted">Create a new password for your account</p>
        </div>

        <Card className="glass-card border-0">
          <CardContent className="p-6">
            {renderContent()}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
