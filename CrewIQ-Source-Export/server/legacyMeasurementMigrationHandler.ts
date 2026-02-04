import type { Express } from "express";
import { db } from "./db";
import { takeoffMeasurements, takeoffItems, takeoffShapes } from "@shared/schema";
import { eq, sql } from "drizzle-orm";

const TAKEOFF_V2_ENABLED = process.env.TAKEOFF_V2_ENABLED === "true";

export function registerLegacyMeasurementMigrationRoutes(app: Express) {
  if (!TAKEOFF_V2_ENABLED) return;

  // Migrate a legacy measurement into a takeoff item by creating a shape
  app.post("/api/measurements/:measurementId/migrate-to-item", async (req, res) => {
    try {
      const measurementId = parseInt(req.params.measurementId);
      if (isNaN(measurementId)) {
        return res.status(400).json({ error: "Invalid measurement ID" });
      }

      const { targetItemId } = req.body;
      if (!targetItemId || isNaN(parseInt(targetItemId))) {
        return res.status(400).json({ error: "targetItemId required" });
      }

      // Fetch the legacy measurement
      const [measurement] = await db.select().from(takeoffMeasurements).where(eq(takeoffMeasurements.id, measurementId));
      if (!measurement) {
        return res.status(404).json({ error: "Measurement not found" });
      }

      // Fetch the target item
      const [item] = await db.select().from(takeoffItems).where(eq(takeoffItems.id, parseInt(targetItemId)));
      if (!item) {
        return res.status(404).json({ error: "Target takeoff item not found" });
      }

      // Create a shape from the legacy measurement
      const coordinates = measurement.coordinates as { type: string; points: { x: number; y: number }[] } | null;
      if (!coordinates || !coordinates.points) {
        return res.status(400).json({ error: "Measurement has no valid coordinates" });
      }

      // Map measurement type to shape type
      const shapeTypeMap: Record<string, string> = {
        "line": "line",
        "rectangle": "rectangle",
        "polygon": "polygon",
        "perimeter": "polygon",
        "point": "point",
        "count": "point",
      };
      const shapeType = shapeTypeMap[coordinates.type] || "polygon";

      // Create the new shape
      const [newShape] = await db.insert(takeoffShapes).values({
        itemId: parseInt(targetItemId),
        pageId: measurement.pageId,
        shapeType,
        coordinates: {
          type: shapeType as "polygon" | "line" | "point" | "rectangle",
          points: coordinates.points,
        },
        calculatedValue: measurement.value,
        mmPerPx: measurement.mmPerPx || null,
        label: measurement.name,
        notes: `Migrated from legacy measurement #${measurementId}`,
      }).returning();

      // Update item total quantity by recalculating from all shapes
      const shapesForItem = await db.select().from(takeoffShapes).where(eq(takeoffShapes.itemId, parseInt(targetItemId)));
      const newTotal = shapesForItem.reduce((sum, s) => sum + (s.calculatedValue || 0), 0);

      await db.update(takeoffItems)
        .set({ totalQuantity: newTotal, updatedAt: new Date() })
        .where(eq(takeoffItems.id, parseInt(targetItemId)));

      // Mark legacy measurement as migrated (using notes field)
      await db.update(takeoffMeasurements)
        .set({ 
          notes: `[MIGRATED to item #${targetItemId}] ${measurement.notes || ""}`,
          updatedAt: new Date(),
        })
        .where(eq(takeoffMeasurements.id, measurementId));

      console.log(`[LegacyMigration] Migrated measurement ${measurementId} to item ${targetItemId}, created shape ${newShape.id}, new total: ${newTotal}`);

      res.json({ 
        success: true, 
        shape: newShape,
        newItemTotal: newTotal,
      });
    } catch (error) {
      console.error("Error migrating measurement to item:", error);
      res.status(500).json({ error: "Failed to migrate measurement" });
    }
  });

  // Get migration status for a measurement
  app.get("/api/measurements/:measurementId/migration-status", async (req, res) => {
    try {
      const measurementId = parseInt(req.params.measurementId);
      if (isNaN(measurementId)) {
        return res.status(400).json({ error: "Invalid measurement ID" });
      }

      const [measurement] = await db.select().from(takeoffMeasurements).where(eq(takeoffMeasurements.id, measurementId));
      if (!measurement) {
        return res.status(404).json({ error: "Measurement not found" });
      }

      const isMigrated = measurement.notes?.startsWith("[MIGRATED");

      res.json({
        id: measurementId,
        isMigrated,
        notes: measurement.notes,
      });
    } catch (error) {
      console.error("Error checking migration status:", error);
      res.status(500).json({ error: "Failed to check migration status" });
    }
  });
}
