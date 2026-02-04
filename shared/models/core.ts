/**
 * Core System Schema
 * New parallel system with prefixed tables (core_*)
 * Does not touch legacy tables
 */

import { sql } from "drizzle-orm";
import { pgTable, text, varchar, serial, integer, real, timestamp, jsonb, boolean, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Core Roles enum
export const CORE_ROLES = ["admin", "estimator", "field_worker"] as const;
export type CoreRole = typeof CORE_ROLES[number];

// ============================================
// core_employees - Employee profiles with pay rates
// ============================================
export const coreEmployees = pgTable("core_employees", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"), // Reference to existing users table (nullable for now)
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  role: text("role").notNull().default("field_worker"), // admin, estimator, field_worker
  
  // Pay rates
  hourlyRate: real("hourly_rate").default(0),
  overtimeMultiplier: real("overtime_multiplier").default(1.5),
  weeklyOvertimeThreshold: real("weekly_overtime_threshold").default(38), // Hours before overtime kicks in
  
  // Allowances (JSON for flexibility)
  allowances: jsonb("allowances").default(sql`'[]'::jsonb`), // Array of { name, amount, frequency }
  
  // Status
  isActive: boolean("is_active").default(true),
  startDate: timestamp("start_date"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertCoreEmployeeSchema = createInsertSchema(coreEmployees).omit({ id: true, createdAt: true, updatedAt: true });
export type CoreEmployee = typeof coreEmployees.$inferSelect;
export type InsertCoreEmployee = z.infer<typeof insertCoreEmployeeSchema>;

// ============================================
// core_jobs - Minimal job records for time tracking
// ============================================
export const coreJobs = pgTable("core_jobs", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  code: text("code"), // Job code/number
  address: text("address"),
  latitude: real("latitude"),
  longitude: real("longitude"),
  
  // Status
  status: text("status").notNull().default("active"), // active, completed, on_hold
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertCoreJobSchema = createInsertSchema(coreJobs).omit({ id: true, createdAt: true, updatedAt: true });
export type CoreJob = typeof coreJobs.$inferSelect;
export type InsertCoreJob = z.infer<typeof insertCoreJobSchema>;

// ============================================
// core_time_entries - Clock in/out with GPS and breaks
// ============================================
export const coreTimeEntries = pgTable("core_time_entries", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull().references(() => coreEmployees.id),
  jobId: integer("job_id").references(() => coreJobs.id),
  
  // Time tracking
  clockIn: timestamp("clock_in").notNull(),
  clockOut: timestamp("clock_out"),
  
  // GPS data
  clockInLatitude: real("clock_in_latitude"),
  clockInLongitude: real("clock_in_longitude"),
  clockOutLatitude: real("clock_out_latitude"),
  clockOutLongitude: real("clock_out_longitude"),
  
  // Break tracking (minutes)
  breakMinutes: integer("break_minutes").default(0),
  
  // Travel time (separate from work time)
  travelMinutes: integer("travel_minutes").default(0),
  travelMiles: real("travel_miles").default(0),
  
  // Entry type
  entryType: text("entry_type").notNull().default("work"), // work, travel, break
  
  // Notes
  notes: text("notes"),
  
  // Approval
  status: text("status").notNull().default("pending"), // pending, approved, rejected
  approvedBy: integer("approved_by"),
  approvedAt: timestamp("approved_at"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertCoreTimeEntrySchema = createInsertSchema(coreTimeEntries).omit({ id: true, createdAt: true, updatedAt: true });
export type CoreTimeEntry = typeof coreTimeEntries.$inferSelect;
export type InsertCoreTimeEntry = z.infer<typeof insertCoreTimeEntrySchema>;

// ============================================
// core_receipts - AI receipt reader pipeline
// ============================================
export const coreReceipts = pgTable("core_receipts", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").references(() => coreEmployees.id),
  jobId: integer("job_id").references(() => coreJobs.id),
  
  // File storage
  imageUrl: text("image_url"),
  originalFilename: text("original_filename"),
  
  // AI extraction results
  vendorName: text("vendor_name"),
  receiptDate: timestamp("receipt_date"),
  total: real("total"),
  taxAmount: real("tax_amount"),
  category: text("category"), // materials, fuel, meals, tools, etc.
  description: text("description"),
  
  // AI confidence
  aiConfidence: real("ai_confidence"),
  aiRawResponse: jsonb("ai_raw_response"),
  
  // Review workflow
  reviewStatus: text("review_status").notNull().default("pending"), // pending, approved, rejected, needs_review
  reviewedBy: integer("reviewed_by"),
  reviewedAt: timestamp("reviewed_at"),
  reviewNotes: text("review_notes"),
  
  // Manual corrections (if AI was wrong)
  correctedData: jsonb("corrected_data"),
  
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertCoreReceiptSchema = createInsertSchema(coreReceipts).omit({ id: true, createdAt: true, updatedAt: true });
export type CoreReceipt = typeof coreReceipts.$inferSelect;
export type InsertCoreReceipt = z.infer<typeof insertCoreReceiptSchema>;

// ============================================
// core_settings - System settings for Core
// ============================================
export const coreSettings = pgTable("core_settings", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  value: jsonb("value"),
  description: text("description"),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertCoreSettingSchema = createInsertSchema(coreSettings).omit({ id: true, updatedAt: true });
export type CoreSetting = typeof coreSettings.$inferSelect;
export type InsertCoreSetting = z.infer<typeof insertCoreSettingSchema>;
