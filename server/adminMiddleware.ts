import type { RequestHandler } from "express";
import { storage } from "./storage";

export const requireAdmin: RequestHandler = async (req: any, res, next) => {
  try {
    if (!req.isAuthenticated?.() || !req.user?.claims?.sub) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const userId = req.user.claims.sub;
    const userProfile = await storage.getUserProfile(userId);
    
    if (!userProfile?.roleId) {
      return res.status(403).json({ message: "Forbidden: No role assigned" });
    }

    const adminRole = await storage.getRoleByName("admin");
    const directorRole = await storage.getRoleByName("director");
    
    const isAdmin = userProfile.roleId === adminRole?.id || userProfile.roleId === directorRole?.id;
    
    if (!isAdmin) {
      return res.status(403).json({ message: "Forbidden: Admin access required" });
    }

    next();
  } catch (error) {
    console.error("[Admin Middleware] Error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export async function getUserWithRole(userId: string) {
  const userProfile = await storage.getUserProfile(userId);
  if (!userProfile) return null;
  
  const roles = await storage.getRoles();
  const role = roles.find(r => r.id === userProfile.roleId);
  
  return {
    ...userProfile,
    role,
    isAdmin: role?.name === "admin" || role?.name === "director",
  };
}
