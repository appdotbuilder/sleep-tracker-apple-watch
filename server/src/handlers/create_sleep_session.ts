
import { db } from '../db';
import { sleepSessionsTable, usersTable } from '../db/schema';
import { type CreateSleepSessionInput, type SleepSession } from '../schema';
import { eq } from 'drizzle-orm';

export const createSleepSession = async (input: CreateSleepSessionInput): Promise<SleepSession> => {
  try {
    // Verify user exists first to prevent foreign key constraint violation
    const user = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (user.length === 0) {
      throw new Error(`User with id ${input.user_id} not found`);
    }

    // Insert sleep session record
    const result = await db.insert(sleepSessionsTable)
      .values({
        user_id: input.user_id,
        start_time: input.start_time,
        end_time: input.end_time,
        time_in_bed_minutes: input.time_in_bed_minutes,
        time_asleep_minutes: input.time_asleep_minutes,
        sleep_efficiency: input.sleep_efficiency.toString() // Convert number to string for numeric column
      })
      .returning()
      .execute();

    // Convert numeric fields back to numbers before returning
    const sleepSession = result[0];
    return {
      ...sleepSession,
      sleep_efficiency: parseFloat(sleepSession.sleep_efficiency) // Convert string back to number
    };
  } catch (error) {
    console.error('Sleep session creation failed:', error);
    throw error;
  }
};
