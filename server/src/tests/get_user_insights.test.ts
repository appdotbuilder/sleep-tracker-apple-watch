
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, sleepInsightsTable } from '../db/schema';
import { getUserInsights } from '../handlers/get_user_insights';
import { eq } from 'drizzle-orm';

describe('getUserInsights', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when user has no insights', async () => {
    // Create a user first
    const userResult = await db.insert(usersTable)
      .values({
        apple_watch_id: 'test-watch-123',
        email: 'test@example.com',
        name: 'Test User',
        timezone: 'UTC'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;
    const insights = await getUserInsights(userId);

    expect(insights).toEqual([]);
  });

  it('should return user insights ordered by date descending', async () => {
    // Create a user first
    const userResult = await db.insert(usersTable)
      .values({
        apple_watch_id: 'test-watch-123',
        email: 'test@example.com',
        name: 'Test User',
        timezone: 'UTC'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create multiple insights with different dates
    const insight1Date = new Date('2024-01-01');
    const insight2Date = new Date('2024-01-02');
    const insight3Date = new Date('2024-01-03');

    await db.insert(sleepInsightsTable)
      .values([
        {
          user_id: userId,
          insight_date: insight1Date,
          insight_type: 'sleep_quality',
          title: 'Poor Sleep Quality',
          description: 'Your sleep quality was below average last night',
          score: '65.50'
        },
        {
          user_id: userId,
          insight_date: insight3Date,
          insight_type: 'recommendation',
          title: 'Sleep Schedule Recommendation',
          description: 'Try going to bed 30 minutes earlier',
          score: null
        },
        {
          user_id: userId,
          insight_date: insight2Date,
          insight_type: 'sleep_consistency',
          title: 'Inconsistent Sleep Pattern',
          description: 'Your bedtime varies by more than 2 hours',
          score: '45.25'
        }
      ])
      .execute();

    const insights = await getUserInsights(userId);

    expect(insights).toHaveLength(3);
    
    // Should be ordered by insight_date descending
    expect(insights[0].insight_date).toEqual(insight3Date);
    expect(insights[1].insight_date).toEqual(insight2Date);
    expect(insights[2].insight_date).toEqual(insight1Date);

    // Check data integrity and numeric conversion
    expect(insights[0].title).toEqual('Sleep Schedule Recommendation');
    expect(insights[0].insight_type).toEqual('recommendation');
    expect(insights[0].score).toBeNull();

    expect(insights[1].title).toEqual('Inconsistent Sleep Pattern');
    expect(insights[1].score).toEqual(45.25);
    expect(typeof insights[1].score).toBe('number');

    expect(insights[2].title).toEqual('Poor Sleep Quality');
    expect(insights[2].score).toEqual(65.5);
    expect(typeof insights[2].score).toBe('number');
  });

  it('should only return insights for the specified user', async () => {
    // Create two users
    const user1Result = await db.insert(usersTable)
      .values({
        apple_watch_id: 'test-watch-123',
        email: 'user1@example.com',
        name: 'User One',
        timezone: 'UTC'
      })
      .returning()
      .execute();

    const user2Result = await db.insert(usersTable)
      .values({
        apple_watch_id: 'test-watch-456',
        email: 'user2@example.com',
        name: 'User Two',
        timezone: 'UTC'
      })
      .returning()
      .execute();

    const user1Id = user1Result[0].id;
    const user2Id = user2Result[0].id;

    // Create insights for both users
    await db.insert(sleepInsightsTable)
      .values([
        {
          user_id: user1Id,
          insight_date: new Date('2024-01-01'),
          insight_type: 'sleep_quality',
          title: 'User 1 Insight',
          description: 'This is for user 1',
          score: '80.00'
        },
        {
          user_id: user2Id,
          insight_date: new Date('2024-01-01'),
          insight_type: 'sleep_quality',
          title: 'User 2 Insight',
          description: 'This is for user 2',
          score: '75.00'
        }
      ])
      .execute();

    const user1Insights = await getUserInsights(user1Id);
    const user2Insights = await getUserInsights(user2Id);

    expect(user1Insights).toHaveLength(1);
    expect(user1Insights[0].title).toEqual('User 1 Insight');
    expect(user1Insights[0].user_id).toEqual(user1Id);

    expect(user2Insights).toHaveLength(1);
    expect(user2Insights[0].title).toEqual('User 2 Insight');
    expect(user2Insights[0].user_id).toEqual(user2Id);
  });

  it('should handle different insight types correctly', async () => {
    // Create a user first
    const userResult = await db.insert(usersTable)
      .values({
        apple_watch_id: 'test-watch-123',
        email: 'test@example.com',
        name: 'Test User',
        timezone: 'UTC'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create insights of different types
    await db.insert(sleepInsightsTable)
      .values([
        {
          user_id: userId,
          insight_date: new Date('2024-01-01'),
          insight_type: 'sleep_quality',
          title: 'Sleep Quality Insight',
          description: 'Quality analysis',
          score: '85.00'
        },
        {
          user_id: userId,
          insight_date: new Date('2024-01-02'),
          insight_type: 'sleep_consistency',
          title: 'Consistency Insight',
          description: 'Consistency analysis',
          score: '70.00'
        },
        {
          user_id: userId,
          insight_date: new Date('2024-01-03'),
          insight_type: 'recovery',
          title: 'Recovery Insight',
          description: 'Recovery analysis',
          score: '90.00'
        },
        {
          user_id: userId,
          insight_date: new Date('2024-01-04'),
          insight_type: 'recommendation',
          title: 'Recommendation',
          description: 'Personalized recommendation',
          score: null
        }
      ])
      .execute();

    const insights = await getUserInsights(userId);

    expect(insights).toHaveLength(4);
    
    // Check all insight types are present
    const insightTypes = insights.map(i => i.insight_type);
    expect(insightTypes).toContain('sleep_quality');
    expect(insightTypes).toContain('sleep_consistency');
    expect(insightTypes).toContain('recovery');
    expect(insightTypes).toContain('recommendation');

    // Verify the recommendation has null score
    const recommendation = insights.find(i => i.insight_type === 'recommendation');
    expect(recommendation?.score).toBeNull();
  });
});
