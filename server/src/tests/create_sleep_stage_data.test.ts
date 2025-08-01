
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { sleepStageDataTable, sleepSessionsTable, usersTable } from '../db/schema';
import { type CreateSleepStageDataInput, type CreateUserInput, type CreateSleepSessionInput } from '../schema';
import { createSleepStageData } from '../handlers/create_sleep_stage_data';
import { eq } from 'drizzle-orm';

// Test user data
const testUser: CreateUserInput = {
  apple_watch_id: 'test-watch-123',
  email: 'test@example.com',
  name: 'Test User',
  timezone: 'America/New_York'
};

// Test sleep session data
const testSleepSession: CreateSleepSessionInput = {
  user_id: 1, // Will be set after user creation
  start_time: new Date('2024-01-01T22:00:00Z'),
  end_time: new Date('2024-01-02T06:00:00Z'),
  time_in_bed_minutes: 480,
  time_asleep_minutes: 420,
  sleep_efficiency: 87.5
};

// Test sleep stage data
const testInput: CreateSleepStageDataInput = {
  sleep_session_id: 1, // Will be set after sleep session creation
  stage: 'deep',
  start_time: new Date('2024-01-01T23:00:00Z'),
  end_time: new Date('2024-01-01T23:30:00Z'),
  duration_minutes: 30
};

describe('createSleepStageData', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create sleep stage data', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    // Create prerequisite sleep session
    const sessionResult = await db.insert(sleepSessionsTable)
      .values({
        ...testSleepSession,
        user_id: userResult[0].id,
        sleep_efficiency: testSleepSession.sleep_efficiency.toString()
      })
      .returning()
      .execute();

    const input = {
      ...testInput,
      sleep_session_id: sessionResult[0].id
    };

    const result = await createSleepStageData(input);

    // Basic field validation
    expect(result.sleep_session_id).toEqual(sessionResult[0].id);
    expect(result.stage).toEqual('deep');
    expect(result.start_time).toEqual(new Date('2024-01-01T23:00:00Z'));
    expect(result.end_time).toEqual(new Date('2024-01-01T23:30:00Z'));
    expect(result.duration_minutes).toEqual(30);
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should save sleep stage data to database', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    // Create prerequisite sleep session
    const sessionResult = await db.insert(sleepSessionsTable)
      .values({
        ...testSleepSession,
        user_id: userResult[0].id,
        sleep_efficiency: testSleepSession.sleep_efficiency.toString()
      })
      .returning()
      .execute();

    const input = {
      ...testInput,
      sleep_session_id: sessionResult[0].id
    };

    const result = await createSleepStageData(input);

    // Query to verify data was saved
    const sleepStageData = await db.select()
      .from(sleepStageDataTable)
      .where(eq(sleepStageDataTable.id, result.id))
      .execute();

    expect(sleepStageData).toHaveLength(1);
    expect(sleepStageData[0].sleep_session_id).toEqual(sessionResult[0].id);
    expect(sleepStageData[0].stage).toEqual('deep');
    expect(sleepStageData[0].start_time).toEqual(new Date('2024-01-01T23:00:00Z'));
    expect(sleepStageData[0].end_time).toEqual(new Date('2024-01-01T23:30:00Z'));
    expect(sleepStageData[0].duration_minutes).toEqual(30);
    expect(sleepStageData[0].created_at).toBeInstanceOf(Date);
  });

  it('should throw error for non-existent sleep session', async () => {
    const input = {
      ...testInput,
      sleep_session_id: 999 // Non-existent sleep session ID
    };

    await expect(createSleepStageData(input)).rejects.toThrow(/sleep session.*not found/i);
  });

  it('should handle different sleep stages correctly', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    // Create prerequisite sleep session
    const sessionResult = await db.insert(sleepSessionsTable)
      .values({
        ...testSleepSession,
        user_id: userResult[0].id,
        sleep_efficiency: testSleepSession.sleep_efficiency.toString()
      })
      .returning()
      .execute();

    const stages = ['awake', 'light', 'deep', 'rem'] as const;

    for (const stage of stages) {
      const input = {
        ...testInput,
        sleep_session_id: sessionResult[0].id,
        stage: stage
      };

      const result = await createSleepStageData(input);
      expect(result.stage).toEqual(stage);
      expect(result.sleep_session_id).toEqual(sessionResult[0].id);
    }
  });
});
