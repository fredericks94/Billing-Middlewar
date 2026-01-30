import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const anthropic = new Anthropic({
  apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL,
});

export interface RoomExtraction {
  name: string;
  level: string;
  floorArea?: number;
  ceilingHeight?: number;
  wallArea?: number;
  ceilingArea?: number;
  dimensions?: { length: number; width: number };
  page?: number;
  confidence?: number;
  source?: string;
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
    wallArea: existing.wallArea || newRoom.wallArea,
    ceilingArea: existing.ceilingArea || newRoom.ceilingArea,
    dimensions: existing.dimensions || newRoom.dimensions,
    page: existing.page || newRoom.page,
    confidence: Math.max(existing.confidence || 0, newRoom.confidence || 0),
    source: `${existing.source || ''},${newRoom.source || ''}`.replace(/^,|,$/g, ''),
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

const ROOM_EXTRACTION_PROMPT = `You are analyzing a construction floor plan image. Extract ALL rooms and spaces visible on this page.

For EACH room/space, provide:
- name: The room label exactly as shown (e.g., "Living Room", "Bedroom 1", "Kitchen", "Bathroom", "Ensuite", "Study", "Garage", "Entry", "Hallway", "WC", "Laundry", "Pantry", "Robe", "WIR")
- level: The floor level (e.g., "Ground", "First", "Second", "Lower Ground", "Upper")
- floorArea: Floor area in square meters if dimensions are visible
- ceilingHeight: Ceiling height in millimeters if noted
- dimensions: Length and width in meters if visible

IMPORTANT:
- Extract EVERY room, even small ones like WC, Robe, Pantry
- Include hallways, entries, and circulation spaces
- Look for room labels and dimension annotations
- Extract measurements from dimension lines when visible
- If you see multiple levels on the same page, include all rooms

Return JSON: { "rooms": [...] }`;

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

export async function extractRoomsWithEnsemble(
  images: Array<{ base64: string; mimeType: string }>,
  pageNumbers: number[]
): Promise<EnsembleResult> {
  console.log(`[Ensemble] Starting multi-model extraction for ${images.length} pages...`);
  
  // Run both models in parallel
  const [openaiResult, anthropicResult] = await Promise.allSettled([
    extractWithOpenAI(images, pageNumbers),
    extractWithAnthropic(images, pageNumbers)
  ]);
  
  // Handle results with proper error tracking
  const openaiRooms = openaiResult.status === 'fulfilled' ? openaiResult.value : [];
  const anthropicRooms = anthropicResult.status === 'fulfilled' ? anthropicResult.value : [];
  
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
  
  const allRooms = [...openaiRooms, ...anthropicRooms];
  console.log(`[Ensemble] Total rooms before dedupe: ${allRooms.length}`);
  
  // Only dedupe if we have rooms from multiple sources
  const dedupedRooms = allRooms.length > 0 ? deduplicateRooms(allRooms) : [];
  console.log(`[Ensemble] Total rooms after dedupe: ${dedupedRooms.length}`);
  
  // Log unique rooms found by each model
  const openaiOnlyRooms = openaiRooms.filter(r => 
    !anthropicRooms.some(a => normalizeRoomName(a.name) === normalizeRoomName(r.name) && a.page === r.page)
  );
  const anthropicOnlyRooms = anthropicRooms.filter(r => 
    !openaiRooms.some(o => normalizeRoomName(o.name) === normalizeRoomName(r.name) && o.page === r.page)
  );
  
  if (openaiOnlyRooms.length > 0) {
    console.log(`[Ensemble] OpenAI-only rooms: ${openaiOnlyRooms.map(r => r.name).join(', ')}`);
  }
  if (anthropicOnlyRooms.length > 0) {
    console.log(`[Ensemble] Anthropic-only rooms: ${anthropicOnlyRooms.map(r => r.name).join(', ')}`);
  }
  
  return {
    rooms: dedupedRooms,
    modelResults: {
      openai: openaiRooms,
      anthropic: anthropicRooms
    },
    totalRoomsBeforeDedupe: allRooms.length,
    totalRoomsAfterDedupe: dedupedRooms.length
  };
}
