
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, sleepSessionsTable } from '../db/schema';
import { type GetUserSleepDataInput, type CreateUserInput, type CreateSleepSessionInput } from '../schema';
import { getUserSleepData } from '../handlers/get_user_sleep_data';

describe('getUserSleepData', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Test data
  const testUser: CreateUserInput = {
    apple_watch_id: 'test-watch-123',
    email: 'test@example.com',
    name: 'Test User',
    timezone: 'America/New_York'
  };

  const createSleepSession = async (userId: number, startTime: Date, endTime: Date): Promise<number> => {
    const session: CreateSleepSessionInput = {
      user_id: userId,
      start_time: startTime,
      end_time: endTime,
      time_in_bed_minutes: 480, // 8 hours
      time_asleep_minutes: 420, // 7 hours
      sleep_efficiency: 87.5
    };

    const result = await db.insert(sleepSessionsTable)
      .values({
        ...session,
        sleep_efficiency: session.sleep_efficiency.toString()
      })
      .returning()
      .execute();

    return result[0].id;
  };

  it('should return sleep sessions for a user', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create test sleep sessions
    const now = new Date();
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayEnd = new Date(yesterday);
    yesterdayEnd.setHours(yesterday.getHours() + 8);

    await createSleepSession(userId, yesterday, yesterdayEnd);

    const input: GetUserSleepDataInput = {
      user_id: userId,
      limit: 10
    };

    const result = await getUserSleepData(input);

    expect(result).toHaveLength(1);
    expect(result[0].user_id).toEqual(userId);
    expect(result[0].start_time).toBeInstanceOf(Date);
    expect(result[0].end_time).toBeInstanceOf(Date);
    expect(result[0].time_in_bed_minutes).toEqual(480);
    expect(result[0].time_asleep_minutes).toEqual(420);
    expect(result[0].sleep_efficiency).toEqual(87.5);
    expect(typeof result[0].sleep_efficiency).toBe('number');
  });

  it('should filter by start_date', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create sleep sessions on different dates
    const today = new Date();
    const todayEnd = new Date(today);
    todayEnd.setHours(today.getHours() + 8);

    const threeDaysAgo = new Date(today);
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
    const threeDaysAgoEnd = new Date(threeDaysAgo);
    threeDaysAgoEnd.setHours(threeDaysAgo.getHours() + 8);

    await createSleepSession(userId, threeDaysAgo, threeDaysAgoEnd);
    await createSleepSession(userId, today, todayEnd);

    // Filter to only get sessions from 2 days ago onwards
    const twoDaysAgo = new Date(today);
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

    const input: GetUserSleepDataInput = {
      user_id: userId,
      start_date: twoDaysAgo,
      limit: 10
    };

    const result = await getUserSleepData(input);

    expect(result).toHaveLength(1);
    expect(result[0].start_time.getTime()).toBeGreaterThanOrEqual(twoDaysAgo.getTime());
  });

  it('should filter by end_date', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create sleep sessions on different dates
    const today = new Date();
    const todayEnd = new Date(today);
    todayEnd.setHours(today.getHours() + 8);

    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayEnd = new Date(yesterday);
    yesterdayEnd.setHours(yesterday.getHours() + 8);

    await createSleepSession(userId, yesterday, yesterdayEnd);
    await createSleepSession(userId, today, todayEnd);

    // Filter to only get sessions that started on or before yesterday
    const input: GetUserSleepDataInput = {
      user_id: userId,
      end_date: yesterday,
      limit: 10
    };

    const result = await getUserSleepData(input);

    expect(result).toHaveLength(1);
    expect(result[0].start_time.getTime()).toBeLessThanOrEqual(yesterday.getTime());
  });

  it('should filter by both start_date and end_date', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create sleep sessions across multiple days
    const today = new Date();
    const todayEnd = new Date(today);
    todayEnd.setHours(today.getHours() + 8);

    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayEnd = new Date(yesterday);
    yesterdayEnd.setHours(yesterday.getHours() + 8);

    const threeDaysAgo = new Date(today);
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
    const threeDaysAgoEnd = new Date(threeDaysAgo);
    threeDaysAgoEnd.setHours(threeDaysAgo.getHours() + 8);

    await createSleepSession(userId, threeDaysAgo, threeDaysAgoEnd);
    await createSleepSession(userId, yesterday, yesterdayEnd);
    await createSleepSession(userId, today, todayEnd);

    // Filter to get sessions that started between two days ago and yesterday (inclusive)
    const twoDaysAgo = new Date(today);
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

    const input: GetUserSleepDataInput = {
      user_id: userId,
      start_date: twoDaysAgo,
      end_date: yesterday,
      limit: 10
    };

    const result = await getUserSleepData(input);

    expect(result).toHaveLength(1); // Only yesterday's session should match
    result.forEach(session => {
      expect(session.start_time.getTime()).toBeGreaterThanOrEqual(twoDaysAgo.getTime());
      expect(session.start_time.getTime()).toBeLessThanOrEqual(yesterday.getTime());
    });
  });

  it('should apply limit correctly', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create multiple sleep sessions
    const today = new Date();
    for (let i = 0; i < 5; i++) {
      const sessionStart = new Date(today);
      sessionStart.setDate(sessionStart.getDate() - i);
      const sessionEnd = new Date(sessionStart);
      sessionEnd.setHours(sessionStart.getHours() + 8);

      await createSleepSession(userId, sessionStart, sessionEnd);
    }

    const input: GetUserSleepDataInput = {
      user_id: userId,
      limit: 3
    };

    const result = await getUserSleepData(input);

    expect(result).toHaveLength(3);
  });

  it('should return empty array for non-existent user', async () => {
    const input: GetUserSleepDataInput = {
      user_id: 999,
      limit: 10
    };

    const result = await getUserSleepData(input);

    expect(result).toHaveLength(0);
  });

  it('should order sessions by start_time descending', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create sleep sessions on different dates
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const twoDaysAgo = new Date(today);
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

    const todayEnd = new Date(today);
    todayEnd.setHours(today.getHours() + 8);
    const yesterdayEnd = new Date(yesterday);
    yesterdayEnd.setHours(yesterday.getHours() + 8);
    const twoDaysAgoEnd = new Date(twoDaysAgo);
    twoDaysAgoEnd.setHours(twoDaysAgo.getHours() + 8);

    // Insert in random order
    await createSleepSession(userId, yesterday, yesterdayEnd);
    await createSleepSession(userId, twoDaysAgo, twoDaysAgoEnd);
    await createSleepSession(userId, today, todayEnd);

    const input: GetUserSleepDataInput = {
      user_id: userId,
      limit: 10
    };

    const result = await getUserSleepData(input);

    expect(result).toHaveLength(3);
    // Should be ordered by start_time descending (most recent first)
    expect(result[0].start_time.getTime()).toBeGreaterThan(result[1].start_time.getTime());
    expect(result[1].start_time.getTime()).toBeGreaterThan(result[2].start_time.getTime());
  });
});
