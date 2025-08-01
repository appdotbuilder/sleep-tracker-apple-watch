
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { activityDataTable, usersTable } from '../db/schema';
import { type CreateActivityDataInput } from '../schema';
import { createActivityData } from '../handlers/create_activity_data';
import { eq } from 'drizzle-orm';

// Test user data
const testUser = {
  apple_watch_id: 'WATCH123',
  email: 'test@example.com',
  name: 'Test User',
  timezone: 'America/New_York'
};

// Test input
const testInput: CreateActivityDataInput = {
  user_id: 1, // Will be set after creating user
  date: new Date('2024-01-15T00:00:00Z'),
  steps: 12500,
  active_calories: 450.75,
  total_calories: 2150.25,
  exercise_minutes: 45,
  stand_hours: 12
};

describe('createActivityData', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create activity data', async () => {
    // Create test user first
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    
    const userId = userResult[0].id;
    const inputWithUserId = { ...testInput, user_id: userId };

    const result = await createActivityData(inputWithUserId);

    // Basic field validation
    expect(result.user_id).toEqual(userId);
    expect(result.date).toEqual(testInput.date);
    expect(result.steps).toEqual(12500);
    expect(result.active_calories).toEqual(450.75);
    expect(typeof result.active_calories).toBe('number');
    expect(result.total_calories).toEqual(2150.25);
    expect(typeof result.total_calories).toBe('number');
    expect(result.exercise_minutes).toEqual(45);
    expect(result.stand_hours).toEqual(12);
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should save activity data to database', async () => {
    // Create test user first
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    
    const userId = userResult[0].id;
    const inputWithUserId = { ...testInput, user_id: userId };

    const result = await createActivityData(inputWithUserId);

    // Query using proper drizzle syntax
    const activityRecords = await db.select()
      .from(activityDataTable)
      .where(eq(activityDataTable.id, result.id))
      .execute();

    expect(activityRecords).toHaveLength(1);
    const record = activityRecords[0];
    expect(record.user_id).toEqual(userId);
    expect(record.date).toEqual(testInput.date);
    expect(record.steps).toEqual(12500);
    expect(parseFloat(record.active_calories)).toEqual(450.75);
    expect(parseFloat(record.total_calories)).toEqual(2150.25);
    expect(record.exercise_minutes).toEqual(45);
    expect(record.stand_hours).toEqual(12);
    expect(record.created_at).toBeInstanceOf(Date);
  });

  it('should throw error when user does not exist', async () => {
    const inputWithInvalidUser = { ...testInput, user_id: 999 };

    await expect(createActivityData(inputWithInvalidUser))
      .rejects.toThrow(/User with id 999 not found/i);
  });

  it('should handle zero values correctly', async () => {
    // Create test user first
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    
    const userId = userResult[0].id;
    const zeroInput: CreateActivityDataInput = {
      user_id: userId,
      date: new Date('2024-01-16T00:00:00Z'),
      steps: 0,
      active_calories: 0,
      total_calories: 1200.50,
      exercise_minutes: 0,
      stand_hours: 0
    };

    const result = await createActivityData(zeroInput);

    expect(result.steps).toEqual(0);
    expect(result.active_calories).toEqual(0);
    expect(typeof result.active_calories).toBe('number');
    expect(result.total_calories).toEqual(1200.50);
    expect(result.exercise_minutes).toEqual(0);
    expect(result.stand_hours).toEqual(0);
  });
});
