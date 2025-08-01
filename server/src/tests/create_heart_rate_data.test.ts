
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { heartRateDataTable, usersTable } from '../db/schema';
import { type CreateHeartRateDataInput, type CreateUserInput } from '../schema';
import { createHeartRateData } from '../handlers/create_heart_rate_data';
import { eq } from 'drizzle-orm';

const testUserInput: CreateUserInput = {
  apple_watch_id: 'test-watch-123',
  email: 'test@example.com',
  name: 'Test User',
  timezone: 'America/New_York'
};

const testHeartRateInput: CreateHeartRateDataInput = {
  user_id: 1, // Will be set after user creation
  recorded_at: new Date('2024-01-15T10:30:00Z'),
  heart_rate_bpm: 72,
  context: 'resting'
};

describe('createHeartRateData', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create heart rate data', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values(testUserInput)
      .returning()
      .execute();

    const userId = userResult[0].id;
    const inputWithUserId = { ...testHeartRateInput, user_id: userId };

    const result = await createHeartRateData(inputWithUserId);

    // Basic field validation
    expect(result.user_id).toEqual(userId);
    expect(result.recorded_at).toEqual(testHeartRateInput.recorded_at);
    expect(result.heart_rate_bpm).toEqual(72);
    expect(result.context).toEqual('resting');
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should save heart rate data to database', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values(testUserInput)
      .returning()
      .execute();

    const userId = userResult[0].id;
    const inputWithUserId = { ...testHeartRateInput, user_id: userId };

    const result = await createHeartRateData(inputWithUserId);

    // Query using proper drizzle syntax
    const heartRateData = await db.select()
      .from(heartRateDataTable)
      .where(eq(heartRateDataTable.id, result.id))
      .execute();

    expect(heartRateData).toHaveLength(1);
    expect(heartRateData[0].user_id).toEqual(userId);
    expect(heartRateData[0].recorded_at).toEqual(testHeartRateInput.recorded_at);
    expect(heartRateData[0].heart_rate_bpm).toEqual(72);
    expect(heartRateData[0].context).toEqual('resting');
    expect(heartRateData[0].created_at).toBeInstanceOf(Date);
  });

  it('should throw error for non-existent user', async () => {
    const inputWithInvalidUser = { ...testHeartRateInput, user_id: 999 };

    await expect(createHeartRateData(inputWithInvalidUser)).rejects.toThrow(/User with id 999 not found/i);
  });

  it('should handle different heart rate contexts', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values(testUserInput)
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Test different context values
    const contexts = ['resting', 'active', 'sleep', 'recovery'] as const;
    
    for (const context of contexts) {
      const input = {
        ...testHeartRateInput,
        user_id: userId,
        heart_rate_bpm: 60 + contexts.indexOf(context) * 20, // Different BPM for each context
        context
      };

      const result = await createHeartRateData(input);
      expect(result.context).toEqual(context);
      expect(result.heart_rate_bpm).toEqual(input.heart_rate_bpm);
    }
  });
});
