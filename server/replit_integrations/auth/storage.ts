import { users, companies, passwordResetTokens, type User, type UpsertUser, type Company, type InsertCompany, type PasswordResetToken } from "@shared/models/auth";
import { db } from "../../db";
import { eq } from "drizzle-orm";
import crypto from "crypto";

export interface IAuthStorage {
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  getUserByEmail(email: string): Promise<User | null>;
  createCompany(data: InsertCompany): Promise<Company>;
  createUser(data: { email: string; password: string; firstName: string; lastName: string; companyId: string; role: string }): Promise<User>;
  getPasswordResetToken(token: string): Promise<PasswordResetToken | null>;
  createPasswordResetToken(userId: string): Promise<string>;
  markPasswordResetTokenUsed(token: string): Promise<void>;
  updateUserPassword(userId: string, hashedPassword: string): Promise<void>;
}

class AuthStorage implements IAuthStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | null> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || null;
  }

  async createCompany(data: InsertCompany): Promise<Company> {
    const [company] = await db
      .insert(companies)
      .values(data)
      .returning();
    return company;
  }

  async createUser(data: { email: string; password: string; firstName: string; lastName: string; companyId: string; role: string }): Promise<User> {
    const [user] = await db
      .insert(users)
      .values({
        email: data.email,
        password: data.password,
        firstName: data.firstName,
        lastName: data.lastName,
        companyId: data.companyId,
        role: data.role,
        isActive: true,
        emailVerified: false,
      })
      .returning();
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const existingById = userData.id 
      ? (await db.select().from(users).where(eq(users.id, userData.id)))[0]
      : undefined;
    const existingByEmail = userData.email 
      ? (await db.select().from(users).where(eq(users.email, userData.email)))[0]
      : undefined;
    
    if (existingById && userData.id) {
      const [user] = await db
        .update(users)
        .set({
          ...userData,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userData.id))
        .returning();
      return user;
    }
    
    if (existingByEmail && userData.email) {
      const { id: _, ...updateData } = userData;
      const [user] = await db
        .update(users)
        .set({
          ...updateData,
          updatedAt: new Date(),
        })
        .where(eq(users.email, userData.email))
        .returning();
      return user;
    }
    
    const [user] = await db
      .insert(users)
      .values(userData)
      .returning();
    return user;
  }

  async getPasswordResetToken(token: string): Promise<PasswordResetToken | null> {
    const [resetToken] = await db
      .select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.token, token));
    return resetToken || null;
  }

  async createPasswordResetToken(userId: string): Promise<string> {
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour from now

    await db.insert(passwordResetTokens).values({
      userId,
      token,
      expiresAt,
    });

    return token;
  }

  async markPasswordResetTokenUsed(token: string): Promise<void> {
    await db
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(eq(passwordResetTokens.token, token));
  }

  async updateUserPassword(userId: string, hashedPassword: string): Promise<void> {
    await db
      .update(users)
      .set({ 
        password: hashedPassword,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
  }
}

export const authStorage = new AuthStorage();
