
import { db } from '../db';
import { activityDataTable, usersTable } from '../db/schema';
import { type CreateActivityDataInput, type ActivityData } from '../schema';
import { eq } from 'drizzle-orm';

export const createActivityData = async (input: CreateActivityDataInput): Promise<ActivityData> => {
  try {
    // Verify the user exists
    const user = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (!user || user.length === 0) {
      throw new Error(`User with id ${input.user_id} not found`);
    }

    // Insert activity data record
    const result = await db.insert(activityDataTable)
      .values({
        user_id: input.user_id,
        date: input.date,
        steps: input.steps,
        active_calories: input.active_calories.toString(), // Convert number to string for numeric column
        total_calories: input.total_calories.toString(), // Convert number to string for numeric column
        exercise_minutes: input.exercise_minutes,
        stand_hours: input.stand_hours
      })
      .returning()
      .execute();

    // Convert numeric fields back to numbers before returning
    const activityData = result[0];
    return {
      ...activityData,
      active_calories: parseFloat(activityData.active_calories), // Convert string back to number
      total_calories: parseFloat(activityData.total_calories) // Convert string back to number
    };
  } catch (error) {
    console.error('Activity data creation failed:', error);
    throw error;
  }
};
