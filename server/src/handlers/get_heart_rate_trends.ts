
import { db } from '../db';
import { heartRateDataTable } from '../db/schema';
import { type HeartRateData } from '../schema';
import { eq, gte, desc, and } from 'drizzle-orm';

export async function getHeartRateTrends(userId: number, days: number = 7): Promise<HeartRateData[]> {
  try {
    // Calculate the start date for the trend period
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    
    // Query heart rate data for the specified user and time period
    const results = await db.select()
      .from(heartRateDataTable)
      .where(
        and(
          eq(heartRateDataTable.user_id, userId),
          gte(heartRateDataTable.recorded_at, startDate)
        )
      )
      .orderBy(desc(heartRateDataTable.recorded_at))
      .execute();

    // Return the heart rate data (no numeric conversions needed for this table)
    return results;
  } catch (error) {
    console.error('Heart rate trends fetch failed:', error);
    throw error;
  }
}
