import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const anthropic = new Anthropic({
  apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL,
});

const gemini = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL,
  },
});

export interface WallSegment {
  wallId?: string;
  length_mm: number;
  length_m?: number;
  wallType: 'internal' | 'external' | 'partition';
  location?: string;
  hasWindow?: boolean;
  hasDoor?: boolean;
  windowCount?: number;
  doorCount?: number;
  dimensionSource?: 'read_from_plan' | 'calculated' | 'estimated';
}

export interface RoomExtraction {
  name: string;
  level: string;
  floorArea?: number;
  ceilingHeight?: number;
  ceilingHeightM?: number;
  wallArea?: number;
  ceilingArea?: number;
  dimensions?: { length: number; width: number };
  walls?: WallSegment[];
  wallPerimeter?: number;
  internalWallsLM?: number;
  externalWallsLM?: number;
  totalWallsLM?: number;
  grossWallArea?: number;
  netWallArea?: number;
  externalAngles?: number;
  internalAngles?: number;
  bulkheads?: string;
  windowCount?: number;
  doorCount?: number;
  windowArea?: number;
  doorArea?: number;
  page?: number;
  confidence?: number;
  source?: string;
  measurementQuality?: 'high' | 'medium' | 'low';
}

export interface EnsembleResult {
  rooms: RoomExtraction[];
  modelResults: {
    openai: RoomExtraction[];
    anthropic: RoomExtraction[];
    gemini?: RoomExtraction[];
  };
  totalRoomsBeforeDedupe: number;
  totalRoomsAfterDedupe: number;
}

function normalizeRoomName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function roomsMatch(a: RoomExtraction, b: RoomExtraction): boolean {
  const nameA = normalizeRoomName(a.name);
  const nameB = normalizeRoomName(b.name);
  const levelA = (a.level || '').toLowerCase();
  const levelB = (b.level || '').toLowerCase();
  const pageA = a.page || 0;
  const pageB = b.page || 0;
  
  // Must be on same page to be considered duplicates
  if (pageA !== pageB && pageA !== 0 && pageB !== 0) return false;
  
  // Exact name match on same level - definite duplicate
  if (nameA === nameB && levelA === levelB) return true;
  
  // For numbered rooms (Bedroom 1, Bathroom 2, etc), require exact match
  const numberedRoomPattern = /\d+$/;
  if (numberedRoomPattern.test(nameA) || numberedRoomPattern.test(nameB)) {
    // Only match if exact same name
    return nameA === nameB && levelA === levelB;
  }
  
  // For non-numbered rooms on same level and page, check area similarity
  if (levelA === levelB) {
    const areaA = a.floorArea || 0;
    const areaB = b.floorArea || 0;
    if (areaA > 0 && areaB > 0) {
      const areaDiff = Math.abs(areaA - areaB) / Math.max(areaA, areaB);
      // Require very close areas (<5%) AND similar names
      if (areaDiff < 0.05 && nameA === nameB) {
        return true;
      }
    }
  }
  
  return false;
}

function mergeRoom(existing: RoomExtraction, newRoom: RoomExtraction): RoomExtraction {
  return {
    name: existing.name.length >= newRoom.name.length ? existing.name : newRoom.name,
    level: existing.level || newRoom.level,
    floorArea: existing.floorArea || newRoom.floorArea,
    ceilingHeight: existing.ceilingHeight || newRoom.ceilingHeight,
    ceilingHeightM: existing.ceilingHeightM || newRoom.ceilingHeightM,
    wallArea: existing.wallArea || newRoom.wallArea,
    ceilingArea: existing.ceilingArea || newRoom.ceilingArea,
    dimensions: existing.dimensions || newRoom.dimensions,
    walls: existing.walls?.length ? existing.walls : newRoom.walls,
    wallPerimeter: existing.wallPerimeter || newRoom.wallPerimeter,
    internalWallsLM: existing.internalWallsLM || newRoom.internalWallsLM,
    externalWallsLM: existing.externalWallsLM || newRoom.externalWallsLM,
    totalWallsLM: existing.totalWallsLM || newRoom.totalWallsLM,
    grossWallArea: existing.grossWallArea || newRoom.grossWallArea,
    netWallArea: existing.netWallArea || newRoom.netWallArea,
    externalAngles: existing.externalAngles || newRoom.externalAngles,
    internalAngles: existing.internalAngles || newRoom.internalAngles,
    bulkheads: existing.bulkheads || newRoom.bulkheads,
    windowCount: existing.windowCount || newRoom.windowCount,
    doorCount: existing.doorCount || newRoom.doorCount,
    windowArea: existing.windowArea || newRoom.windowArea,
    doorArea: existing.doorArea || newRoom.doorArea,
    page: existing.page || newRoom.page,
    confidence: Math.max(existing.confidence || 0, newRoom.confidence || 0),
    source: `${existing.source || ''},${newRoom.source || ''}`.replace(/^,|,$/g, ''),
    measurementQuality: existing.measurementQuality || newRoom.measurementQuality,
  };
}

function deduplicateRooms(allRooms: RoomExtraction[]): RoomExtraction[] {
  const merged: RoomExtraction[] = [];
  
  for (const room of allRooms) {
    let found = false;
    for (let i = 0; i < merged.length; i++) {
      if (roomsMatch(merged[i], room)) {
        merged[i] = mergeRoom(merged[i], room);
        found = true;
        break;
      }
    }
    if (!found) {
      merged.push({ ...room });
    }
  }
  
  return merged;
}

const ROOM_EXTRACTION_PROMPT = `You are an AI construction takeoff system like TOGAL.AI. Your mission is to measure EVERY WALL SEGMENT on this floor plan.

==== STEP 1: IDENTIFY ALL ROOMS ====
Scan the entire plan and list every labeled space:
LIVING: Living, Lounge, Family, Rumpus, Theatre, Great Room, Games, Sitting
DINING: Dining, Meals, Breakfast, Nook  
KITCHEN: Kitchen, Scullery, Butler's Pantry, Kitchenette
BEDROOMS: Bed 1, Bed 2, Bed 3, Bed 4, Bed 5, Master, Main Bedroom, Guest
WET AREAS: Bath, Bathroom, Ensuite, En-suite, WC, Powder Room, Toilet, PWD, Laundry
STORAGE: WIR, Walk-in Robe, Robe, Wardrobe, BIR, Linen, Store, Pantry, Cellar
CIRCULATION: Entry, Foyer, Hall, Hallway, Corridor, Lobby, Landing, Stair, Passage
OTHER: Garage, Carport, Alfresco, Patio, Porch, Study, Office

==== STEP 2: TRACE EVERY WALL SEGMENT ====
For EACH room, trace the perimeter and measure EVERY wall:

**INTERNAL WALLS** = Walls SHARED with another room (not external facade)
- These are walls between rooms - e.g., wall between Bedroom and Hallway
- Read the dimension text on each segment: "3600" = 3.6m, "4200" = 4.2m

**EXTERNAL WALLS** = Walls on the building exterior (facade walls)
- These form the outer perimeter of the building
- Often thicker on plans (double lines)

For each wall segment, record:
- length_mm: The dimension in millimeters (read from plan)
- length_m: Convert to meters (3600mm = 3.6m)
- wallType: "internal" or "external"
- location: "north", "south", "east", "west" or descriptive
- hasWindow: true if window shown on wall
- hasDoor: true if door shown on wall

==== STEP 3: CALCULATE TOTALS (LIKE TOGAL.AI) ====
For each room, calculate:
- internalWallsLM: Total linear meters of INTERNAL walls only
- externalWallsLM: Total linear meters of EXTERNAL walls only  
- totalWallsLM: Sum of all walls (perimeter)
- grossWallArea: totalWallsLM × ceilingHeight (in m²)
- netWallArea: grossWallArea minus window/door openings

==== DIMENSION READING RULES ====
- "3600" on plan = 3600mm = 3.6 meters
- "2.7" or "2700" = 2.7 meters (context: ceiling heights are 2.4m, 2.7m, 3.0m)
- Room areas shown as "14.5 m²" or "14.5sqm"
- Look for dimension CHAINS along walls - multiple dimensions in a row

==== ANGLE COUNTING ====
- EXTERNAL ANGLES: Corners that protrude INTO the room (for angle beads)
- INTERNAL ANGLES: Standard corners
- Rectangle = 4 internal, 0 external
- L-shape = 6 internal, 2 external

==== MINIMUM EXPECTATIONS ====
A residential floor plan should have 10-20+ rooms including all robes, WC, pantry, etc.
If you find fewer than 8 rooms, LOOK AGAIN.

==== OUTPUT FORMAT ====
{
  "rooms": [
    {
      "name": "<exact label from plan>",
      "level": "<Ground|First|Second|Basement>",
      "floorArea": <m² from plan or calculated>,
      "ceilingHeightM": <height in meters: 2.4, 2.7, 3.0>,
      "dimensions": { "length": <m>, "width": <m> },
      "walls": [
        { "length_mm": 3600, "length_m": 3.6, "wallType": "internal", "location": "north wall", "hasWindow": false, "hasDoor": true },
        { "length_mm": 4200, "length_m": 4.2, "wallType": "external", "location": "east wall", "hasWindow": true, "hasDoor": false }
      ],
      "internalWallsLM": <sum of internal wall lengths in meters>,
      "externalWallsLM": <sum of external wall lengths in meters>,
      "totalWallsLM": <total perimeter in meters>,
      "grossWallArea": <totalWallsLM × ceilingHeightM>,
      "netWallArea": <grossWallArea minus openings>,
      "externalAngles": <count>,
      "internalAngles": <count>,
      "windowCount": <count>,
      "doorCount": <count>,
      "windowArea": <total window area m²>,
      "doorArea": <total door area m²>,
      "confidence": <0.0-1.0>,
      "measurementQuality": "<high|medium|low>"
    }
  ]
}`;

const WALL_MEASUREMENT_PROMPT = `You are measuring walls on a construction floor plan with precision. Focus on extracting EVERY wall dimension.

For each wall segment you can identify:
- roomName: Which room this wall belongs to
- wallId: A unique identifier like "North Wall", "Wall A-B", "External Wall 1"  
- length_mm: The length in millimeters (read from dimension lines)
- height_mm: Wall height in mm (from floor to ceiling, typically 2400, 2700, 3000)
- wallType: "internal" or "external" 
- hasWindow: true/false
- hasDoor: true/false
- windowArea_m2: Total window area on this wall
- doorArea_m2: Total door area on this wall
- netWallArea_m2: Gross wall area minus openings

Read dimension annotations carefully:
- "3600" means 3600mm = 3.6 meters
- "2.7" or "2700" could be 2.7m or 2700mm - use context
- Look for leader lines pointing to dimension text

Return JSON: { "walls": [...], "totalExternalWalls_lm": X, "totalInternalWalls_lm": Y }`;

async function extractWithOpenAI(
  images: Array<{ base64: string; mimeType: string }>,
  pageNumbers: number[]
): Promise<RoomExtraction[]> {
  console.log(`[Ensemble] OpenAI: Analyzing ${images.length} pages...`);
  
  const allRooms: RoomExtraction[] = [];
  
  for (let i = 0; i < images.length; i++) {
    const img = images[i];
    const pageNum = pageNumbers[i];
    
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4.1",
        messages: [
          { role: "system", content: ROOM_EXTRACTION_PROMPT },
          {
            role: "user",
            content: [
              { type: "text", text: `Extract all rooms from page ${pageNum}. Return JSON with rooms array.` },
              {
                type: "image_url",
                image_url: { url: `data:${img.mimeType};base64,${img.base64}`, detail: "high" }
              }
            ]
          }
        ],
        max_tokens: 4000,
        temperature: 0.1,
        response_format: { type: "json_object" }
      });

      const content = response.choices?.[0]?.message?.content || "{}";
      const result = JSON.parse(content);
      const rooms = result.rooms || [];
      
      for (const room of rooms) {
        allRooms.push({
          ...room,
          page: pageNum,
          source: 'openai'
        });
      }
      
      console.log(`[Ensemble] OpenAI page ${pageNum}: ${rooms.length} rooms`);
    } catch (err: any) {
      console.error(`[Ensemble] OpenAI page ${pageNum} error:`, err?.message);
    }
  }
  
  console.log(`[Ensemble] OpenAI total: ${allRooms.length} rooms`);
  return allRooms;
}

async function extractWithAnthropic(
  images: Array<{ base64: string; mimeType: string }>,
  pageNumbers: number[]
): Promise<RoomExtraction[]> {
  console.log(`[Ensemble] Anthropic: Analyzing ${images.length} pages...`);
  
  const allRooms: RoomExtraction[] = [];
  
  for (let i = 0; i < images.length; i++) {
    const img = images[i];
    const pageNum = pageNumbers[i];
    
    try {
      const mediaType = img.mimeType === 'image/png' ? 'image/png' : 
                        img.mimeType === 'image/gif' ? 'image/gif' : 
                        img.mimeType === 'image/webp' ? 'image/webp' : 'image/jpeg';
      
      const response = await anthropic.messages.create({
        model: "claude-sonnet-4-5",
        max_tokens: 4000,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "image",
                source: {
                  type: "base64",
                  media_type: mediaType,
                  data: img.base64
                }
              },
              {
                type: "text",
                text: `${ROOM_EXTRACTION_PROMPT}\n\nExtract all rooms from page ${pageNum}. Return ONLY valid JSON with a "rooms" array, no other text.`
              }
            ]
          }
        ]
      });

      const textContent = response.content.find(c => c.type === 'text');
      const content = textContent?.type === 'text' ? textContent.text : '{}';
      
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const result = JSON.parse(jsonMatch[0]);
        const rooms = result.rooms || [];
        
        for (const room of rooms) {
          allRooms.push({
            ...room,
            page: pageNum,
            source: 'anthropic'
          });
        }
        
        console.log(`[Ensemble] Anthropic page ${pageNum}: ${rooms.length} rooms`);
      }
    } catch (err: any) {
      console.error(`[Ensemble] Anthropic page ${pageNum} error:`, err?.message);
    }
  }
  
  console.log(`[Ensemble] Anthropic total: ${allRooms.length} rooms`);
  return allRooms;
}

async function extractWithGemini(
  images: Array<{ base64: string; mimeType: string }>,
  pageNumbers: number[]
): Promise<RoomExtraction[]> {
  console.log(`[Ensemble] Gemini: Analyzing ${images.length} pages...`);
  
  const allRooms: RoomExtraction[] = [];
  
  for (let i = 0; i < images.length; i++) {
    const img = images[i];
    const pageNum = pageNumbers[i];
    
    try {
      const response = await gemini.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [
          {
            role: "user",
            parts: [
              {
                inlineData: {
                  mimeType: img.mimeType,
                  data: img.base64
                }
              },
              {
                text: `${ROOM_EXTRACTION_PROMPT}\n\nExtract all rooms from page ${pageNum}. Return ONLY valid JSON with a "rooms" array.`
              }
            ]
          }
        ]
      });

      const content = response.text || '{}';
      
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const result = JSON.parse(jsonMatch[0]);
        const rooms = result.rooms || [];
        
        for (const room of rooms) {
          allRooms.push({
            ...room,
            page: pageNum,
            source: 'gemini'
          });
        }
        
        console.log(`[Ensemble] Gemini page ${pageNum}: ${rooms.length} rooms`);
      }
    } catch (err: any) {
      console.error(`[Ensemble] Gemini page ${pageNum} error:`, err?.message);
    }
  }
  
  console.log(`[Ensemble] Gemini total: ${allRooms.length} rooms`);
  return allRooms;
}

export async function extractRoomsWithEnsemble(
  images: Array<{ base64: string; mimeType: string }>,
  pageNumbers: number[]
): Promise<EnsembleResult> {
  console.log(`[Ensemble] Starting 3-model extraction for ${images.length} pages (OpenAI + Anthropic + Gemini)...`);
  
  // Run all three models in parallel for maximum coverage
  const [openaiResult, anthropicResult, geminiResult] = await Promise.allSettled([
    extractWithOpenAI(images, pageNumbers),
    extractWithAnthropic(images, pageNumbers),
    extractWithGemini(images, pageNumbers)
  ]);
  
  // Handle results with proper error tracking
  const openaiRooms = openaiResult.status === 'fulfilled' ? openaiResult.value : [];
  const anthropicRooms = anthropicResult.status === 'fulfilled' ? anthropicResult.value : [];
  const geminiRooms = geminiResult.status === 'fulfilled' ? geminiResult.value : [];
  
  // Log warnings for model failures or zero results
  if (openaiResult.status === 'rejected') {
    console.warn(`[Ensemble] OpenAI model FAILED:`, openaiResult.reason);
  } else if (openaiRooms.length === 0) {
    console.warn(`[Ensemble] OpenAI returned 0 rooms - may indicate extraction issue`);
  }
  
  if (anthropicResult.status === 'rejected') {
    console.warn(`[Ensemble] Anthropic model FAILED:`, anthropicResult.reason);
  } else if (anthropicRooms.length === 0) {
    console.warn(`[Ensemble] Anthropic returned 0 rooms - may indicate extraction issue`);
  }
  
  if (geminiResult.status === 'rejected') {
    console.warn(`[Ensemble] Gemini model FAILED:`, geminiResult.reason);
  } else if (geminiRooms.length === 0) {
    console.warn(`[Ensemble] Gemini returned 0 rooms - may indicate extraction issue`);
  }
  
  const allRooms = [...openaiRooms, ...anthropicRooms, ...geminiRooms];
  console.log(`[Ensemble] Total rooms before dedupe: ${allRooms.length} (OpenAI: ${openaiRooms.length}, Anthropic: ${anthropicRooms.length}, Gemini: ${geminiRooms.length})`);
  
  // Only dedupe if we have rooms from multiple sources
  const dedupedRooms = allRooms.length > 0 ? deduplicateRooms(allRooms) : [];
  console.log(`[Ensemble] Total rooms after dedupe: ${dedupedRooms.length}`);
  
  // Log unique rooms found by each model
  const allOtherRooms = [...anthropicRooms, ...geminiRooms];
  const openaiOnlyRooms = openaiRooms.filter(r => 
    !allOtherRooms.some(a => normalizeRoomName(a.name) === normalizeRoomName(r.name) && a.page === r.page)
  );
  const anthropicOnlyRooms = anthropicRooms.filter(r => 
    ![...openaiRooms, ...geminiRooms].some(o => normalizeRoomName(o.name) === normalizeRoomName(r.name) && o.page === r.page)
  );
  const geminiOnlyRooms = geminiRooms.filter(r => 
    ![...openaiRooms, ...anthropicRooms].some(o => normalizeRoomName(o.name) === normalizeRoomName(r.name) && o.page === r.page)
  );
  
  if (openaiOnlyRooms.length > 0) {
    console.log(`[Ensemble] OpenAI-only rooms: ${openaiOnlyRooms.map(r => r.name).join(', ')}`);
  }
  if (anthropicOnlyRooms.length > 0) {
    console.log(`[Ensemble] Anthropic-only rooms: ${anthropicOnlyRooms.map(r => r.name).join(', ')}`);
  }
  if (geminiOnlyRooms.length > 0) {
    console.log(`[Ensemble] Gemini-only rooms: ${geminiOnlyRooms.map(r => r.name).join(', ')}`);
  }
  
  return {
    rooms: dedupedRooms,
    modelResults: {
      openai: openaiRooms,
      anthropic: anthropicRooms,
      gemini: geminiRooms
    },
    totalRoomsBeforeDedupe: allRooms.length,
    totalRoomsAfterDedupe: dedupedRooms.length
  };
}
