
import { db } from '../db';
import { sleepStageDataTable, sleepSessionsTable } from '../db/schema';
import { type CreateSleepStageDataInput, type SleepStageData } from '../schema';
import { eq } from 'drizzle-orm';

export const createSleepStageData = async (input: CreateSleepStageDataInput): Promise<SleepStageData> => {
  try {
    // Verify that the sleep session exists
    const sleepSession = await db.select()
      .from(sleepSessionsTable)
      .where(eq(sleepSessionsTable.id, input.sleep_session_id))
      .execute();

    if (sleepSession.length === 0) {
      throw new Error(`Sleep session with id ${input.sleep_session_id} not found`);
    }

    // Insert sleep stage data record
    const result = await db.insert(sleepStageDataTable)
      .values({
        sleep_session_id: input.sleep_session_id,
        stage: input.stage,
        start_time: input.start_time,
        end_time: input.end_time,
        duration_minutes: input.duration_minutes
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Sleep stage data creation failed:', error);
    throw error;
  }
};
