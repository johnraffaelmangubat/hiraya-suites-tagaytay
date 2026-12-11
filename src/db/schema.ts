import { date, index, pgTable, uuid, varchar, integer, text, timestamp } from "drizzle-orm/pg-core";

export const blockedDates = pgTable("blocked_dates", {
  id: uuid("id").defaultRandom().primaryKey(),
  unitId: varchar("unit_id", { length: 20 }).notNull(),
  date: date("date").notNull(),
  reason: varchar("reason", { length: 100 }).notNull().default("Sample reservation"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("blocked_unit_date_idx").on(table.unitId, table.date)]);

export const inquiries = pgTable("inquiries", {
  id: uuid("id").defaultRandom().primaryKey(),
  unitId: varchar("unit_id", { length: 20 }).notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  email: varchar("email", { length: 254 }).notNull(),
  phone: varchar("phone", { length: 30 }),
  guests: integer("guests").notNull().default(2),
  checkIn: date("check_in"),
  checkOut: date("check_out"),
  message: text("message").notNull(),
  estimatedTotal: integer("estimated_total"),
  status: varchar("status", { length: 30 }).notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("inquiries_created_at_idx").on(table.createdAt), index("inquiries_unit_idx").on(table.unitId)]);

export const parkingReservations = pgTable("parking_reservations", {
  id: uuid("id").defaultRandom().primaryKey(),
  parkingId: varchar("parking_id", { length: 40 }).notNull(),
  driverName: varchar("driver_name", { length: 240 }).notNull(),
  plateNumber: varchar("plate_number", { length: 100 }).notNull(),
  towerUnit: varchar("tower_unit", { length: 80 }).notNull(),
  bookedBy: varchar("booked_by", { length: 120 }).notNull(),
  bookingPlatform: varchar("booking_platform", { length: 80 }).notNull(),
  vehicleType: varchar("vehicle_type", { length: 20 }).notNull(),
  quantity: integer("quantity").notNull().default(1),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("confirmed"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("parking_reservations_dates_idx").on(table.parkingId, table.startDate, table.endDate), index("parking_reservations_status_idx").on(table.status)]);

export const parkingBlocks = pgTable("parking_blocks", {
  id: uuid("id").defaultRandom().primaryKey(),
  parkingId: varchar("parking_id", { length: 40 }).notNull(),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  reason: varchar("reason", { length: 200 }).notNull().default("Unavailable"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("parking_blocks_dates_idx").on(table.parkingId, table.startDate, table.endDate)]);
