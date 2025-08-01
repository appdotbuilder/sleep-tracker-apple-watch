
import { db } from '../db';
import { sleepSessionsTable, sleepStageDataTable, usersTable } from '../db/schema';
import { type GetSleepAnalyticsInput, type SleepAnalytics } from '../schema';
import { eq, and, gte, lte, or } from 'drizzle-orm';

export async function getSleepAnalytics(input: GetSleepAnalyticsInput): Promise<SleepAnalytics> {
  try {
    // Calculate date range based on period
    const endDate = new Date();
    const startDate = new Date();
    
    switch (input.period) {
      case 'week':
        startDate.setDate(endDate.getDate() - 7);
        break;
      case 'month':
        startDate.setMonth(endDate.getMonth() - 1);
        break;
      case 'quarter':
        startDate.setMonth(endDate.getMonth() - 3);
        break;
      case 'year':
        startDate.setFullYear(endDate.getFullYear() - 1);
        break;
    }

    // Verify user exists
    const userExists = await db.select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (userExists.length === 0) {
      throw new Error(`User with id ${input.user_id} not found`);
    }

    // Get sleep sessions with basic analytics
    // Use OR condition to include sessions that start OR end within the period
    const sleepSessions = await db.select({
      id: sleepSessionsTable.id,
      start_time: sleepSessionsTable.start_time,
      end_time: sleepSessionsTable.end_time,
      time_asleep_minutes: sleepSessionsTable.time_asleep_minutes,
      sleep_efficiency: sleepSessionsTable.sleep_efficiency
    })
    .from(sleepSessionsTable)
    .where(and(
      eq(sleepSessionsTable.user_id, input.user_id),
      or(
        and(
          gte(sleepSessionsTable.start_time, startDate),
          lte(sleepSessionsTable.start_time, endDate)
        ),
        and(
          gte(sleepSessionsTable.end_time, startDate),
          lte(sleepSessionsTable.end_time, endDate)
        )
      )
    ))
    .execute();

    if (sleepSessions.length === 0) {
      return {
        user_id: input.user_id,
        period: input.period,
        average_sleep_duration: 0,
        average_sleep_efficiency: 0,
        average_bedtime: '00:00',
        average_wake_time: '00:00',
        sleep_consistency_score: 0,
        total_sessions: 0,
        stage_breakdown: {
          deep_percentage: 0,
          light_percentage: 0,
          rem_percentage: 0,
          awake_percentage: 0
        }
      };
    }

    // Calculate basic metrics
    const totalSessions = sleepSessions.length;
    const averageSleepDuration = sleepSessions.reduce((sum, session) => 
      sum + session.time_asleep_minutes, 0) / totalSessions;
    const averageSleepEfficiency = sleepSessions.reduce((sum, session) => 
      sum + parseFloat(session.sleep_efficiency), 0) / totalSessions;

    // Calculate average bedtime and wake time
    const bedtimes = sleepSessions.map(session => {
      const bedtime = new Date(session.start_time);
      return bedtime.getHours() * 60 + bedtime.getMinutes();
    });
    
    const waketimes = sleepSessions.map(session => {
      const waketime = new Date(session.end_time);
      return waketime.getHours() * 60 + waketime.getMinutes();
    });

    const avgBedtimeMinutes = bedtimes.reduce((sum, time) => sum + time, 0) / bedtimes.length;
    const avgWaketimeMinutes = waketimes.reduce((sum, time) => sum + time, 0) / waketimes.length;

    const formatTime = (minutes: number): string => {
      const hours = Math.floor(minutes / 60) % 24;
      const mins = Math.floor(minutes % 60);
      return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
    };

    const averageBedtime = formatTime(avgBedtimeMinutes);
    const averageWakeTime = formatTime(avgWaketimeMinutes);

    // Calculate sleep consistency score based on bedtime variance
    const bedtimeVariance = bedtimes.reduce((sum, time) => {
      const diff = Math.abs(time - avgBedtimeMinutes);
      return sum + diff;
    }, 0) / bedtimes.length;

    // Convert variance to consistency score (0-100, where lower variance = higher score)
    const sleepConsistencyScore = Math.max(0, 100 - (bedtimeVariance / 60) * 10);

    // Get sleep stage data for breakdown
    const sessionIds = sleepSessions.map(session => session.id);
    
    let stageData: any[] = [];
    if (sessionIds.length > 0) {
      // Build conditions for session IDs - use OR for multiple IDs
      const stageConditions = sessionIds.map(id => eq(sleepStageDataTable.sleep_session_id, id));
      
      stageData = await db.select({
        stage: sleepStageDataTable.stage,
        duration_minutes: sleepStageDataTable.duration_minutes
      })
      .from(sleepStageDataTable)
      .where(stageConditions.length === 1 ? stageConditions[0] : or(...stageConditions))
      .execute();
    }

    // Calculate stage breakdown
    const totalStageMinutes = stageData.reduce((sum, stage) => sum + stage.duration_minutes, 0);
    
    const stageBreakdown = {
      deep_percentage: 0,
      light_percentage: 0,
      rem_percentage: 0,
      awake_percentage: 0
    };

    if (totalStageMinutes > 0) {
      const stageTotals = stageData.reduce((acc, stage) => {
        acc[stage.stage] = (acc[stage.stage] || 0) + stage.duration_minutes;
        return acc;
      }, {} as Record<string, number>);

      stageBreakdown.deep_percentage = ((stageTotals.deep || 0) / totalStageMinutes) * 100;
      stageBreakdown.light_percentage = ((stageTotals.light || 0) / totalStageMinutes) * 100;
      stageBreakdown.rem_percentage = ((stageTotals.rem || 0) / totalStageMinutes) * 100;
      stageBreakdown.awake_percentage = ((stageTotals.awake || 0) / totalStageMinutes) * 100;
    }

    return {
      user_id: input.user_id,
      period: input.period,
      average_sleep_duration: Math.round(averageSleepDuration),
      average_sleep_efficiency: Math.round(averageSleepEfficiency * 100) / 100,
      average_bedtime: averageBedtime,
      average_wake_time: averageWakeTime,
      sleep_consistency_score: Math.round(sleepConsistencyScore * 100) / 100,
      total_sessions: totalSessions,
      stage_breakdown: {
        deep_percentage: Math.round(stageBreakdown.deep_percentage * 100) / 100,
        light_percentage: Math.round(stageBreakdown.light_percentage * 100) / 100,
        rem_percentage: Math.round(stageBreakdown.rem_percentage * 100) / 100,
        awake_percentage: Math.round(stageBreakdown.awake_percentage * 100) / 100
      }
    };
  } catch (error) {
    console.error('Sleep analytics calculation failed:', error);
    throw error;
  }
}
