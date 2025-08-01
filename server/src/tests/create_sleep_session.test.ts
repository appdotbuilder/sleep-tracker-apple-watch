
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { sleepSessionsTable, usersTable } from '../db/schema';
import { type CreateSleepSessionInput, type CreateUserInput } from '../schema';
import { createSleepSession } from '../handlers/create_sleep_session';
import { eq } from 'drizzle-orm';

describe('createSleepSession', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testUserId: number;

  beforeEach(async () => {
    // Create a test user first
    const testUserInput: CreateUserInput = {
      apple_watch_id: 'test-watch-123',
      email: 'test@example.com',
      name: 'Test User',
      timezone: 'America/New_York'
    };

    const userResult = await db.insert(usersTable)
      .values(testUserInput)
      .returning()
      .execute();

    testUserId = userResult[0].id;
  });

  const testInput: CreateSleepSessionInput = {
    user_id: 0, // Will be set in each test
    start_time: new Date('2024-01-15T22:30:00Z'),
    end_time: new Date('2024-01-16T06:30:00Z'),
    time_in_bed_minutes: 480,
    time_asleep_minutes: 420,
    sleep_efficiency: 87.5
  };

  it('should create a sleep session', async () => {
    const input = { ...testInput, user_id: testUserId };
    const result = await createSleepSession(input);

    // Basic field validation
    expect(result.user_id).toEqual(testUserId);
    expect(result.start_time).toEqual(new Date('2024-01-15T22:30:00Z'));
    expect(result.end_time).toEqual(new Date('2024-01-16T06:30:00Z'));
    expect(result.time_in_bed_minutes).toEqual(480);
    expect(result.time_asleep_minutes).toEqual(420);
    expect(result.sleep_efficiency).toEqual(87.5);
    expect(typeof result.sleep_efficiency).toBe('number');
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save sleep session to database', async () => {
    const input = { ...testInput, user_id: testUserId };
    const result = await createSleepSession(input);

    // Query database to verify record was saved
    const sessions = await db.select()
      .from(sleepSessionsTable)
      .where(eq(sleepSessionsTable.id, result.id))
      .execute();

    expect(sessions).toHaveLength(1);
    expect(sessions[0].user_id).toEqual(testUserId);
    expect(sessions[0].start_time).toEqual(new Date('2024-01-15T22:30:00Z'));
    expect(sessions[0].end_time).toEqual(new Date('2024-01-16T06:30:00Z'));
    expect(sessions[0].time_in_bed_minutes).toEqual(480);
    expect(sessions[0].time_asleep_minutes).toEqual(420);
    expect(parseFloat(sessions[0].sleep_efficiency)).toEqual(87.5);
    expect(sessions[0].created_at).toBeInstanceOf(Date);
    expect(sessions[0].updated_at).toBeInstanceOf(Date);
  });

  it('should throw error for non-existent user', async () => {
    const input = { ...testInput, user_id: 99999 };

    await expect(createSleepSession(input)).rejects.toThrow(/user with id 99999 not found/i);
  });

  it('should handle edge case sleep efficiency values', async () => {
    // Test with 0% efficiency
    const zeroInput = { ...testInput, user_id: testUserId, sleep_efficiency: 0 };
    const zeroResult = await createSleepSession(zeroInput);
    expect(zeroResult.sleep_efficiency).toEqual(0);
    expect(typeof zeroResult.sleep_efficiency).toBe('number');

    // Test with 100% efficiency
    const perfectInput = { ...testInput, user_id: testUserId, sleep_efficiency: 100 };
    const perfectResult = await createSleepSession(perfectInput);
    expect(perfectResult.sleep_efficiency).toEqual(100);
    expect(typeof perfectResult.sleep_efficiency).toBe('number');
  });

  it('should handle various time zone scenarios', async () => {
    const input = {
      ...testInput,
      user_id: testUserId,
      start_time: new Date('2024-01-15T14:30:00-08:00'), // PST
      end_time: new Date('2024-01-15T22:30:00-08:00')    // PST
    };

    const result = await createSleepSession(input);

    expect(result.start_time).toBeInstanceOf(Date);
    expect(result.end_time).toBeInstanceOf(Date);
    expect(result.start_time.getTime()).toEqual(new Date('2024-01-15T22:30:00Z').getTime());
    expect(result.end_time.getTime()).toEqual(new Date('2024-01-16T06:30:00Z').getTime());
  });
});
