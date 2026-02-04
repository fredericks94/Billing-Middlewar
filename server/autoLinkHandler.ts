import type { Express } from "express";
import { db } from "./db";
import { 
  takeoffMeasurements, 
  takeoffItems, 
  takeoffShapes, 
  takeoffMeasurementLinks,
  type TakeoffMeasurement,
  type TakeoffItem,
} from "@shared/schema";
import { eq, and, inArray, sql } from "drizzle-orm";
import { randomUUID } from "crypto";

const TAKEOFF_V2_ENABLED = process.env.TAKEOFF_V2_ENABLED === "true";

interface MatchResult {
  measurementId: number;
  measurement: TakeoffMeasurement;
  matchedItemId: number | null;
  matchedItem: TakeoffItem | null;
  confidence: "high" | "needs_review" | "no_match";
  matchReason: string;
  candidates: TakeoffItem[];
}

interface AutoLinkSummary {
  batchId: string;
  totalMeasurements: number;
  highConfidenceLinked: number;
  needsReview: number;
  noMatch: number;
  needsReviewItems: MatchResult[];
}

function normalizeString(s: string | null | undefined): string {
  if (!s) return "";
  return s.toLowerCase().trim().replace(/\s+/g, " ");
}

function buildMatchKey(m: { level?: string | null; room?: string | null; category?: string | null; itemType?: string | null; unit?: string | null }): string {
  return [
    normalizeString(m.level),
    normalizeString(m.room),
    normalizeString(m.category),
    normalizeString(m.itemType),
    normalizeString(m.unit),
  ].join("|");
}

function findMatchingItems(measurement: TakeoffMeasurement, items: TakeoffItem[]): MatchResult {
  const measurementKey = buildMatchKey(measurement);
  
  const candidates = items.filter(item => {
    const itemKey = buildMatchKey(item);
    return itemKey === measurementKey;
  });

  if (candidates.length === 1) {
    return {
      measurementId: measurement.id,
      measurement,
      matchedItemId: candidates[0].id,
      matchedItem: candidates[0],
      confidence: "high",
      matchReason: `Exact match on level/room/category/itemType/unit`,
      candidates,
    };
  } else if (candidates.length > 1) {
    return {
      measurementId: measurement.id,
      measurement,
      matchedItemId: null,
      matchedItem: null,
      confidence: "needs_review",
      matchReason: `Multiple items match (${candidates.length}): ${candidates.map(c => c.name).join(", ")}`,
      candidates,
    };
  } else {
    return {
      measurementId: measurement.id,
      measurement,
      matchedItemId: null,
      matchedItem: null,
      confidence: "no_match",
      matchReason: `No items match criteria: level=${measurement.level}, room=${measurement.room}, category=${measurement.category}, itemType=${measurement.itemType}, unit=${measurement.unit}`,
      candidates: [],
    };
  }
}

async function createShapeFromMeasurement(measurement: TakeoffMeasurement, itemId: number): Promise<number | null> {
  const coordinates = measurement.coordinates as { type: string; points: { x: number; y: number }[] } | null;
  if (!coordinates || !coordinates.points) {
    return null;
  }

  const shapeTypeMap: Record<string, string> = {
    "line": "line",
    "rectangle": "rectangle",
    "polygon": "polygon",
    "perimeter": "polygon",
    "point": "point",
    "count": "point",
  };
  const shapeType = shapeTypeMap[coordinates.type] || "polygon";

  const [newShape] = await db.insert(takeoffShapes).values({
    itemId,
    pageId: measurement.pageId,
    shapeType,
    coordinates: {
      type: shapeType as "polygon" | "line" | "point" | "rectangle",
      points: coordinates.points,
    },
    calculatedValue: measurement.value,
    mmPerPx: measurement.mmPerPx || null,
    label: measurement.name,
    notes: `Auto-linked from measurement #${measurement.id}`,
  }).returning();

  return newShape?.id || null;
}

async function recalculateItemTotal(itemId: number): Promise<number> {
  const shapes = await db.select().from(takeoffShapes).where(eq(takeoffShapes.itemId, itemId));
  const total = shapes.reduce((sum, s) => sum + (s.calculatedValue || 0), 0);
  
  await db.update(takeoffItems)
    .set({ totalQuantity: total, updatedAt: new Date() })
    .where(eq(takeoffItems.id, itemId));
  
  return total;
}

export function registerAutoLinkRoutes(app: Express) {
  if (!TAKEOFF_V2_ENABLED) return;

  app.post("/api/takeoffs/:takeoffId/auto-link", async (req, res) => {
    try {
      const takeoffId = parseInt(req.params.takeoffId);
      if (isNaN(takeoffId)) {
        return res.status(400).json({ error: "Invalid takeoff ID" });
      }

      const batchId = randomUUID();
      const createdBy = (req as any).session?.userId || null;

      const measurements = await db.select().from(takeoffMeasurements).where(eq(takeoffMeasurements.takeoffId, takeoffId));
      const items = await db.select().from(takeoffItems).where(eq(takeoffItems.takeoffId, takeoffId));

      const existingLinks = await db.select().from(takeoffMeasurementLinks).where(eq(takeoffMeasurementLinks.takeoffId, takeoffId));
      const linkedMeasurementIds = new Set(existingLinks.map(l => l.takeoffMeasurementId));

      const unlinkMeasurements = measurements.filter(m => !linkedMeasurementIds.has(m.id));

      const matchResults: MatchResult[] = unlinkMeasurements.map(m => findMatchingItems(m, items));

      const highConfidence = matchResults.filter(r => r.confidence === "high");
      const needsReview = matchResults.filter(r => r.confidence === "needs_review");
      const noMatch = matchResults.filter(r => r.confidence === "no_match");

      let linkedCount = 0;
      const linkedItemIds = new Set<number>();

      for (const result of highConfidence) {
        if (!result.matchedItemId || !result.matchedItem) continue;
        
        if (result.matchedItem.isLocked) {
          result.confidence = "needs_review";
          result.matchReason = `Item is locked: ${result.matchedItem.name}`;
          needsReview.push(result);
          continue;
        }

        const shapeId = await createShapeFromMeasurement(result.measurement, result.matchedItemId);
        
        await db.insert(takeoffMeasurementLinks).values({
          takeoffId,
          takeoffMeasurementId: result.measurementId,
          takeoffItemId: result.matchedItemId,
          takeoffShapeId: shapeId,
          confidence: "high",
          matchReason: result.matchReason,
          batchId,
          createdBy,
        });

        linkedItemIds.add(result.matchedItemId);
        linkedCount++;
      }

      for (const itemId of linkedItemIds) {
        await recalculateItemTotal(itemId);
      }

      const summary: AutoLinkSummary = {
        batchId,
        totalMeasurements: unlinkMeasurements.length,
        highConfidenceLinked: linkedCount,
        needsReview: needsReview.length + noMatch.length,
        noMatch: noMatch.length,
        needsReviewItems: [...needsReview, ...noMatch].map(r => ({
          ...r,
          candidates: r.candidates.map(c => ({ ...c })),
        })),
      };

      console.log(`[AutoLink] Takeoff ${takeoffId}: batch ${batchId}, linked ${linkedCount} high-confidence, ${needsReview.length} need review, ${noMatch.length} no match`);

      res.json(summary);
    } catch (error) {
      console.error("Error in auto-link:", error);
      res.status(500).json({ error: "Failed to auto-link measurements" });
    }
  });

  app.post("/api/takeoffs/:takeoffId/link-measurements", async (req, res) => {
    try {
      const takeoffId = parseInt(req.params.takeoffId);
      if (isNaN(takeoffId)) {
        return res.status(400).json({ error: "Invalid takeoff ID" });
      }

      const { links } = req.body as { links: { measurementId: number; itemId: number }[] };
      if (!links || !Array.isArray(links)) {
        return res.status(400).json({ error: "links array required" });
      }

      const batchId = randomUUID();
      const createdBy = (req as any).session?.userId || null;

      const measurementIds = links.map(l => l.measurementId);
      const measurements = await db.select()
        .from(takeoffMeasurements)
        .where(and(
          eq(takeoffMeasurements.takeoffId, takeoffId),
          inArray(takeoffMeasurements.id, measurementIds)
        ));

      const measurementMap = new Map(measurements.map(m => [m.id, m]));

      const results: { measurementId: number; itemId: number; shapeId: number | null; success: boolean; error?: string }[] = [];
      const affectedItemIds = new Set<number>();

      for (const link of links) {
        const measurement = measurementMap.get(link.measurementId);
        if (!measurement) {
          results.push({ measurementId: link.measurementId, itemId: link.itemId, shapeId: null, success: false, error: "Measurement not found" });
          continue;
        }

        const [item] = await db.select().from(takeoffItems).where(eq(takeoffItems.id, link.itemId));
        if (!item) {
          results.push({ measurementId: link.measurementId, itemId: link.itemId, shapeId: null, success: false, error: "Item not found" });
          continue;
        }

        if (item.isLocked) {
          results.push({ measurementId: link.measurementId, itemId: link.itemId, shapeId: null, success: false, error: "Item is locked" });
          continue;
        }

        const existing = await db.select()
          .from(takeoffMeasurementLinks)
          .where(and(
            eq(takeoffMeasurementLinks.takeoffId, takeoffId),
            eq(takeoffMeasurementLinks.takeoffMeasurementId, link.measurementId)
          ));

        if (existing.length > 0) {
          results.push({ measurementId: link.measurementId, itemId: link.itemId, shapeId: null, success: false, error: "Already linked" });
          continue;
        }

        const shapeId = await createShapeFromMeasurement(measurement, link.itemId);

        await db.insert(takeoffMeasurementLinks).values({
          takeoffId,
          takeoffMeasurementId: link.measurementId,
          takeoffItemId: link.itemId,
          takeoffShapeId: shapeId,
          confidence: "high",
          matchReason: "Manual link",
          batchId,
          createdBy,
        });

        affectedItemIds.add(link.itemId);
        results.push({ measurementId: link.measurementId, itemId: link.itemId, shapeId, success: true });
      }

      for (const itemId of affectedItemIds) {
        await recalculateItemTotal(itemId);
      }

      console.log(`[ManualLink] Takeoff ${takeoffId}: batch ${batchId}, linked ${results.filter(r => r.success).length}/${links.length}`);

      res.json({ batchId, results });
    } catch (error) {
      console.error("Error in manual link:", error);
      res.status(500).json({ error: "Failed to link measurements" });
    }
  });

  app.post("/api/takeoffs/:takeoffId/undo-auto-link", async (req, res) => {
    try {
      const takeoffId = parseInt(req.params.takeoffId);
      if (isNaN(takeoffId)) {
        return res.status(400).json({ error: "Invalid takeoff ID" });
      }

      const { batchId } = req.body;
      if (!batchId) {
        return res.status(400).json({ error: "batchId required" });
      }

      const linksToRemove = await db.select()
        .from(takeoffMeasurementLinks)
        .where(and(
          eq(takeoffMeasurementLinks.takeoffId, takeoffId),
          eq(takeoffMeasurementLinks.batchId, batchId)
        ));

      if (linksToRemove.length === 0) {
        return res.status(404).json({ error: "No links found for this batch" });
      }

      const shapeIds = linksToRemove.map(l => l.takeoffShapeId).filter((id): id is number => id !== null);
      const affectedItemIds = new Set(linksToRemove.map(l => l.takeoffItemId));

      if (shapeIds.length > 0) {
        await db.delete(takeoffShapes).where(inArray(takeoffShapes.id, shapeIds));
      }

      await db.delete(takeoffMeasurementLinks)
        .where(and(
          eq(takeoffMeasurementLinks.takeoffId, takeoffId),
          eq(takeoffMeasurementLinks.batchId, batchId)
        ));

      for (const itemId of affectedItemIds) {
        await recalculateItemTotal(itemId);
      }

      console.log(`[UndoAutoLink] Takeoff ${takeoffId}: removed batch ${batchId}, ${linksToRemove.length} links, ${shapeIds.length} shapes`);

      res.json({
        success: true,
        removedLinks: linksToRemove.length,
        removedShapes: shapeIds.length,
        affectedItems: Array.from(affectedItemIds),
      });
    } catch (error) {
      console.error("Error in undo auto-link:", error);
      res.status(500).json({ error: "Failed to undo auto-link" });
    }
  });

  app.get("/api/takeoffs/:takeoffId/measurement-links", async (req, res) => {
    try {
      const takeoffId = parseInt(req.params.takeoffId);
      if (isNaN(takeoffId)) {
        return res.status(400).json({ error: "Invalid takeoff ID" });
      }

      const links = await db.select().from(takeoffMeasurementLinks).where(eq(takeoffMeasurementLinks.takeoffId, takeoffId));

      res.json(links);
    } catch (error) {
      console.error("Error fetching measurement links:", error);
      res.status(500).json({ error: "Failed to fetch measurement links" });
    }
  });

  app.get("/api/takeoffs/:takeoffId/auto-link-batches", async (req, res) => {
    try {
      const takeoffId = parseInt(req.params.takeoffId);
      if (isNaN(takeoffId)) {
        return res.status(400).json({ error: "Invalid takeoff ID" });
      }

      const links = await db.select().from(takeoffMeasurementLinks).where(eq(takeoffMeasurementLinks.takeoffId, takeoffId));

      const batchMap = new Map<string, { batchId: string; createdAt: Date; count: number }>();
      for (const link of links) {
        if (!batchMap.has(link.batchId)) {
          batchMap.set(link.batchId, { batchId: link.batchId, createdAt: link.createdAt, count: 0 });
        }
        batchMap.get(link.batchId)!.count++;
      }

      const batches = Array.from(batchMap.values()).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

      res.json(batches);
    } catch (error) {
      console.error("Error fetching auto-link batches:", error);
      res.status(500).json({ error: "Failed to fetch batches" });
    }
  });
}
