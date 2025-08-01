
import { z } from 'zod';

// Sleep stage enum
export const sleepStageEnum = z.enum(['awake', 'light', 'deep', 'rem']);
export type SleepStage = z.infer<typeof sleepStageEnum>;

// User schema
export const userSchema = z.object({
  id: z.number(),
  apple_watch_id: z.string(),
  email: z.string().email(),
  name: z.string(),
  timezone: z.string(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type User = z.infer<typeof userSchema>;

// Sleep session schema
export const sleepSessionSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  start_time: z.coerce.date(),
  end_time: z.coerce.date(),
  time_in_bed_minutes: z.number().int(),
  time_asleep_minutes: z.number().int(),
  sleep_efficiency: z.number(), // Percentage (0-100)
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type SleepSession = z.infer<typeof sleepSessionSchema>;

// Sleep stage data schema
export const sleepStageDataSchema = z.object({
  id: z.number(),
  sleep_session_id: z.number(),
  stage: sleepStageEnum,
  start_time: z.coerce.date(),
  end_time: z.coerce.date(),
  duration_minutes: z.number().int(),
  created_at: z.coerce.date()
});

export type SleepStageData = z.infer<typeof sleepStageDataSchema>;

// Heart rate data schema
export const heartRateDataSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  recorded_at: z.coerce.date(),
  heart_rate_bpm: z.number().int(),
  context: z.enum(['resting', 'active', 'sleep', 'recovery']),
  created_at: z.coerce.date()
});

export type HeartRateData = z.infer<typeof heartRateDataSchema>;

// Activity data schema
export const activityDataSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  date: z.coerce.date(),
  steps: z.number().int(),
  active_calories: z.number(),
  total_calories: z.number(),
  exercise_minutes: z.number().int(),
  stand_hours: z.number().int(),
  created_at: z.coerce.date()
});

export type ActivityData = z.infer<typeof activityDataSchema>;

// Sleep insights schema
export const sleepInsightSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  insight_date: z.coerce.date(),
  insight_type: z.enum(['sleep_quality', 'sleep_consistency', 'recovery', 'recommendation']),
  title: z.string(),
  description: z.string(),
  score: z.number().nullable(), // 0-100 score for quantifiable insights
  created_at: z.coerce.date()
});

export type SleepInsight = z.infer<typeof sleepInsightSchema>;

// Input schemas for creating records
export const createUserInputSchema = z.object({
  apple_watch_id: z.string(),
  email: z.string().email(),
  name: z.string(),
  timezone: z.string().default('UTC')
});

export type CreateUserInput = z.infer<typeof createUserInputSchema>;

export const createSleepSessionInputSchema = z.object({
  user_id: z.number(),
  start_time: z.coerce.date(),
  end_time: z.coerce.date(),
  time_in_bed_minutes: z.number().int().nonnegative(),
  time_asleep_minutes: z.number().int().nonnegative(),
  sleep_efficiency: z.number().min(0).max(100)
});

export type CreateSleepSessionInput = z.infer<typeof createSleepSessionInputSchema>;

export const createSleepStageDataInputSchema = z.object({
  sleep_session_id: z.number(),
  stage: sleepStageEnum,
  start_time: z.coerce.date(),
  end_time: z.coerce.date(),
  duration_minutes: z.number().int().nonnegative()
});

export type CreateSleepStageDataInput = z.infer<typeof createSleepStageDataInputSchema>;

export const createHeartRateDataInputSchema = z.object({
  user_id: z.number(),
  recorded_at: z.coerce.date(),
  heart_rate_bpm: z.number().int().positive(),
  context: z.enum(['resting', 'active', 'sleep', 'recovery'])
});

export type CreateHeartRateDataInput = z.infer<typeof createHeartRateDataInputSchema>;

export const createActivityDataInputSchema = z.object({
  user_id: z.number(),
  date: z.coerce.date(),
  steps: z.number().int().nonnegative(),
  active_calories: z.number().nonnegative(),
  total_calories: z.number().nonnegative(),
  exercise_minutes: z.number().int().nonnegative(),
  stand_hours: z.number().int().min(0).max(24)
});

export type CreateActivityDataInput = z.infer<typeof createActivityDataInputSchema>;

// Query schemas
export const getUserSleepDataInputSchema = z.object({
  user_id: z.number(),
  start_date: z.coerce.date().optional(),
  end_date: z.coerce.date().optional(),
  limit: z.number().int().positive().default(30)
});

export type GetUserSleepDataInput = z.infer<typeof getUserSleepDataInputSchema>;

export const getSleepAnalyticsInputSchema = z.object({
  user_id: z.number(),
  period: z.enum(['week', 'month', 'quarter', 'year']).default('month')
});

export type GetSleepAnalyticsInput = z.infer<typeof getSleepAnalyticsInputSchema>;

// Analytics response schemas
export const sleepAnalyticsSchema = z.object({
  user_id: z.number(),
  period: z.string(),
  average_sleep_duration: z.number(),
  average_sleep_efficiency: z.number(),
  average_bedtime: z.string(), // Time format HH:MM
  average_wake_time: z.string(), // Time format HH:MM
  sleep_consistency_score: z.number(), // 0-100
  total_sessions: z.number().int(),
  stage_breakdown: z.object({
    deep_percentage: z.number(),
    light_percentage: z.number(),
    rem_percentage: z.number(),
    awake_percentage: z.number()
  })
});

export type SleepAnalytics = z.infer<typeof sleepAnalyticsSchema>;
