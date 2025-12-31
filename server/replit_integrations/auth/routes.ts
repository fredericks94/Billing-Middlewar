import type { Express } from "express";
import { authStorage } from "./storage";
import { isAuthenticated } from "./replitAuth";
import { storage } from "../../storage";

// Register auth-specific routes
export function registerAuthRoutes(app: Express): void {
  // Get current authenticated user
  app.get("/api/auth/user", isAuthenticated, async (req: any, res) => {
    try {
      if (!req.user?.claims?.sub) {
        return res.status(401).json({ message: "Not authenticated" });
      }
      
      const userId = req.user.claims.sub;
      const user = await authStorage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Get session info with role for server-side auth checks
  // Returns 401 for unauthenticated requests (no sensitive data leaked)
  app.get("/api/auth/session-info", async (req: any, res) => {
    try {
      if (!req.isAuthenticated?.() || !req.user?.claims?.sub) {
        return res.status(401).json({ 
          authenticated: false,
          message: "Not authenticated"
        });
      }
      
      const userId = req.user.claims.sub;
      const userProfile = await storage.getUserProfile(userId);
      
      if (!userProfile) {
        return res.json({ 
          authenticated: true, 
          isAdmin: false,
          userId,
          role: null 
        });
      }

      const roles = await storage.getRoles();
      const role = roles.find(r => r.id === userProfile.roleId);
      const isAdmin = role?.name === "admin" || role?.name === "director";

      res.json({
        authenticated: true,
        isAdmin,
        userId,
        role: role?.name || null,
      });
    } catch (error) {
      console.error("Error fetching session info:", error);
      res.status(500).json({ message: "Failed to fetch session info" });
    }
  });
}
