import { storage } from "./storage";
import type { InsertQuoteGroup, InsertScopeNode, InsertScopeOutput } from "@shared/schema";

export async function seedScopeData() {
  console.log("Seeding scope builder data...");

  // Check if data already exists
  const existingGroups = await storage.getQuoteGroups();
  if (existingGroups.length > 0) {
    console.log("Scope data already exists, skipping seed.");
    return;
  }

  // Create Quote Groups
  const framingGroup = await storage.createQuoteGroup({
    name: "Framing/Battens",
    description: "Steel framing and batten systems",
    sortOrder: 1,
    isActive: true,
  });

  const insulationGroup = await storage.createQuoteGroup({
    name: "Insulation",
    description: "Thermal and acoustic insulation",
    sortOrder: 2,
    isActive: true,
  });

  const plasteringGroup = await storage.createQuoteGroup({
    name: "Plastering",
    description: "Plasterboard hanging and finishing",
    sortOrder: 3,
    isActive: true,
  });

  console.log("Created quote groups:", framingGroup.id, insulationGroup.id, plasteringGroup.id);

  // ==================== FRAMING/BATTENS ====================
  
  const framingRoot = await storage.createScopeNode({
    parentId: null,
    nodeType: "group",
    label: "Framing & Battens",
    quoteGroupId: framingGroup.id,
    sortOrder: 1,
    isActive: true,
  });

  // Steel Stud Walls
  const steelStudWalls = await storage.createScopeNode({
    parentId: framingRoot.id,
    nodeType: "decision",
    label: "Steel stud walls",
    quoteGroupId: framingGroup.id,
    lineItemCategory: "labour",
    sortOrder: 1,
    isActive: true,
  });

  await storage.createScopeOutput({
    nodeId: steelStudWalls.id,
    templateText: "Supply and install steel stud framing to internal walls as per plan",
    lineItemCategory: "labour",
    lineItemUnit: "lm",
  });

  // Ceiling Battens
  const ceilingBattens = await storage.createScopeNode({
    parentId: framingRoot.id,
    nodeType: "decision",
    label: "Ceiling battens",
    quoteGroupId: framingGroup.id,
    lineItemCategory: "labour",
    sortOrder: 2,
    isActive: true,
  });

  // Ceiling battens type choice
  const battenType = await storage.createScopeNode({
    parentId: ceilingBattens.id,
    nodeType: "choice",
    label: "Batten type",
    quoteGroupId: framingGroup.id,
    sortOrder: 1,
    isActive: true,
  });

  const furringChannel = await storage.createScopeNode({
    parentId: battenType.id,
    nodeType: "option",
    label: "Furring channel",
    quoteGroupId: framingGroup.id,
    sortOrder: 1,
    isActive: true,
  });

  await storage.createScopeOutput({
    nodeId: furringChannel.id,
    templateText: "Supply and install furring channel ceiling battens at 450mm centres",
    lineItemCategory: "labour",
    lineItemUnit: "sqm",
  });

  const topCross = await storage.createScopeNode({
    parentId: battenType.id,
    nodeType: "option",
    label: "Top cross/Top hat",
    quoteGroupId: framingGroup.id,
    sortOrder: 2,
    isActive: true,
  });

  await storage.createScopeOutput({
    nodeId: topCross.id,
    templateText: "Supply and install top cross/top hat ceiling battens at 600mm centres",
    lineItemCategory: "labour",
    lineItemUnit: "sqm",
  });

  // ==================== INSULATION ====================

  const insulationRoot = await storage.createScopeNode({
    parentId: null,
    nodeType: "group",
    label: "Insulation",
    quoteGroupId: insulationGroup.id,
    sortOrder: 2,
    isActive: true,
  });

  // Wall insulation
  const wallInsulation = await storage.createScopeNode({
    parentId: insulationRoot.id,
    nodeType: "decision",
    label: "Wall insulation",
    quoteGroupId: insulationGroup.id,
    lineItemCategory: "materials",
    sortOrder: 1,
    isActive: true,
  });

  // Wall R-value choice
  const wallRValue = await storage.createScopeNode({
    parentId: wallInsulation.id,
    nodeType: "choice",
    label: "R-Value",
    quoteGroupId: insulationGroup.id,
    sortOrder: 1,
    isActive: true,
  });

  const wallR20 = await storage.createScopeNode({
    parentId: wallRValue.id,
    nodeType: "option",
    label: "R2.0",
    quoteGroupId: insulationGroup.id,
    sortOrder: 1,
    isActive: true,
  });

  await storage.createScopeOutput({
    nodeId: wallR20.id,
    templateText: "Supply and install R2.0 wall batts to external walls",
    lineItemCategory: "materials",
    lineItemUnit: "sqm",
  });

  const wallR25 = await storage.createScopeNode({
    parentId: wallRValue.id,
    nodeType: "option",
    label: "R2.5",
    quoteGroupId: insulationGroup.id,
    sortOrder: 2,
    isActive: true,
  });

  await storage.createScopeOutput({
    nodeId: wallR25.id,
    templateText: "Supply and install R2.5 wall batts to external walls",
    lineItemCategory: "materials",
    lineItemUnit: "sqm",
  });

  // Ceiling insulation
  const ceilingInsulation = await storage.createScopeNode({
    parentId: insulationRoot.id,
    nodeType: "decision",
    label: "Ceiling insulation",
    quoteGroupId: insulationGroup.id,
    lineItemCategory: "materials",
    sortOrder: 2,
    isActive: true,
  });

  // Ceiling R-value choice
  const ceilingRValue = await storage.createScopeNode({
    parentId: ceilingInsulation.id,
    nodeType: "choice",
    label: "R-Value",
    quoteGroupId: insulationGroup.id,
    sortOrder: 1,
    isActive: true,
  });

  const ceilingR40 = await storage.createScopeNode({
    parentId: ceilingRValue.id,
    nodeType: "option",
    label: "R4.0",
    quoteGroupId: insulationGroup.id,
    sortOrder: 1,
    isActive: true,
  });

  await storage.createScopeOutput({
    nodeId: ceilingR40.id,
    templateText: "Supply and install R4.0 ceiling batts",
    lineItemCategory: "materials",
    lineItemUnit: "sqm",
  });

  const ceilingR60 = await storage.createScopeNode({
    parentId: ceilingRValue.id,
    nodeType: "option",
    label: "R6.0",
    quoteGroupId: insulationGroup.id,
    sortOrder: 2,
    isActive: true,
  });

  await storage.createScopeOutput({
    nodeId: ceilingR60.id,
    templateText: "Supply and install R6.0 ceiling batts",
    lineItemCategory: "materials",
    lineItemUnit: "sqm",
  });

  // ==================== PLASTERING ====================

  const plasteringRoot = await storage.createScopeNode({
    parentId: null,
    nodeType: "group",
    label: "Plastering",
    quoteGroupId: plasteringGroup.id,
    sortOrder: 3,
    isActive: true,
  });

  // === CEILINGS ===
  const ceilingsGroup = await storage.createScopeNode({
    parentId: plasteringRoot.id,
    nodeType: "group",
    label: "Ceilings",
    quoteGroupId: plasteringGroup.id,
    sortOrder: 1,
    isActive: true,
  });

  // Internal Ceilings
  const internalCeilings = await storage.createScopeNode({
    parentId: ceilingsGroup.id,
    nodeType: "decision",
    label: "Hanging internal ceilings",
    quoteGroupId: plasteringGroup.id,
    lineItemCategory: "labour_hanging",
    sortOrder: 1,
    isActive: true,
  });

  await storage.createScopeOutput({
    nodeId: internalCeilings.id,
    templateText: "Supply and install 10mm plasterboard to internal ceilings",
    lineItemCategory: "labour_hanging",
    lineItemUnit: "sqm",
  });

  // External Ceilings
  const externalCeilings = await storage.createScopeNode({
    parentId: ceilingsGroup.id,
    nodeType: "decision",
    label: "Hanging external ceilings",
    quoteGroupId: plasteringGroup.id,
    lineItemCategory: "labour_hanging",
    sortOrder: 2,
    isActive: true,
  });

  // Board type choice
  const externalBoardType = await storage.createScopeNode({
    parentId: externalCeilings.id,
    nodeType: "choice",
    label: "Board type",
    quoteGroupId: plasteringGroup.id,
    sortOrder: 1,
    isActive: true,
  });

  const wrBoard = await storage.createScopeNode({
    parentId: externalBoardType.id,
    nodeType: "option",
    label: "WR (Water Resistant)",
    quoteGroupId: plasteringGroup.id,
    sortOrder: 1,
    isActive: true,
  });

  // Tearaway option for WR
  const wrTearaway = await storage.createScopeNode({
    parentId: wrBoard.id,
    nodeType: "decision",
    label: "Tearaway to perimeter",
    quoteGroupId: plasteringGroup.id,
    sortOrder: 1,
    isActive: true,
  });

  await storage.createScopeOutput({
    nodeId: wrTearaway.id,
    templateText: "Supply and install WR 10mm to external ceilings, with tearaway bead around the perimeters",
    lineItemCategory: "labour_hanging",
    lineItemUnit: "sqm",
  });

  // WR without tearaway output
  await storage.createScopeOutput({
    nodeId: wrBoard.id,
    templateText: "Supply and install WR 10mm to external ceilings",
    lineItemCategory: "labour_hanging",
    lineItemUnit: "sqm",
  });

  const villaBoard = await storage.createScopeNode({
    parentId: externalBoardType.id,
    nodeType: "option",
    label: "Villaboard",
    quoteGroupId: plasteringGroup.id,
    sortOrder: 2,
    isActive: true,
  });

  await storage.createScopeOutput({
    nodeId: villaBoard.id,
    templateText: "Supply and install 6mm Villaboard to external ceilings",
    lineItemCategory: "labour_hanging",
    lineItemUnit: "sqm",
  });

  // === WALLS ===
  const wallsGroup = await storage.createScopeNode({
    parentId: plasteringRoot.id,
    nodeType: "group",
    label: "Walls",
    quoteGroupId: plasteringGroup.id,
    sortOrder: 2,
    isActive: true,
  });

  // Internal Walls
  const internalWalls = await storage.createScopeNode({
    parentId: wallsGroup.id,
    nodeType: "decision",
    label: "Hanging internal walls",
    quoteGroupId: plasteringGroup.id,
    lineItemCategory: "labour_hanging",
    sortOrder: 1,
    isActive: true,
  });

  await storage.createScopeOutput({
    nodeId: internalWalls.id,
    templateText: "Supply and install 10mm plasterboard to internal walls",
    lineItemCategory: "labour_hanging",
    lineItemUnit: "sqm",
  });

  // Wet Areas
  const wetAreas = await storage.createScopeNode({
    parentId: wallsGroup.id,
    nodeType: "decision",
    label: "Wet area walls",
    quoteGroupId: plasteringGroup.id,
    lineItemCategory: "labour_hanging",
    sortOrder: 2,
    isActive: true,
  });

  // Wet area board choice
  const wetAreaBoard = await storage.createScopeNode({
    parentId: wetAreas.id,
    nodeType: "choice",
    label: "Board type",
    quoteGroupId: plasteringGroup.id,
    sortOrder: 1,
    isActive: true,
  });

  const wrWetArea = await storage.createScopeNode({
    parentId: wetAreaBoard.id,
    nodeType: "option",
    label: "WR (Water Resistant)",
    quoteGroupId: plasteringGroup.id,
    sortOrder: 1,
    isActive: true,
  });

  await storage.createScopeOutput({
    nodeId: wrWetArea.id,
    templateText: "Supply and install WR 10mm to wet area walls",
    lineItemCategory: "labour_hanging",
    lineItemUnit: "sqm",
  });

  const aquaCheck = await storage.createScopeNode({
    parentId: wetAreaBoard.id,
    nodeType: "option",
    label: "AquaCheck",
    quoteGroupId: plasteringGroup.id,
    sortOrder: 2,
    isActive: true,
  });

  await storage.createScopeOutput({
    nodeId: aquaCheck.id,
    templateText: "Supply and install AquaCheck to wet area walls",
    lineItemCategory: "labour_hanging",
    lineItemUnit: "sqm",
  });

  // === FINISHING ===
  const finishingGroup = await storage.createScopeNode({
    parentId: plasteringRoot.id,
    nodeType: "group",
    label: "Finishing",
    quoteGroupId: plasteringGroup.id,
    sortOrder: 3,
    isActive: true,
  });

  // Ceiling Finishing
  const ceilingFinishing = await storage.createScopeNode({
    parentId: finishingGroup.id,
    nodeType: "decision",
    label: "Ceiling finishing/trowelling",
    quoteGroupId: plasteringGroup.id,
    lineItemCategory: "labour_trowelling",
    sortOrder: 1,
    isActive: true,
  });

  // Finish level choice
  const ceilingFinishLevel = await storage.createScopeNode({
    parentId: ceilingFinishing.id,
    nodeType: "choice",
    label: "Finish level",
    quoteGroupId: plasteringGroup.id,
    sortOrder: 1,
    isActive: true,
  });

  const level4Ceiling = await storage.createScopeNode({
    parentId: ceilingFinishLevel.id,
    nodeType: "option",
    label: "Level 4 (Standard)",
    quoteGroupId: plasteringGroup.id,
    sortOrder: 1,
    isActive: true,
  });

  await storage.createScopeOutput({
    nodeId: level4Ceiling.id,
    templateText: "Flush and sand all ceiling joints to Level 4 finish",
    lineItemCategory: "labour_trowelling",
    lineItemUnit: "sqm",
  });

  const level5Ceiling = await storage.createScopeNode({
    parentId: ceilingFinishLevel.id,
    nodeType: "option",
    label: "Level 5 (Premium)",
    quoteGroupId: plasteringGroup.id,
    sortOrder: 2,
    isActive: true,
  });

  await storage.createScopeOutput({
    nodeId: level5Ceiling.id,
    templateText: "Flush and sand all ceiling joints to Level 5 finish with skim coat",
    lineItemCategory: "labour_trowelling",
    lineItemUnit: "sqm",
  });

  // Wall Finishing
  const wallFinishing = await storage.createScopeNode({
    parentId: finishingGroup.id,
    nodeType: "decision",
    label: "Wall finishing/trowelling",
    quoteGroupId: plasteringGroup.id,
    lineItemCategory: "labour_trowelling",
    sortOrder: 2,
    isActive: true,
  });

  // Wall finish level choice
  const wallFinishLevel = await storage.createScopeNode({
    parentId: wallFinishing.id,
    nodeType: "choice",
    label: "Finish level",
    quoteGroupId: plasteringGroup.id,
    sortOrder: 1,
    isActive: true,
  });

  const level4Wall = await storage.createScopeNode({
    parentId: wallFinishLevel.id,
    nodeType: "option",
    label: "Level 4 (Standard)",
    quoteGroupId: plasteringGroup.id,
    sortOrder: 1,
    isActive: true,
  });

  await storage.createScopeOutput({
    nodeId: level4Wall.id,
    templateText: "Flush and sand all wall joints to Level 4 finish",
    lineItemCategory: "labour_trowelling",
    lineItemUnit: "sqm",
  });

  const level5Wall = await storage.createScopeNode({
    parentId: wallFinishLevel.id,
    nodeType: "option",
    label: "Level 5 (Premium)",
    quoteGroupId: plasteringGroup.id,
    sortOrder: 2,
    isActive: true,
  });

  await storage.createScopeOutput({
    nodeId: level5Wall.id,
    templateText: "Flush and sand all wall joints to Level 5 finish with skim coat",
    lineItemCategory: "labour_trowelling",
    lineItemUnit: "sqm",
  });

  // === CORNICES ===
  const cornicesGroup = await storage.createScopeNode({
    parentId: plasteringRoot.id,
    nodeType: "group",
    label: "Cornices",
    quoteGroupId: plasteringGroup.id,
    sortOrder: 4,
    isActive: true,
  });

  // Cornice type
  const corniceInstall = await storage.createScopeNode({
    parentId: cornicesGroup.id,
    nodeType: "decision",
    label: "Cornice installation",
    quoteGroupId: plasteringGroup.id,
    lineItemCategory: "labour",
    sortOrder: 1,
    isActive: true,
  });

  // Cornice type choice
  const corniceType = await storage.createScopeNode({
    parentId: corniceInstall.id,
    nodeType: "choice",
    label: "Cornice profile",
    quoteGroupId: plasteringGroup.id,
    sortOrder: 1,
    isActive: true,
  });

  const cove55 = await storage.createScopeNode({
    parentId: corniceType.id,
    nodeType: "option",
    label: "55mm Cove",
    quoteGroupId: plasteringGroup.id,
    sortOrder: 1,
    isActive: true,
  });

  await storage.createScopeOutput({
    nodeId: cove55.id,
    templateText: "Supply and install 55mm cove cornice throughout",
    lineItemCategory: "labour",
    lineItemUnit: "lm",
  });

  const cove75 = await storage.createScopeNode({
    parentId: corniceType.id,
    nodeType: "option",
    label: "75mm Cove",
    quoteGroupId: plasteringGroup.id,
    sortOrder: 2,
    isActive: true,
  });

  await storage.createScopeOutput({
    nodeId: cove75.id,
    templateText: "Supply and install 75mm cove cornice throughout",
    lineItemCategory: "labour",
    lineItemUnit: "lm",
  });

  const cove90 = await storage.createScopeNode({
    parentId: corniceType.id,
    nodeType: "option",
    label: "90mm Cove",
    quoteGroupId: plasteringGroup.id,
    sortOrder: 3,
    isActive: true,
  });

  await storage.createScopeOutput({
    nodeId: cove90.id,
    templateText: "Supply and install 90mm cove cornice throughout",
    lineItemCategory: "labour",
    lineItemUnit: "lm",
  });

  const squareSet = await storage.createScopeNode({
    parentId: corniceType.id,
    nodeType: "option",
    label: "Square Set",
    quoteGroupId: plasteringGroup.id,
    sortOrder: 4,
    isActive: true,
  });

  await storage.createScopeOutput({
    nodeId: squareSet.id,
    templateText: "Supply and install square set junctions to all ceiling/wall intersections",
    lineItemCategory: "labour",
    lineItemUnit: "lm",
  });

  // === MATERIALS ===
  const materialsGroup = await storage.createScopeNode({
    parentId: plasteringRoot.id,
    nodeType: "group",
    label: "Materials",
    quoteGroupId: plasteringGroup.id,
    sortOrder: 5,
    isActive: true,
  });

  const plasterboardMaterials = await storage.createScopeNode({
    parentId: materialsGroup.id,
    nodeType: "decision",
    label: "Plasterboard supply",
    quoteGroupId: plasteringGroup.id,
    lineItemCategory: "materials",
    sortOrder: 1,
    isActive: true,
  });

  await storage.createScopeOutput({
    nodeId: plasterboardMaterials.id,
    templateText: "Supply all plasterboard materials as per specification",
    lineItemCategory: "materials",
    lineItemUnit: "sqm",
  });

  const sundries = await storage.createScopeNode({
    parentId: materialsGroup.id,
    nodeType: "decision",
    label: "Sundries and consumables",
    quoteGroupId: plasteringGroup.id,
    lineItemCategory: "materials",
    sortOrder: 2,
    isActive: true,
  });

  await storage.createScopeOutput({
    nodeId: sundries.id,
    templateText: "Supply all sundries including screws, adhesive, joint compound, paper tape, and corner beads",
    lineItemCategory: "materials",
    lineItemUnit: "each",
  });

  console.log("Scope builder data seeded successfully!");
}
