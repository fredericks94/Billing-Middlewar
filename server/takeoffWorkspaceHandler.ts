import type { Express } from "express";
import { db } from "./db";
import { takeoffs, takeoffPages, takeoffMeasurements, takeoffItems, takeoffShapes } from "@shared/schema";
import type { TakeoffWorkspaceDataV1, TakeoffWorkspaceDataV2, TakeoffWorkspaceItem, TakeoffWorkspaceShape, TakeoffWorkspacePage } from "@shared/schema";
import { eq } from "drizzle-orm";

const TAKEOFF_V2_ENABLED = process.env.TAKEOFF_V2_ENABLED === "true";

export function registerTakeoffWorkspaceRoutes(app: Express) {
  app.get("/api/takeoffs/:takeoffId/workspace-data", async (req, res) => {
    try {
      const takeoffId = parseInt(req.params.takeoffId);
      if (isNaN(takeoffId)) {
        return res.status(400).json({ error: "Invalid takeoff ID" });
      }

      const takeoff = await db.select().from(takeoffs).where(eq(takeoffs.id, takeoffId)).limit(1);
      if (takeoff.length === 0) {
        return res.status(404).json({ error: "Takeoff not found" });
      }

      const pages = await db.select().from(takeoffPages).where(eq(takeoffPages.takeoffId, takeoffId));
      const workspacePages: TakeoffWorkspacePage[] = pages.map(p => ({
        id: p.id,
        takeoffId: p.takeoffId,
        pageNumber: p.pageNumber,
        label: p.pageName || null,
        isCalibrated: p.pixelsPerUnit !== null,
        scaleValue: p.pixelsPerUnit,
        scaleUnit: p.scaleUnit,
        imageUrl: null,
      }));

      if (TAKEOFF_V2_ENABLED) {
        const items = await db.select().from(takeoffItems).where(eq(takeoffItems.takeoffId, takeoffId));
        const allShapes = await db.select().from(takeoffShapes);
        const itemIds = items.map(i => i.id);
        const shapesForTakeoff = allShapes.filter(s => itemIds.includes(s.itemId));

        const workspaceItems: TakeoffWorkspaceItem[] = items.map(item => {
          const itemShapes = shapesForTakeoff.filter(s => s.itemId === item.id);
          const shapes: TakeoffWorkspaceShape[] = itemShapes.map(s => ({
            id: s.id,
            itemId: s.itemId,
            pageId: s.pageId,
            shapeType: s.shapeType,
            points: s.coordinates?.points || [],
            label: null,
            calculatedValue: s.calculatedValue || 0,
          }));

          return {
            id: item.id,
            takeoffId: item.takeoffId,
            level: item.level,
            room: item.room,
            category: item.category,
            itemType: item.itemType,
            name: item.name,
            unit: item.unit,
            color: item.color,
            totalQuantity: Number(item.totalQuantity) || 0,
            sortOrder: item.sortOrder || 0,
            isLocked: item.isLocked || false,
            scopeItemId: item.scopeItemId || null,
            shapes,
          };
        });

        const response: TakeoffWorkspaceDataV2 = {
          version: 2,
          takeoffId,
          items: workspaceItems,
          pages: workspacePages,
        };
        return res.json(response);
      } else {
        const measurements = await db.select().from(takeoffMeasurements).where(eq(takeoffMeasurements.takeoffId, takeoffId));

        const response: TakeoffWorkspaceDataV1 = {
          version: 1,
          takeoffId,
          measurements,
          pages: workspacePages,
        };
        return res.json(response);
      }
    } catch (error) {
      console.error("Error fetching workspace data:", error);
      res.status(500).json({ error: "Failed to fetch workspace data" });
    }
  });
}
