
import { initTRPC } from '@trpc/server';
import { createHTTPServer } from '@trpc/server/adapters/standalone';
import 'dotenv/config';
import cors from 'cors';
import superjson from 'superjson';
import { z } from 'zod';

// Import schemas
import {
  createUserInputSchema,
  createSleepSessionInputSchema,
  createSleepStageDataInputSchema,
  createHeartRateDataInputSchema,
  createActivityDataInputSchema,
  getUserSleepDataInputSchema,
  getSleepAnalyticsInputSchema
} from './schema';

// Import handlers
import { createUser } from './handlers/create_user';
import { createSleepSession } from './handlers/create_sleep_session';
import { createSleepStageData } from './handlers/create_sleep_stage_data';
import { createHeartRateData } from './handlers/create_heart_rate_data';
import { createActivityData } from './handlers/create_activity_data';
import { getUserSleepData } from './handlers/get_user_sleep_data';
import { getSleepAnalytics } from './handlers/get_sleep_analytics';
import { getUserInsights } from './handlers/get_user_insights';
import { getHeartRateTrends } from './handlers/get_heart_rate_trends';
import { getActivityCorrelation } from './handlers/get_activity_correlation';

const t = initTRPC.create({
  transformer: superjson,
});

const publicProcedure = t.procedure;
const router = t.router;

const appRouter = router({
  healthcheck: publicProcedure.query(() => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }),

  // User management
  createUser: publicProcedure
    .input(createUserInputSchema)
    .mutation(({ input }) => createUser(input)),

  // Sleep data management
  createSleepSession: publicProcedure
    .input(createSleepSessionInputSchema)
    .mutation(({ input }) => createSleepSession(input)),

  createSleepStageData: publicProcedure
    .input(createSleepStageDataInputSchema)
    .mutation(({ input }) => createSleepStageData(input)),

  getUserSleepData: publicProcedure
    .input(getUserSleepDataInputSchema)
    .query(({ input }) => getUserSleepData(input)),

  // Health data management
  createHeartRateData: publicProcedure
    .input(createHeartRateDataInputSchema)
    .mutation(({ input }) => createHeartRateData(input)),

  createActivityData: publicProcedure
    .input(createActivityDataInputSchema)
    .mutation(({ input }) => createActivityData(input)),

  // Analytics and insights
  getSleepAnalytics: publicProcedure
    .input(getSleepAnalyticsInputSchema)
    .query(({ input }) => getSleepAnalytics(input)),

  getUserInsights: publicProcedure
    .input(z.object({ userId: z.number() }))
    .query(({ input }) => getUserInsights(input.userId)),

  getHeartRateTrends: publicProcedure
    .input(z.object({ userId: z.number(), days: z.number().optional().default(7) }))
    .query(({ input }) => getHeartRateTrends(input.userId, input.days)),

  getActivityCorrelation: publicProcedure
    .input(z.object({ userId: z.number(), days: z.number().optional().default(30) }))
    .query(({ input }) => getActivityCorrelation(input.userId, input.days)),
});

export type AppRouter = typeof appRouter;

async function start() {
  const port = process.env['SERVER_PORT'] || 2022;
  const server = createHTTPServer({
    middleware: (req, res, next) => {
      cors()(req, res, next);
    },
    router: appRouter,
    createContext() {
      return {};
    },
  });
  server.listen(port);
  console.log(`Sleep Tracking TRPC server listening at port: ${port}`);
}

start();
