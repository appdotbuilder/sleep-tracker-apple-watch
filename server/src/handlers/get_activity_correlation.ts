
import { db } from '../db';
import { activityDataTable } from '../db/schema';
import { type ActivityData } from '../schema';
import { eq, gte, desc } from 'drizzle-orm';

export async function getActivityCorrelation(userId: number, days: number = 30): Promise<ActivityData[]> {
  try {
    // Calculate the start date based on the number of days requested
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    // Query activity data for the specified user and date range
    const results = await db.select()
      .from(activityDataTable)
      .where(
        eq(activityDataTable.user_id, userId) &&
        gte(activityDataTable.date, startDate)
      )
      .orderBy(desc(activityDataTable.date))
      .execute();

    // Convert numeric fields from strings to numbers
    return results.map(activity => ({
      ...activity,
      active_calories: parseFloat(activity.active_calories),
      total_calories: parseFloat(activity.total_calories)
    }));
  } catch (error) {
    console.error('Activity correlation data fetch failed:', error);
    throw error;
  }
}
