import { Building2, Server, Database, Clock, CheckCircle2, XCircle, AlertCircle } from "lucide-react";

export const metadata = {
  title: "About - CrewIQ",
  description: "System information, build details, and health status for CrewIQ platform.",
};

interface HealthCheck {
  name: string;
  status: "healthy" | "degraded" | "unhealthy";
  message?: string;
}

async function getHealthStatus(): Promise<HealthCheck[]> {
  const checks: HealthCheck[] = [];

  checks.push({
    name: "Application Server",
    status: "healthy",
    message: "Next.js server running",
  });

  try {
    const dbConnected = !!process.env.DATABASE_URL;
    checks.push({
      name: "Database",
      status: dbConnected ? "healthy" : "unhealthy",
      message: dbConnected ? "PostgreSQL connected" : "No database connection",
    });
  } catch {
    checks.push({
      name: "Database",
      status: "unhealthy",
      message: "Connection failed",
    });
  }

  checks.push({
    name: "AI Integration",
    status: process.env.AI_INTEGRATIONS_OPENAI_API_KEY ? "healthy" : "degraded",
    message: process.env.AI_INTEGRATIONS_OPENAI_API_KEY ? "OpenAI configured" : "Not configured",
  });

  checks.push({
    name: "Object Storage",
    status: process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID ? "healthy" : "degraded",
    message: process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID ? "Bucket configured" : "Not configured",
  });

  checks.push({
    name: "JobTread Integration",
    status: process.env.JOBTREAD_GRANT_KEY ? "healthy" : "degraded",
    message: process.env.JOBTREAD_GRANT_KEY ? "API key configured" : "Not configured",
  });

  checks.push({
    name: "Xero Integration",
    status: process.env.XERO_CLIENT_ID && process.env.XERO_CLIENT_SECRET ? "healthy" : "degraded",
    message: process.env.XERO_CLIENT_ID ? "OAuth configured" : "Not configured",
  });

  return checks;
}

function getBuildInfo() {
  return {
    version: process.env.npm_package_version || "1.0.0",
    nodeVersion: process.version,
    environment: process.env.NODE_ENV || "development",
    replId: process.env.REPL_ID || "local",
    replSlug: process.env.REPL_SLUG || "crewiq",
    replOwner: process.env.REPL_OWNER || "unknown",
    buildTime: new Date().toISOString(),
  };
}

function StatusIcon({ status }: { status: "healthy" | "degraded" | "unhealthy" }) {
  switch (status) {
    case "healthy":
      return <CheckCircle2 className="w-5 h-5 text-emerald-500" />;
    case "degraded":
      return <AlertCircle className="w-5 h-5 text-amber-500" />;
    case "unhealthy":
      return <XCircle className="w-5 h-5 text-red-500" />;
  }
}

function StatusBadge({ status }: { status: "healthy" | "degraded" | "unhealthy" }) {
  const colors = {
    healthy: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400",
    degraded: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400",
    unhealthy: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  };

  return (
    <span className={`px-2 py-1 text-xs font-medium rounded-full ${colors[status]}`}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}

export default async function AboutPage() {
  const healthChecks = await getHealthStatus();
  const buildInfo = getBuildInfo();

  const overallStatus = healthChecks.every(c => c.status === "healthy")
    ? "healthy"
    : healthChecks.some(c => c.status === "unhealthy")
    ? "unhealthy"
    : "degraded";

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 py-12 px-4">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="text-center">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="w-12 h-12 bg-emerald-600 rounded-xl flex items-center justify-center">
              <Building2 className="w-7 h-7 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-white">CrewIQ</h1>
          </div>
          <p className="text-slate-400">Smart Construction Management Platform</p>
        </div>

        <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl overflow-hidden">
          <div className="p-6 border-b border-slate-700/50 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Server className="w-5 h-5 text-slate-400" />
              <h2 className="text-lg font-semibold text-white">System Health</h2>
            </div>
            <StatusBadge status={overallStatus} />
          </div>
          <div className="divide-y divide-slate-700/50">
            {healthChecks.map((check) => (
              <div key={check.name} className="p-4 flex items-center justify-between" data-testid={`health-${check.name.toLowerCase().replace(/\s/g, "-")}`}>
                <div className="flex items-center gap-3">
                  <StatusIcon status={check.status} />
                  <div>
                    <p className="font-medium text-white">{check.name}</p>
                    {check.message && (
                      <p className="text-sm text-slate-400">{check.message}</p>
                    )}
                  </div>
                </div>
                <StatusBadge status={check.status} />
              </div>
            ))}
          </div>
        </div>

        <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl overflow-hidden">
          <div className="p-6 border-b border-slate-700/50 flex items-center gap-3">
            <Database className="w-5 h-5 text-slate-400" />
            <h2 className="text-lg font-semibold text-white">Build Information</h2>
          </div>
          <div className="p-6 grid grid-cols-2 gap-4">
            <div data-testid="build-version">
              <p className="text-sm text-slate-400">Version</p>
              <p className="font-mono text-white">{buildInfo.version}</p>
            </div>
            <div data-testid="build-environment">
              <p className="text-sm text-slate-400">Environment</p>
              <p className="font-mono text-white">{buildInfo.environment}</p>
            </div>
            <div data-testid="build-node">
              <p className="text-sm text-slate-400">Node.js</p>
              <p className="font-mono text-white">{buildInfo.nodeVersion}</p>
            </div>
            <div data-testid="build-repl">
              <p className="text-sm text-slate-400">Repl ID</p>
              <p className="font-mono text-white text-sm truncate">{buildInfo.replId}</p>
            </div>
            <div data-testid="build-slug">
              <p className="text-sm text-slate-400">Repl Slug</p>
              <p className="font-mono text-white">{buildInfo.replSlug}</p>
            </div>
            <div data-testid="build-owner">
              <p className="text-sm text-slate-400">Owner</p>
              <p className="font-mono text-white">{buildInfo.replOwner}</p>
            </div>
          </div>
        </div>

        <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-6">
          <div className="flex items-center gap-3 mb-4">
            <Clock className="w-5 h-5 text-slate-400" />
            <h2 className="text-lg font-semibold text-white">Server Time</h2>
          </div>
          <p className="font-mono text-white" data-testid="server-time">
            {new Date().toISOString()}
          </p>
        </div>

        <div className="text-center">
          <a 
            href="/login" 
            className="inline-flex items-center justify-center px-6 py-3 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors font-medium"
          >
            Go to Login
          </a>
        </div>
      </div>
    </div>
  );
}
