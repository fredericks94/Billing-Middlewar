import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import { seedScopeData } from "./seed-scope-data";

const app = express();
const httpServer = createServer(app);

// Feature flag for Next.js routing
const useNext = process.env.USE_NEXT === "true";
const dev = process.env.NODE_ENV !== "production";

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false }));

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  await registerRoutes(httpServer, app);
  
  // Seed initial scope builder data
  try {
    await seedScopeData();
  } catch (error) {
    console.error("Error seeding scope data:", error);
  }

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (useNext) {
    // Next.js mode: Next owns all routes except /legacy and /api
    const nextModule = await import("next");
    const next = nextModule.default;
    const nextApp = next({ dev });
    const nextHandler = nextApp.getRequestHandler();
    await nextApp.prepare();
    
    if (dev) {
      // Development: Vite serves /legacy SPA, Next.js handles everything else
      const { setupVite } = await import("./vite");
      // Note: Vite still uses wildcard but Next.js is mounted after for non-legacy routes
      // We need to handle /legacy explicitly before Next.js takes over
      const legacyRouter = express.Router();
      
      // Create a mini-app for legacy routes
      const legacyApp = express();
      await setupVite(httpServer, legacyApp);
      app.use("/legacy", legacyApp);
    } else {
      // Production: Static SPA for /legacy, Next.js for everything else
      serveStatic(app, true); // legacyOnly mode
    }
    
    // Next.js handles all other routes (after /api and /legacy are handled)
    app.all("*", (req, res) => {
      return nextHandler(req, res);
    });
  } else {
    // Legacy mode: Original SPA-everywhere behavior
    if (process.env.NODE_ENV === "production") {
      serveStatic(app);
    } else {
      const { setupVite } = await import("./vite");
      await setupVite(httpServer, app);
    }
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true,
    },
    () => {
      log(`serving on port ${port}`);
    },
  );
})();
