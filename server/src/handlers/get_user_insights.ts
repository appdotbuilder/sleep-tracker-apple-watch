
import { db } from '../db';
import { sleepInsightsTable } from '../db/schema';
import { type SleepInsight } from '../schema';
import { eq, desc } from 'drizzle-orm';

export const getUserInsights = async (userId: number): Promise<SleepInsight[]> => {
  try {
    const results = await db.select()
      .from(sleepInsightsTable)
      .where(eq(sleepInsightsTable.user_id, userId))
      .orderBy(desc(sleepInsightsTable.insight_date))
      .execute();

    // Convert numeric fields back to numbers for results that have scores
    return results.map(insight => ({
      ...insight,
      score: insight.score ? parseFloat(insight.score) : null
    }));
  } catch (error) {
    console.error('Failed to fetch user insights:', error);
    throw error;
  }
};
