
import { db } from '../db';
import { sleepSessionsTable } from '../db/schema';
import { type GetUserSleepDataInput, type SleepSession } from '../schema';
import { eq, gte, lte, and, desc, SQL } from 'drizzle-orm';

export async function getUserSleepData(input: GetUserSleepDataInput): Promise<SleepSession[]> {
  try {
    // Build conditions array for filtering
    const conditions: SQL<unknown>[] = [];

    // Always filter by user_id
    conditions.push(eq(sleepSessionsTable.user_id, input.user_id));

    // Add date filters if provided
    if (input.start_date !== undefined) {
      conditions.push(gte(sleepSessionsTable.start_time, input.start_date));
    }

    if (input.end_date !== undefined) {
      conditions.push(lte(sleepSessionsTable.start_time, input.end_date));
    }

    // Build and execute query
    const results = await db.select()
      .from(sleepSessionsTable)
      .where(conditions.length === 1 ? conditions[0] : and(...conditions))
      .orderBy(desc(sleepSessionsTable.start_time))
      .limit(input.limit)
      .execute();

    // Convert numeric fields back to numbers before returning
    return results.map(session => ({
      ...session,
      sleep_efficiency: parseFloat(session.sleep_efficiency)
    }));
  } catch (error) {
    console.error('Failed to get user sleep data:', error);
    throw error;
  }
}
