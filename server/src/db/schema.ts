
import { serial, text, pgTable, timestamp, numeric, integer, pgEnum } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Enums
export const sleepStageEnum = pgEnum('sleep_stage', ['awake', 'light', 'deep', 'rem']);
export const heartRateContextEnum = pgEnum('heart_rate_context', ['resting', 'active', 'sleep', 'recovery']);
export const insightTypeEnum = pgEnum('insight_type', ['sleep_quality', 'sleep_consistency', 'recovery', 'recommendation']);

// Users table
export const usersTable = pgTable('users', {
  id: serial('id').primaryKey(),
  apple_watch_id: text('apple_watch_id').notNull().unique(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  timezone: text('timezone').notNull().default('UTC'),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
});

// Sleep sessions table
export const sleepSessionsTable = pgTable('sleep_sessions', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull().references(() => usersTable.id),
  start_time: timestamp('start_time').notNull(),
  end_time: timestamp('end_time').notNull(),
  time_in_bed_minutes: integer('time_in_bed_minutes').notNull(),
  time_asleep_minutes: integer('time_asleep_minutes').notNull(),
  sleep_efficiency: numeric('sleep_efficiency', { precision: 5, scale: 2 }).notNull(),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
});

// Sleep stage data table
export const sleepStageDataTable = pgTable('sleep_stage_data', {
  id: serial('id').primaryKey(),
  sleep_session_id: integer('sleep_session_id').notNull().references(() => sleepSessionsTable.id),
  stage: sleepStageEnum('stage').notNull(),
  start_time: timestamp('start_time').notNull(),
  end_time: timestamp('end_time').notNull(),
  duration_minutes: integer('duration_minutes').notNull(),
  created_at: timestamp('created_at').defaultNow().notNull()
});

// Heart rate data table
export const heartRateDataTable = pgTable('heart_rate_data', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull().references(() => usersTable.id),
  recorded_at: timestamp('recorded_at').notNull(),
  heart_rate_bpm: integer('heart_rate_bpm').notNull(),
  context: heartRateContextEnum('context').notNull(),
  created_at: timestamp('created_at').defaultNow().notNull()
});

// Activity data table
export const activityDataTable = pgTable('activity_data', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull().references(() => usersTable.id),
  date: timestamp('date').notNull(),
  steps: integer('steps').notNull(),
  active_calories: numeric('active_calories', { precision: 8, scale: 2 }).notNull(),
  total_calories: numeric('total_calories', { precision: 8, scale: 2 }).notNull(),
  exercise_minutes: integer('exercise_minutes').notNull(),
  stand_hours: integer('stand_hours').notNull(),
  created_at: timestamp('created_at').defaultNow().notNull()
});

// Sleep insights table
export const sleepInsightsTable = pgTable('sleep_insights', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull().references(() => usersTable.id),
  insight_date: timestamp('insight_date').notNull(),
  insight_type: insightTypeEnum('insight_type').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  score: numeric('score', { precision: 5, scale: 2 }),
  created_at: timestamp('created_at').defaultNow().notNull()
});

// Relations
export const usersRelations = relations(usersTable, ({ many }) => ({
  sleepSessions: many(sleepSessionsTable),
  heartRateData: many(heartRateDataTable),
  activityData: many(activityDataTable),
  sleepInsights: many(sleepInsightsTable)
}));

export const sleepSessionsRelations = relations(sleepSessionsTable, ({ one, many }) => ({
  user: one(usersTable, {
    fields: [sleepSessionsTable.user_id],
    references: [usersTable.id]
  }),
  sleepStageData: many(sleepStageDataTable)
}));

export const sleepStageDataRelations = relations(sleepStageDataTable, ({ one }) => ({
  sleepSession: one(sleepSessionsTable, {
    fields: [sleepStageDataTable.sleep_session_id],
    references: [sleepSessionsTable.id]
  })
}));

export const heartRateDataRelations = relations(heartRateDataTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [heartRateDataTable.user_id],
    references: [usersTable.id]
  })
}));

export const activityDataRelations = relations(activityDataTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [activityDataTable.user_id],
    references: [usersTable.id]
  })
}));

export const sleepInsightsRelations = relations(sleepInsightsTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [sleepInsightsTable.user_id],
    references: [usersTable.id]
  })
}));

// Export all tables for relation queries
export const tables = {
  users: usersTable,
  sleepSessions: sleepSessionsTable,
  sleepStageData: sleepStageDataTable,
  heartRateData: heartRateDataTable,
  activityData: activityDataTable,
  sleepInsights: sleepInsightsTable
};
