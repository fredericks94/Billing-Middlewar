import * as client from "openid-client";
import { Strategy, type VerifyFunction } from "openid-client/passport";

import passport from "passport";
import session from "express-session";
import type { Express, RequestHandler } from "express";
import memoize from "memoizee";
import connectPg from "connect-pg-simple";
import { authStorage } from "./storage";
import { storage } from "../../storage";

const getOidcConfig = memoize(
  async () => {
    return await client.discovery(
      new URL(process.env.ISSUER_URL ?? "https://replit.com/oidc"),
      process.env.REPL_ID!
    );
  },
  { maxAge: 3600 * 1000 }
);

let sessionStoreInstance: any = null;

export function getSessionStore() {
  if (!sessionStoreInstance) {
    const sessionTtl = 7 * 24 * 60 * 60 * 1000; // 1 week
    const pgStore = connectPg(session);
    sessionStoreInstance = new pgStore({
      conString: process.env.DATABASE_URL,
      createTableIfMissing: false,
      ttl: sessionTtl,
      tableName: "sessions",
    });
  }
  return sessionStoreInstance;
}

export function getSession() {
  const sessionTtl = 7 * 24 * 60 * 60 * 1000; // 1 week
  const sessionStore = getSessionStore();
  const isProduction = process.env.NODE_ENV === "production";
  return session({
    secret: process.env.SESSION_SECRET!,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? "strict" : "lax",
      maxAge: sessionTtl,
    },
  });
}

function updateUserSession(
  user: any,
  tokens: client.TokenEndpointResponse & client.TokenEndpointResponseHelpers
) {
  user.claims = tokens.claims();
  user.access_token = tokens.access_token;
  user.refresh_token = tokens.refresh_token;
  user.expires_at = user.claims?.exp;
}

async function upsertUser(claims: any) {
  const userId = claims["sub"];
  const email = claims["email"];
  const displayName = [claims["first_name"], claims["last_name"]].filter(Boolean).join(" ") || email;
  
  try {
    // First, ensure the user exists in the users table
    const user = await authStorage.upsertUser({
      id: userId,
      email: email,
      firstName: claims["first_name"],
      lastName: claims["last_name"],
      profileImageUrl: claims["profile_image_url"],
    });
    
    console.log(`[Auth] User upserted: ${user.id} (${user.email})`);
    
    // Now create or update user profile using the actual user ID from the database
    // This ensures the FK constraint is satisfied
    const existingProfile = await storage.getUserProfile(user.id);
    
    if (existingProfile) {
      // Update last login time
      await storage.updateUserProfile(user.id, {
        lastLoginAt: new Date(),
        displayName: displayName || existingProfile.displayName,
        email: email || existingProfile.email,
      });
    } else {
      // Create new profile with default viewer role
      const viewerRole = await storage.getRoleByName("viewer");
      await storage.createOrUpdateUserProfile({
        userId: user.id, // Use the actual user ID from the upserted user
        displayName,
        email: email,
        roleId: viewerRole?.id ?? null,
        isActive: true,
        lastLoginAt: new Date(),
      });
      console.log(`[Auth] Created user profile for new user: ${displayName}`);
    }
  } catch (error) {
    console.error(`[Auth] Error upserting user ${userId}:`, error);
    throw error;
  }
}

export async function setupAuth(app: Express) {
  app.set("trust proxy", 1);
  app.use(getSession());
  
  // Email/password only authentication - no OIDC
  // Session is managed via /api/auth/login and /api/auth/logout routes
  console.log("[Auth] Email/password authentication enabled (OIDC disabled)");
  
  // Redirect old OIDC routes to email/password login
  app.get("/api/login", (req, res) => {
    res.redirect("/login");
  });

  app.get("/api/callback", (req, res) => {
    res.redirect("/login");
  });

  app.get("/api/logout", (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        console.error("Logout error:", err);
      }
      res.clearCookie("connect.sid");
      res.redirect("/login");
    });
  });
}

export const isAuthenticated: RequestHandler = async (req, res, next) => {
  // Session-based authentication check
  if (req.session?.userId) {
    return next();
  }
  
  return res.status(401).json({ message: "Unauthorized" });
};
