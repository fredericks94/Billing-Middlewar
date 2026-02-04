import express, { type Express, Router } from "express";
import fs from "fs";
import path from "path";

// Helper to serve static assets on a scoped router (for /legacy mode)
export function serveStaticRouter(router: Router) {
  const distPath = path.resolve(__dirname, "public");
  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  router.use(express.static(distPath));

  // fall through to index.html if the file doesn't exist
  router.use("*", (_req, res) => {
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}

// Original function for backwards compatibility (serves SPA for all routes)
export function serveStatic(app: Express, legacyOnly: boolean = false) {
  const distPath = path.resolve(__dirname, "public");
  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  app.use(express.static(distPath));

  if (legacyOnly) {
    // When Next.js is enabled, only serve SPA under /legacy routes
    app.use("/legacy", (_req, res) => {
      res.sendFile(path.resolve(distPath, "index.html"));
    });
    app.use("/legacy/*", (_req, res) => {
      res.sendFile(path.resolve(distPath, "index.html"));
    });
  } else {
    // Default: serve SPA for all routes (original behavior)
    app.use("*", (_req, res) => {
      res.sendFile(path.resolve(distPath, "index.html"));
    });
  }
}
