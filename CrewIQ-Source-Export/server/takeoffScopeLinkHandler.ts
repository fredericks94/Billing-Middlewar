import type { Express } from "express";
import { db } from "./db";
import { takeoffItems, scopeItems, takeoffs } from "@shared/schema";
import { eq, and } from "drizzle-orm";

const TAKEOFF_V2_ENABLED = process.env.TAKEOFF_V2_ENABLED === "true";

export function registerTakeoffScopeLinkRoutes(app: Express) {
  if (!TAKEOFF_V2_ENABLED) return;

  app.post("/api/takeoff-items/:itemId/link-scope", async (req, res) => {
    try {
      const itemId = parseInt(req.params.itemId);
      if (isNaN(itemId)) {
        return res.status(400).json({ error: "Invalid item ID" });
      }

      const { scopeItemId } = req.body;
      if (!scopeItemId || isNaN(parseInt(scopeItemId))) {
        return res.status(400).json({ error: "scopeItemId required" });
      }

      const [item] = await db.select().from(takeoffItems).where(eq(takeoffItems.id, itemId));
      if (!item) {
        return res.status(404).json({ error: "Takeoff item not found" });
      }

      const [scope] = await db.select().from(scopeItems).where(eq(scopeItems.id, parseInt(scopeItemId)));
      if (!scope) {
        return res.status(404).json({ error: "Scope item not found" });
      }

      await db.update(takeoffItems)
        .set({ scopeItemId: parseInt(scopeItemId), updatedAt: new Date() })
        .where(eq(takeoffItems.id, itemId));

      await db.update(scopeItems)
        .set({ validatedQuantity: Number(item.totalQuantity) || 0, updatedAt: new Date() })
        .where(eq(scopeItems.id, parseInt(scopeItemId)));

      console.log(`[TakeoffScopeLink] Linked takeoff item ${itemId} to scope item ${scopeItemId}, synced quantity: ${item.totalQuantity}`);

      res.json({ success: true, scopeItemId: parseInt(scopeItemId) });
    } catch (error) {
      console.error("Error linking takeoff item to scope:", error);
      res.status(500).json({ error: "Failed to link scope item" });
    }
  });

  app.post("/api/takeoff-items/:itemId/create-scope", async (req, res) => {
    try {
      const itemId = parseInt(req.params.itemId);
      if (isNaN(itemId)) {
        return res.status(400).json({ error: "Invalid item ID" });
      }

      const [item] = await db.select().from(takeoffItems).where(eq(takeoffItems.id, itemId));
      if (!item) {
        return res.status(404).json({ error: "Takeoff item not found" });
      }

      const [takeoff] = await db.select().from(takeoffs).where(eq(takeoffs.id, item.takeoffId));
      if (!takeoff || !takeoff.jobId) {
        return res.status(400).json({ error: "Takeoff has no associated job" });
      }

      const [newScope] = await db.insert(scopeItems).values({
        jobId: takeoff.jobId,
        name: item.name,
        unit: item.unit,
        category: item.category || undefined,
        validatedQuantity: Number(item.totalQuantity) || 0,
        status: "validated",
        isManuallyAdded: true,
      }).returning();

      await db.update(takeoffItems)
        .set({ scopeItemId: newScope.id, updatedAt: new Date() })
        .where(eq(takeoffItems.id, itemId));

      console.log(`[TakeoffScopeLink] Created scope item ${newScope.id} from takeoff item ${itemId}`);

      res.json({ success: true, scopeItem: newScope });
    } catch (error) {
      console.error("Error creating scope item from takeoff:", error);
      res.status(500).json({ error: "Failed to create scope item" });
    }
  });

  app.delete("/api/takeoff-items/:itemId/unlink-scope", async (req, res) => {
    try {
      const itemId = parseInt(req.params.itemId);
      if (isNaN(itemId)) {
        return res.status(400).json({ error: "Invalid item ID" });
      }

      await db.update(takeoffItems)
        .set({ scopeItemId: null, updatedAt: new Date() })
        .where(eq(takeoffItems.id, itemId));

      console.log(`[TakeoffScopeLink] Unlinked takeoff item ${itemId} from scope`);

      res.json({ success: true });
    } catch (error) {
      console.error("Error unlinking scope item:", error);
      res.status(500).json({ error: "Failed to unlink scope item" });
    }
  });

  app.get("/api/jobs/:jobId/scope-items-for-linking", async (req, res) => {
    try {
      const { jobId } = req.params;
      if (!jobId) {
        return res.status(400).json({ error: "jobId required" });
      }

      const items = await db.select({
        id: scopeItems.id,
        name: scopeItems.name,
        unit: scopeItems.unit,
        category: scopeItems.category,
        validatedQuantity: scopeItems.validatedQuantity,
      }).from(scopeItems).where(and(
        eq(scopeItems.jobId, jobId),
        eq(scopeItems.isDeleted, false)
      ));

      res.json(items);
    } catch (error) {
      console.error("Error fetching scope items for linking:", error);
      res.status(500).json({ error: "Failed to fetch scope items" });
    }
  });
}

export async function syncTakeoffItemToScope(itemId: number, newQuantity: number) {
  if (!TAKEOFF_V2_ENABLED) return;
  
  try {
    const [item] = await db.select().from(takeoffItems).where(eq(takeoffItems.id, itemId));
    if (!item || !item.scopeItemId) return;

    await db.update(scopeItems)
      .set({ validatedQuantity: newQuantity, updatedAt: new Date() })
      .where(eq(scopeItems.id, item.scopeItemId));

    console.log(`[TakeoffScopeLink] Auto-synced scope item ${item.scopeItemId} quantity to ${newQuantity}`);
  } catch (error) {
    console.error("Error syncing takeoff item to scope:", error);
  }
}
