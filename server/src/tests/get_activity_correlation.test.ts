
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, activityDataTable } from '../db/schema';
import { type CreateUserInput, type CreateActivityDataInput } from '../schema';
import { getActivityCorrelation } from '../handlers/get_activity_correlation';

// Test user data
const testUser: CreateUserInput = {
  apple_watch_id: 'test-watch-123',
  email: 'test@example.com',
  name: 'Test User',
  timezone: 'UTC'
};

// Helper function to create test activity data
const createTestActivityData = async (userId: number, daysAgo: number): Promise<void> => {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  
  const activityInput: CreateActivityDataInput = {
    user_id: userId,
    date: date,
    steps: 8000 + (daysAgo * 100), // Vary steps by day
    active_calories: 350.5 + (daysAgo * 10),
    total_calories: 2200.75 + (daysAgo * 25),
    exercise_minutes: 30 + daysAgo,
    stand_hours: 12
  };

  await db.insert(activityDataTable)
    .values({
      ...activityInput,
      active_calories: activityInput.active_calories.toString(),
      total_calories: activityInput.total_calories.toString()
    })
    .execute();
};

describe('getActivityCorrelation', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return activity data for correlation analysis', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create activity data for the last 5 days
    for (let i = 0; i < 5; i++) {
      await createTestActivityData(userId, i);
    }

    const result = await getActivityCorrelation(userId, 30);

    expect(result).toHaveLength(5);
    
    // Verify data structure and types
    const firstActivity = result[0];
    expect(firstActivity.user_id).toEqual(userId);
    expect(firstActivity.steps).toBeTypeOf('number');
    expect(firstActivity.active_calories).toBeTypeOf('number');
    expect(firstActivity.total_calories).toBeTypeOf('number');
    expect(firstActivity.exercise_minutes).toBeTypeOf('number');
    expect(firstActivity.stand_hours).toBeTypeOf('number');
    expect(firstActivity.date).toBeInstanceOf(Date);
    expect(firstActivity.created_at).toBeInstanceOf(Date);
  });

  it('should return data ordered by date descending', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create activity data for multiple days
    await createTestActivityData(userId, 5); // 5 days ago
    await createTestActivityData(userId, 1); // 1 day ago
    await createTestActivityData(userId, 3); // 3 days ago

    const result = await getActivityCorrelation(userId, 30);

    expect(result).toHaveLength(3);
    
    // Verify descending order by date
    for (let i = 0; i < result.length - 1; i++) {
      expect(result[i].date >= result[i + 1].date).toBe(true);
    }
  });

  it('should respect the days parameter for date filtering', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create activity data: some within range, some outside
    await createTestActivityData(userId, 1);  // Within 7 days
    await createTestActivityData(userId, 3);  // Within 7 days
    await createTestActivityData(userId, 10); // Outside 7 days
    await createTestActivityData(userId, 15); // Outside 7 days

    const result = await getActivityCorrelation(userId, 7);

    expect(result).toHaveLength(2);
    
    // Verify all returned data is within the date range
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    result.forEach(activity => {
      expect(activity.date >= sevenDaysAgo).toBe(true);
    });
  });

  it('should return empty array for non-existent user', async () => {
    const result = await getActivityCorrelation(99999, 30);
    expect(result).toHaveLength(0);
  });

  it('should convert numeric fields correctly', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create activity data with specific numeric values
    await createTestActivityData(userId, 1);

    const result = await getActivityCorrelation(userId, 30);

    expect(result).toHaveLength(1);
    
    const activity = result[0];
    expect(typeof activity.active_calories).toBe('number');
    expect(typeof activity.total_calories).toBe('number');
    expect(activity.active_calories).toBeCloseTo(360.5); // 350.5 + (1 * 10)
    expect(activity.total_calories).toBeCloseTo(2225.75); // 2200.75 + (1 * 25)
  });

  it('should handle default days parameter', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create activity data for different time ranges
    await createTestActivityData(userId, 10);  // Within 30 days
    await createTestActivityData(userId, 25);  // Within 30 days
    await createTestActivityData(userId, 35);  // Outside 30 days

    // Call without days parameter (should default to 30)
    const result = await getActivityCorrelation(userId);

    expect(result).toHaveLength(2);
  });
});
