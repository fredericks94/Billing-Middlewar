"use client";

import { Building2, LogIn } from "lucide-react";

export default function LoginPage() {
  const handleLogin = () => {
    window.location.href = "/api/login";
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-8 shadow-xl">
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 bg-emerald-600 rounded-xl flex items-center justify-center mb-4">
              <Building2 className="w-10 h-10 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-white">CrewIQ</h1>
            <p className="text-slate-400 mt-2 text-center">
              Smart Construction Management Platform
            </p>
          </div>

          <div className="space-y-6">
            <div className="text-center">
              <h2 className="text-xl font-semibold text-white mb-2">Sign In</h2>
              <p className="text-slate-400 text-sm">
                Sign in with your Replit account to access CrewIQ
              </p>
            </div>

            <button
              onClick={handleLogin}
              className="w-full flex items-center justify-center gap-3 px-6 py-4 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors font-semibold text-lg"
              data-testid="button-login"
            >
              <LogIn className="w-5 h-5" />
              Sign In with Replit
            </button>

            <p className="text-xs text-slate-500 text-center">
              By signing in, you agree to access this application with your authorized Replit account.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
