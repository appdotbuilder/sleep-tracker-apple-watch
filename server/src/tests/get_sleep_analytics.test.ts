
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, sleepSessionsTable, sleepStageDataTable } from '../db/schema';
import { type GetSleepAnalyticsInput } from '../schema';
import { getSleepAnalytics } from '../handlers/get_sleep_analytics';

const testInput: GetSleepAnalyticsInput = {
  user_id: 1,
  period: 'week'
};

describe('getSleepAnalytics', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty analytics for non-existent user', async () => {
    await expect(getSleepAnalytics(testInput)).rejects.toThrow(/user.*not found/i);
  });

  it('should return zero analytics when no sleep sessions exist', async () => {
    // Create user first
    await db.insert(usersTable).values({
      apple_watch_id: 'test-watch-123',
      email: 'test@example.com',
      name: 'Test User',
      timezone: 'UTC'
    }).execute();

    const result = await getSleepAnalytics(testInput);

    expect(result.user_id).toEqual(1);
    expect(result.period).toEqual('week');
    expect(result.average_sleep_duration).toEqual(0);
    expect(result.average_sleep_efficiency).toEqual(0);
    expect(result.average_bedtime).toEqual('00:00');
    expect(result.average_wake_time).toEqual('00:00');
    expect(result.sleep_consistency_score).toEqual(0);
    expect(result.total_sessions).toEqual(0);
    expect(result.stage_breakdown.deep_percentage).toEqual(0);
    expect(result.stage_breakdown.light_percentage).toEqual(0);
    expect(result.stage_breakdown.rem_percentage).toEqual(0);
    expect(result.stage_breakdown.awake_percentage).toEqual(0);
  });

  it('should calculate analytics for single sleep session', async () => {
    // Create user
    await db.insert(usersTable).values({
      apple_watch_id: 'test-watch-123',
      email: 'test@example.com',
      name: 'Test User',
      timezone: 'UTC'
    }).execute();

    // Create sleep session within the current week
    const now = new Date();
    const startTime = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000); // 2 days ago
    startTime.setHours(22, 0, 0, 0); // 10 PM
    const endTime = new Date(startTime.getTime() + 8 * 60 * 60 * 1000); // 8 hours later (6 AM)
    
    const sessionResult = await db.insert(sleepSessionsTable).values({
      user_id: 1,
      start_time: startTime,
      end_time: endTime,
      time_in_bed_minutes: 480, // 8 hours
      time_asleep_minutes: 432, // 7.2 hours (90% efficiency)
      sleep_efficiency: '90.00'
    }).returning().execute();

    const sessionId = sessionResult[0].id;

    // Add sleep stage data
    await db.insert(sleepStageDataTable).values([
      {
        sleep_session_id: sessionId,
        stage: 'deep',
        start_time: new Date(startTime.getTime() + 60 * 60 * 1000), // 1 hour after start
        end_time: new Date(startTime.getTime() + 3 * 60 * 60 * 1000), // 3 hours after start
        duration_minutes: 120 // 2 hours deep
      },
      {
        sleep_session_id: sessionId,
        stage: 'light',
        start_time: new Date(startTime.getTime() + 3 * 60 * 60 * 1000),
        end_time: new Date(startTime.getTime() + 6 * 60 * 60 * 1000),
        duration_minutes: 180 // 3 hours light
      },
      {
        sleep_session_id: sessionId,
        stage: 'rem',
        start_time: new Date(startTime.getTime() + 6 * 60 * 60 * 1000),
        end_time: new Date(startTime.getTime() + 8 * 60 * 60 * 1000),
        duration_minutes: 120 // 2 hours REM
      }
    ]).execute();

    const result = await getSleepAnalytics(testInput);

    expect(result.user_id).toEqual(1);
    expect(result.period).toEqual('week');
    expect(result.average_sleep_duration).toEqual(432);
    expect(result.average_sleep_efficiency).toEqual(90.00);
    expect(result.average_bedtime).toEqual('22:00');
    expect(result.average_wake_time).toEqual('06:00');
    expect(result.total_sessions).toEqual(1);
    expect(result.sleep_consistency_score).toEqual(100); // Perfect consistency with 1 session
    
    // Check stage breakdown (420 total minutes of stage data)
    expect(result.stage_breakdown.deep_percentage).toBeCloseTo(28.57, 1); // 120/420
    expect(result.stage_breakdown.light_percentage).toBeCloseTo(42.86, 1); // 180/420
    expect(result.stage_breakdown.rem_percentage).toBeCloseTo(28.57, 1); // 120/420
    expect(result.stage_breakdown.awake_percentage).toEqual(0);
  });

  it('should calculate analytics for multiple sleep sessions', async () => {
    // Create user
    await db.insert(usersTable).values({
      apple_watch_id: 'test-watch-123',
      email: 'test@example.com',
      name: 'Test User',
      timezone: 'UTC'
    }).execute();

    // Create two sleep sessions within current week
    const now = new Date();
    
    // First session - 3 days ago
    const startTime1 = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);
    startTime1.setHours(22, 0, 0, 0);
    const endTime1 = new Date(startTime1.getTime() + 8 * 60 * 60 * 1000);
    
    // Second session - 2 days ago  
    const startTime2 = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
    startTime2.setHours(23, 0, 0, 0);
    const endTime2 = new Date(startTime2.getTime() + 8 * 60 * 60 * 1000);

    const sessions = [
      {
        start_time: startTime1,
        end_time: endTime1,
        time_asleep_minutes: 420, // 7 hours
        sleep_efficiency: '87.50'
      },
      {
        start_time: startTime2,
        end_time: endTime2,
        time_asleep_minutes: 450, // 7.5 hours  
        sleep_efficiency: '93.75'
      }
    ];

    for (const session of sessions) {
      await db.insert(sleepSessionsTable).values({
        user_id: 1,
        ...session,
        time_in_bed_minutes: 480
      }).execute();
    }

    const result = await getSleepAnalytics(testInput);

    expect(result.user_id).toEqual(1);
    expect(result.period).toEqual('week');
    expect(result.average_sleep_duration).toEqual(435); // (420 + 450) / 2
    expect(result.average_sleep_efficiency).toBeCloseTo(90.63, 1); // (87.5 + 93.75) / 2
    expect(result.total_sessions).toEqual(2);
    
    // Bedtimes: 22:00 (1320 min) and 23:00 (1380 min) -> avg 1350 min = 22:30
    expect(result.average_bedtime).toEqual('22:30');
    // Wake times: 06:00 (360 min) and 07:00 (420 min) -> avg 390 min = 06:30
    expect(result.average_wake_time).toEqual('06:30');
    
    // Sleep consistency should be high but not perfect (1 hour difference in bedtime)
    expect(result.sleep_consistency_score).toBeGreaterThan(80);
    expect(result.sleep_consistency_score).toBeLessThan(100);
  });

  it('should filter sessions by different time periods', async () => {
    // Create user
    await db.insert(usersTable).values({
      apple_watch_id: 'test-watch-123',
      email: 'test@example.com',
      name: 'Test User',
      timezone: 'UTC'
    }).execute();

    // Create an old sleep session (outside current week)
    const oldDate = new Date();
    oldDate.setDate(oldDate.getDate() - 10); // 10 days ago
    oldDate.setHours(22, 0, 0, 0);
    
    await db.insert(sleepSessionsTable).values({
      user_id: 1,
      start_time: oldDate,
      end_time: new Date(oldDate.getTime() + 8 * 60 * 60 * 1000), // 8 hours later
      time_in_bed_minutes: 480,
      time_asleep_minutes: 400,
      sleep_efficiency: '83.33'
    }).execute();

    // Test week period (should exclude old session)
    const weekResult = await getSleepAnalytics({ user_id: 1, period: 'week' });
    expect(weekResult.total_sessions).toEqual(0);

    // Test month period (should include old session)
    const monthResult = await getSleepAnalytics({ user_id: 1, period: 'month' });
    expect(monthResult.total_sessions).toEqual(1);
    expect(monthResult.average_sleep_duration).toEqual(400);
  });

  it('should handle sessions without stage data', async () => {
    // Create user
    await db.insert(usersTable).values({
      apple_watch_id: 'test-watch-123',
      email: 'test@example.com',
      name: 'Test User',
      timezone: 'UTC'
    }).execute();

    // Create sleep session within current week, without stage data
    const now = new Date();
    const startTime = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000); // 2 days ago
    startTime.setHours(22, 0, 0, 0);
    const endTime = new Date(startTime.getTime() + 8 * 60 * 60 * 1000);
    
    await db.insert(sleepSessionsTable).values({
      user_id: 1,
      start_time: startTime,
      end_time: endTime,
      time_in_bed_minutes: 480,
      time_asleep_minutes: 420,
      sleep_efficiency: '87.50'
    }).execute();

    const result = await getSleepAnalytics(testInput);

    expect(result.total_sessions).toEqual(1);
    expect(result.average_sleep_duration).toEqual(420);
    // All stage percentages should be 0 when no stage data exists
    expect(result.stage_breakdown.deep_percentage).toEqual(0);
    expect(result.stage_breakdown.light_percentage).toEqual(0);
    expect(result.stage_breakdown.rem_percentage).toEqual(0);
    expect(result.stage_breakdown.awake_percentage).toEqual(0);
  });
});
