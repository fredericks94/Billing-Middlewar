/**
 * Seed Core Demo Data
 * Creates initial demo data for the Core parallel system
 */

import { db } from "./db";
import { 
  coreEmployees, 
  coreJobs, 
  coreTimeEntries, 
  coreReceipts,
  coreSettings
} from "@shared/schema";
import { eq } from "drizzle-orm";

export async function seedCoreData() {
  console.log("Seeding Core demo data...");
  
  // Check if already seeded
  const existingEmployees = await db.select().from(coreEmployees).limit(1);
  if (existingEmployees.length > 0) {
    console.log("Core data already exists, skipping seed.");
    return;
  }

  // Seed Employees
  const employees = await db.insert(coreEmployees).values([
    {
      firstName: "Mike",
      lastName: "Johnson",
      email: "mike.johnson@crewiq.test",
      phone: "0412 345 678",
      role: "admin",
      hourlyRate: 65,
      overtimeMultiplier: 1.5,
      weeklyOvertimeThreshold: 38,
      allowances: JSON.stringify([
        { name: "Travel Allowance", amount: 25, frequency: "daily" },
        { name: "Tool Allowance", amount: 50, frequency: "weekly" }
      ]),
      isActive: true,
      startDate: new Date("2023-01-15"),
    },
    {
      firstName: "Sarah",
      lastName: "Williams",
      email: "sarah.williams@crewiq.test",
      phone: "0423 456 789",
      role: "estimator",
      hourlyRate: 55,
      overtimeMultiplier: 1.5,
      weeklyOvertimeThreshold: 38,
      allowances: JSON.stringify([]),
      isActive: true,
      startDate: new Date("2023-03-20"),
    },
    {
      firstName: "James",
      lastName: "Brown",
      email: "james.brown@crewiq.test",
      phone: "0434 567 890",
      role: "field_worker",
      hourlyRate: 45,
      overtimeMultiplier: 1.5,
      weeklyOvertimeThreshold: 38,
      allowances: JSON.stringify([
        { name: "Travel Allowance", amount: 25, frequency: "daily" }
      ]),
      isActive: true,
      startDate: new Date("2023-06-01"),
    },
    {
      firstName: "Emily",
      lastName: "Davis",
      email: "emily.davis@crewiq.test",
      phone: "0445 678 901",
      role: "field_worker",
      hourlyRate: 42,
      overtimeMultiplier: 1.5,
      weeklyOvertimeThreshold: 38,
      allowances: JSON.stringify([]),
      isActive: true,
      startDate: new Date("2023-09-10"),
    },
    {
      firstName: "Tom",
      lastName: "Wilson",
      email: "tom.wilson@crewiq.test",
      phone: "0456 789 012",
      role: "field_worker",
      hourlyRate: 40,
      overtimeMultiplier: 1.5,
      weeklyOvertimeThreshold: 38,
      allowances: JSON.stringify([]),
      isActive: false,
      startDate: new Date("2022-05-15"),
    },
  ]).returning();

  console.log(`Seeded ${employees.length} Core employees`);

  // Seed Jobs
  const jobs = await db.insert(coreJobs).values([
    {
      name: "Smith Residence - Kitchen Renovation",
      code: "CORE-001",
      address: "123 Main Street, Sydney NSW 2000",
      latitude: -33.8688,
      longitude: 151.2093,
      status: "active",
    },
    {
      name: "Johnson Commercial Fitout",
      code: "CORE-002",
      address: "456 George Street, Sydney NSW 2000",
      latitude: -33.8672,
      longitude: 151.2070,
      status: "active",
    },
    {
      name: "Williams Home Extension",
      code: "CORE-003",
      address: "789 Parramatta Road, Homebush NSW 2140",
      latitude: -33.8595,
      longitude: 151.0846,
      status: "on_hold",
    },
  ]).returning();

  console.log(`Seeded ${jobs.length} Core jobs`);

  // Seed Time Entries
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  
  const timeEntries = await db.insert(coreTimeEntries).values([
    {
      employeeId: employees[2].id, // James
      jobId: jobs[0].id,
      clockIn: new Date(yesterday.setHours(7, 0, 0, 0)),
      clockOut: new Date(yesterday.setHours(15, 30, 0, 0)),
      clockInLatitude: -33.8688,
      clockInLongitude: 151.2093,
      clockOutLatitude: -33.8688,
      clockOutLongitude: 151.2093,
      breakMinutes: 30,
      travelMinutes: 45,
      entryType: "work",
      status: "approved",
    },
    {
      employeeId: employees[3].id, // Emily
      jobId: jobs[0].id,
      clockIn: new Date(yesterday.setHours(7, 15, 0, 0)),
      clockOut: new Date(yesterday.setHours(16, 0, 0, 0)),
      clockInLatitude: -33.8688,
      clockInLongitude: 151.2093,
      clockOutLatitude: -33.8688,
      clockOutLongitude: 151.2093,
      breakMinutes: 30,
      travelMinutes: 30,
      entryType: "work",
      status: "pending",
    },
    {
      employeeId: employees[2].id, // James - still clocked in today
      jobId: jobs[1].id,
      clockIn: new Date(now.setHours(6, 45, 0, 0)),
      clockOut: null,
      clockInLatitude: -33.8672,
      clockInLongitude: 151.2070,
      breakMinutes: 0,
      travelMinutes: 60,
      entryType: "work",
      status: "pending",
    },
  ]).returning();

  console.log(`Seeded ${timeEntries.length} Core time entries`);

  // Seed Receipts
  const receipts = await db.insert(coreReceipts).values([
    {
      employeeId: employees[2].id,
      jobId: jobs[0].id,
      vendorName: "Bunnings Warehouse",
      receiptDate: yesterday,
      total: 245.50,
      taxAmount: 22.32,
      category: "materials",
      description: "Timber, screws, and fasteners for kitchen renovation",
      aiConfidence: 0.92,
      reviewStatus: "approved",
    },
    {
      employeeId: employees[3].id,
      jobId: jobs[0].id,
      vendorName: "Sydney Tool Co",
      receiptDate: yesterday,
      total: 89.00,
      taxAmount: 8.09,
      category: "tools",
      description: "Replacement drill bits",
      aiConfidence: 0.88,
      reviewStatus: "pending",
    },
    {
      employeeId: employees[2].id,
      jobId: jobs[1].id,
      vendorName: "BP Service Station",
      receiptDate: now,
      total: 125.40,
      taxAmount: 11.40,
      category: "fuel",
      description: "Diesel fuel for work vehicle",
      aiConfidence: 0.95,
      reviewStatus: "pending",
    },
    {
      employeeId: employees[3].id,
      vendorName: "Subway",
      receiptDate: yesterday,
      total: 15.50,
      taxAmount: 1.41,
      category: "meals",
      description: "Lunch on site",
      aiConfidence: 0.78,
      reviewStatus: "needs_review",
    },
  ]).returning();

  console.log(`Seeded ${receipts.length} Core receipts`);

  // Seed Settings
  const settings = await db.insert(coreSettings).values([
    { key: "overtime_threshold", value: JSON.stringify(38), description: "Weekly hours before overtime applies" },
    { key: "overtime_multiplier", value: JSON.stringify(1.5), description: "Overtime rate multiplier" },
    { key: "require_gps", value: JSON.stringify(true), description: "Require GPS for clock in/out" },
    { key: "default_hourly_rate", value: JSON.stringify(35), description: "Default hourly rate for new employees" },
    { key: "mileage_rate", value: JSON.stringify(0.85), description: "Mileage reimbursement per km" },
    { key: "geofence_enabled", value: JSON.stringify(false), description: "Enable geofencing for job sites" },
    { key: "geofence_radius", value: JSON.stringify(100), description: "Geofence radius in meters" },
    { key: "notify_overtime", value: JSON.stringify(true), description: "Send notification on overtime" },
    { key: "notify_missed_clockout", value: JSON.stringify(true), description: "Notify on missed clock out" },
  ]).returning();

  console.log(`Seeded ${settings.length} Core settings`);
  console.log("Core demo data seeded successfully!");
}
