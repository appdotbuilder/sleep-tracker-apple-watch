
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, heartRateDataTable } from '../db/schema';
import { type CreateUserInput, type CreateHeartRateDataInput } from '../schema';
import { getHeartRateTrends } from '../handlers/get_heart_rate_trends';

// Test data
const testUser: CreateUserInput = {
  apple_watch_id: 'test-watch-123',
  email: 'test@example.com',
  name: 'Test User',
  timezone: 'UTC'
};

const createTestHeartRateData = (userId: number, daysAgo: number, context: 'resting' | 'active' | 'sleep' | 'recovery' = 'resting'): CreateHeartRateDataInput => {
  const recordedAt = new Date();
  recordedAt.setDate(recordedAt.getDate() - daysAgo);
  
  return {
    user_id: userId,
    recorded_at: recordedAt,
    heart_rate_bpm: 70 + Math.floor(Math.random() * 30), // Random BPM between 70-100
    context
  };
};

describe('getHeartRateTrends', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return heart rate trends for user', async () => {
    // Create user first
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create heart rate data for the last 3 days
    const heartRateData1 = createTestHeartRateData(userId, 1, 'resting');
    const heartRateData2 = createTestHeartRateData(userId, 2, 'active');
    const heartRateData3 = createTestHeartRateData(userId, 3, 'sleep');

    await db.insert(heartRateDataTable)
      .values([heartRateData1, heartRateData2, heartRateData3])
      .execute();

    // Get heart rate trends
    const result = await getHeartRateTrends(userId, 7);

    // Should return all 3 records
    expect(result).toHaveLength(3);
    
    // Verify data structure
    result.forEach(heartRate => {
      expect(heartRate.id).toBeDefined();
      expect(heartRate.user_id).toEqual(userId);
      expect(heartRate.recorded_at).toBeInstanceOf(Date);
      expect(typeof heartRate.heart_rate_bpm).toBe('number');
      expect(['resting', 'active', 'sleep', 'recovery']).toContain(heartRate.context);
      expect(heartRate.created_at).toBeInstanceOf(Date);
    });

    // Should be ordered by recorded_at descending (most recent first)
    for (let i = 1; i < result.length; i++) {
      expect(result[i-1].recorded_at >= result[i].recorded_at).toBe(true);
    }
  });

  it('should filter data by date range correctly', async () => {
    // Create user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create heart rate data - some within range, some outside
    const recentData = createTestHeartRateData(userId, 2); // Within 7 days
    const oldData = createTestHeartRateData(userId, 10); // Outside 7 days

    await db.insert(heartRateDataTable)
      .values([recentData, oldData])
      .execute();

    // Get trends for last 7 days
    const result = await getHeartRateTrends(userId, 7);

    // Should only return the recent data
    expect(result).toHaveLength(1);
    expect(result[0].user_id).toEqual(userId);

    // Check date is within range
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    expect(result[0].recorded_at >= sevenDaysAgo).toBe(true);
  });

  it('should return empty array for user with no heart rate data', async () => {
    // Create user without heart rate data
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    const result = await getHeartRateTrends(userId, 7);

    expect(result).toHaveLength(0);
  });

  it('should handle different contexts correctly', async () => {
    // Create user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create heart rate data with different contexts
    const contexts: Array<'resting' | 'active' | 'sleep' | 'recovery'> = ['resting', 'active', 'sleep', 'recovery'];
    const heartRateDataList = contexts.map((context, index) => 
      createTestHeartRateData(userId, index + 1, context)
    );

    await db.insert(heartRateDataTable)
      .values(heartRateDataList)
      .execute();

    const result = await getHeartRateTrends(userId, 7);

    expect(result).toHaveLength(4);
    
    // Verify all contexts are present
    const resultContexts = result.map(hr => hr.context);
    contexts.forEach(context => {
      expect(resultContexts).toContain(context);
    });
  });

  it('should respect custom days parameter', async () => {
    // Create user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create heart rate data at different time points
    const data1 = createTestHeartRateData(userId, 1); // 1 day ago - within 3 days
    const data2 = createTestHeartRateData(userId, 5); // 5 days ago - outside 3 days

    await db.insert(heartRateDataTable)
      .values([data1, data2])
      .execute();

    // Get trends for last 3 days only
    const result = await getHeartRateTrends(userId, 3);

    // Should only return data from within 3 days
    expect(result).toHaveLength(1);
    
    const threeDaysAgo = new Date();
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
    expect(result[0].recorded_at >= threeDaysAgo).toBe(true);
  });
});
