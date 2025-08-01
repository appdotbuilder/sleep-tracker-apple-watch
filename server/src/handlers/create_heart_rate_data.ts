
import { db } from '../db';
import { heartRateDataTable, usersTable } from '../db/schema';
import { type CreateHeartRateDataInput, type HeartRateData } from '../schema';
import { eq } from 'drizzle-orm';

export const createHeartRateData = async (input: CreateHeartRateDataInput): Promise<HeartRateData> => {
  try {
    // Verify user exists
    const existingUser = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (existingUser.length === 0) {
      throw new Error(`User with id ${input.user_id} not found`);
    }

    // Insert heart rate data record
    const result = await db.insert(heartRateDataTable)
      .values({
        user_id: input.user_id,
        recorded_at: input.recorded_at,
        heart_rate_bpm: input.heart_rate_bpm,
        context: input.context
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Heart rate data creation failed:', error);
    throw error;
  }
};
