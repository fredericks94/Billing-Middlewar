/**
 * Core System API Routes
 * Parallel system with prefixed tables (core_*)
 * Does not touch legacy tables
 */

import { Router } from "express";
import { db } from "./db";
import { 
  coreEmployees, 
  coreJobs, 
  coreTimeEntries, 
  coreReceipts, 
  coreSettings,
  insertCoreEmployeeSchema,
  insertCoreJobSchema,
  insertCoreTimeEntrySchema,
  insertCoreReceiptSchema,
  insertCoreSettingSchema
} from "@shared/schema";
import { eq, desc } from "drizzle-orm";

const router = Router();

// ============================================
// Core Employees
// ============================================

router.get("/employees", async (req, res) => {
  try {
    const employees = await db.select().from(coreEmployees).orderBy(desc(coreEmployees.createdAt));
    res.json(employees);
  } catch (error: any) {
    console.error("[Core] Error fetching employees:", error);
    res.status(500).json({ error: error.message });
  }
});

router.get("/employees/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [employee] = await db.select().from(coreEmployees).where(eq(coreEmployees.id, id));
    if (!employee) {
      return res.status(404).json({ error: "Employee not found" });
    }
    res.json(employee);
  } catch (error: any) {
    console.error("[Core] Error fetching employee:", error);
    res.status(500).json({ error: error.message });
  }
});

router.post("/employees", async (req, res) => {
  try {
    const data = insertCoreEmployeeSchema.parse(req.body);
    const [employee] = await db.insert(coreEmployees).values(data).returning();
    res.json(employee);
  } catch (error: any) {
    console.error("[Core] Error creating employee:", error);
    res.status(400).json({ error: error.message });
  }
});

router.patch("/employees/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [employee] = await db
      .update(coreEmployees)
      .set({ ...req.body, updatedAt: new Date() })
      .where(eq(coreEmployees.id, id))
      .returning();
    res.json(employee);
  } catch (error: any) {
    console.error("[Core] Error updating employee:", error);
    res.status(400).json({ error: error.message });
  }
});

// ============================================
// Core Jobs
// ============================================

router.get("/jobs", async (req, res) => {
  try {
    const jobs = await db.select().from(coreJobs).orderBy(desc(coreJobs.createdAt));
    res.json(jobs);
  } catch (error: any) {
    console.error("[Core] Error fetching jobs:", error);
    res.status(500).json({ error: error.message });
  }
});

router.post("/jobs", async (req, res) => {
  try {
    const data = insertCoreJobSchema.parse(req.body);
    const [job] = await db.insert(coreJobs).values(data).returning();
    res.json(job);
  } catch (error: any) {
    console.error("[Core] Error creating job:", error);
    res.status(400).json({ error: error.message });
  }
});

// ============================================
// Core Time Entries
// ============================================

router.get("/time-entries", async (req, res) => {
  try {
    const entries = await db.select().from(coreTimeEntries).orderBy(desc(coreTimeEntries.clockIn));
    res.json(entries);
  } catch (error: any) {
    console.error("[Core] Error fetching time entries:", error);
    res.status(500).json({ error: error.message });
  }
});

router.post("/time-entries", async (req, res) => {
  try {
    const data = insertCoreTimeEntrySchema.parse(req.body);
    const [entry] = await db.insert(coreTimeEntries).values(data).returning();
    res.json(entry);
  } catch (error: any) {
    console.error("[Core] Error creating time entry:", error);
    res.status(400).json({ error: error.message });
  }
});

router.patch("/time-entries/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [entry] = await db
      .update(coreTimeEntries)
      .set({ ...req.body, updatedAt: new Date() })
      .where(eq(coreTimeEntries.id, id))
      .returning();
    res.json(entry);
  } catch (error: any) {
    console.error("[Core] Error updating time entry:", error);
    res.status(400).json({ error: error.message });
  }
});

// ============================================
// Core Receipts
// ============================================

router.get("/receipts", async (req, res) => {
  try {
    const receipts = await db.select().from(coreReceipts).orderBy(desc(coreReceipts.createdAt));
    res.json(receipts);
  } catch (error: any) {
    console.error("[Core] Error fetching receipts:", error);
    res.status(500).json({ error: error.message });
  }
});

router.post("/receipts", async (req, res) => {
  try {
    const data = insertCoreReceiptSchema.parse(req.body);
    const [receipt] = await db.insert(coreReceipts).values(data).returning();
    res.json(receipt);
  } catch (error: any) {
    console.error("[Core] Error creating receipt:", error);
    res.status(400).json({ error: error.message });
  }
});

router.patch("/receipts/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [receipt] = await db
      .update(coreReceipts)
      .set({ ...req.body, updatedAt: new Date() })
      .where(eq(coreReceipts.id, id))
      .returning();
    res.json(receipt);
  } catch (error: any) {
    console.error("[Core] Error updating receipt:", error);
    res.status(400).json({ error: error.message });
  }
});

// ============================================
// Core Settings
// ============================================

router.get("/settings", async (req, res) => {
  try {
    const settings = await db.select().from(coreSettings);
    res.json(settings);
  } catch (error: any) {
    console.error("[Core] Error fetching settings:", error);
    res.status(500).json({ error: error.message });
  }
});

router.post("/settings", async (req, res) => {
  try {
    const data = insertCoreSettingSchema.parse(req.body);
    const [setting] = await db.insert(coreSettings).values(data).returning();
    res.json(setting);
  } catch (error: any) {
    console.error("[Core] Error creating setting:", error);
    res.status(400).json({ error: error.message });
  }
});

router.patch("/settings/:key", async (req, res) => {
  try {
    const key = req.params.key;
    const [setting] = await db
      .update(coreSettings)
      .set({ value: req.body.value, updatedAt: new Date() })
      .where(eq(coreSettings.key, key))
      .returning();
    res.json(setting);
  } catch (error: any) {
    console.error("[Core] Error updating setting:", error);
    res.status(400).json({ error: error.message });
  }
});

export default router;
