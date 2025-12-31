import type { Express } from "express";
import { requireAdmin } from "./adminMiddleware";
import { storage } from "./storage";
import { db } from "./db";
import { portalUsers, vendorUsers } from "@shared/schema";
import { eq } from "drizzle-orm";

export function registerAdminRoutes(app: Express): void {
  // All /api/admin/* routes require admin role
  
  // Get all user profiles (admin only)
  app.get("/api/admin/users", requireAdmin, async (_req, res) => {
    try {
      const profiles = await storage.getAllUserProfiles();
      res.json(profiles);
    } catch (error) {
      console.error("[Admin] Error fetching users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  // Get portal users (admin only)
  app.get("/api/admin/portal-users", requireAdmin, async (_req, res) => {
    try {
      const users = await db.select().from(portalUsers);
      res.json(users);
    } catch (error) {
      console.error("[Admin] Error fetching portal users:", error);
      res.status(500).json({ message: "Failed to fetch portal users" });
    }
  });

  // Get vendor users (admin only)
  app.get("/api/admin/vendor-users", requireAdmin, async (_req, res) => {
    try {
      const users = await db.select().from(vendorUsers);
      res.json(users);
    } catch (error) {
      console.error("[Admin] Error fetching vendor users:", error);
      res.status(500).json({ message: "Failed to fetch vendor users" });
    }
  });

  // Update user role (admin only)
  app.patch("/api/admin/users/:userId/role", requireAdmin, async (req, res) => {
    try {
      const { userId } = req.params;
      const { roleId } = req.body;

      if (roleId === undefined) {
        return res.status(400).json({ message: "roleId is required" });
      }

      const updated = await storage.updateUserProfile(userId, { roleId });
      if (!updated) {
        return res.status(404).json({ message: "User not found" });
      }

      res.json(updated);
    } catch (error) {
      console.error("[Admin] Error updating user role:", error);
      res.status(500).json({ message: "Failed to update user role" });
    }
  });

  // Deactivate user (admin only)
  app.patch("/api/admin/users/:userId/deactivate", requireAdmin, async (req, res) => {
    try {
      const { userId } = req.params;

      const updated = await storage.updateUserProfile(userId, { isActive: false });
      if (!updated) {
        return res.status(404).json({ message: "User not found" });
      }

      res.json(updated);
    } catch (error) {
      console.error("[Admin] Error deactivating user:", error);
      res.status(500).json({ message: "Failed to deactivate user" });
    }
  });

  // Activate user (admin only)
  app.patch("/api/admin/users/:userId/activate", requireAdmin, async (req, res) => {
    try {
      const { userId } = req.params;

      const updated = await storage.updateUserProfile(userId, { isActive: true });
      if (!updated) {
        return res.status(404).json({ message: "User not found" });
      }

      res.json(updated);
    } catch (error) {
      console.error("[Admin] Error activating user:", error);
      res.status(500).json({ message: "Failed to activate user" });
    }
  });

  // Get system health (admin only)
  app.get("/api/admin/health", requireAdmin, async (_req, res) => {
    try {
      const health = {
        status: "healthy",
        timestamp: new Date().toISOString(),
        database: !!process.env.DATABASE_URL,
        openai: !!process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        objectStorage: !!process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID,
        jobtread: !!process.env.JOBTREAD_GRANT_KEY,
        xero: !!(process.env.XERO_CLIENT_ID && process.env.XERO_CLIENT_SECRET),
      };
      res.json(health);
    } catch (error) {
      console.error("[Admin] Error fetching health:", error);
      res.status(500).json({ message: "Failed to fetch health status" });
    }
  });
}
