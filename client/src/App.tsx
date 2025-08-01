
import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { trpc } from '@/utils/trpc';
import type { SleepSession, SleepAnalytics, SleepInsight, HeartRateData, ActivityData } from '../../server/src/schema';

function App() {
  const [currentUserId] = useState<number>(1); // Demo user
  const [sleepData, setSleepData] = useState<SleepSession[]>([]);
  const [analytics, setAnalytics] = useState<SleepAnalytics | null>(null);
  const [insights, setInsights] = useState<SleepInsight[]>([]);
  const [heartRateData, setHeartRateData] = useState<HeartRateData[]>([]);
  const [activityData, setActivityData] = useState<ActivityData[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<'week' | 'month' | 'quarter' | 'year'>('month');

  const loadSleepData = useCallback(async () => {
    try {
      setIsLoading(true);
      const [sleepResult, analyticsResult, insightsResult, heartRateResult, activityResult] = await Promise.all([
        trpc.getUserSleepData.query({ user_id: currentUserId, limit: 30 }),
        trpc.getSleepAnalytics.query({ user_id: currentUserId, period: selectedPeriod }),
        trpc.getUserInsights.query({ userId: currentUserId }),
        trpc.getHeartRateTrends.query({ userId: currentUserId, days: 7 }),
        trpc.getActivityCorrelation.query({ userId: currentUserId, days: 30 })
      ]);
      
      setSleepData(sleepResult);
      setAnalytics(analyticsResult);
      setInsights(insightsResult);
      setHeartRateData(heartRateResult);
      setActivityData(activityResult);
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setIsLoading(false);
    }
  }, [currentUserId, selectedPeriod]);

  useEffect(() => {
    loadSleepData();
  }, [loadSleepData]);

  const formatDuration = (minutes: number): string => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
  };

  const getEfficiencyColor = (efficiency: number): string => {
    if (efficiency >= 85) return 'text-green-600';
    if (efficiency >= 75) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getSleepQualityBadge = (efficiency: number): { text: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' } => {
    if (efficiency >= 85) return { text: 'Excellent', variant: 'default' };
    if (efficiency >= 75) return { text: 'Good', variant: 'secondary' };
    if (efficiency >= 65) return { text: 'Fair', variant: 'outline' };
    return { text: 'Poor', variant: 'destructive' };
  };

  const getInsightIcon = (type: string): string => {
    switch (type) {
      case 'sleep_quality': return '😴';
      case 'sleep_consistency': return '⌚';
      case 'recovery': return '💪';
      case 'recommendation': return '💡';
      default: return '📊';
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            🍎 Sleep Analytics Dashboard
          </h1>
          <p className="text-gray-600">
            Track and optimize your sleep patterns with Apple Watch data
          </p>
        </div>

        {/* Period Selector */}
        <div className="mb-6">
          <Select value={selectedPeriod} onValueChange={(value: 'week' | 'month' | 'quarter' | 'year') => setSelectedPeriod(value)}>
            <SelectTrigger className="w-48 bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="week">Last Week</SelectItem>
              <SelectItem value="month">Last Month</SelectItem>
              <SelectItem value="quarter">Last Quarter</SelectItem>
              <SelectItem value="year">Last Year</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 bg-white">
            <TabsTrigger value="overview">📊 Overview</TabsTrigger>
            <TabsTrigger value="sessions">🛏️ Sleep Sessions</TabsTrigger>
            <TabsTrigger value="insights">💡 Insights</TabsTrigger>
            <TabsTrigger value="health">❤️ Health Data</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            {analytics && (
              <>
                {/* Key Metrics Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <Card className="bg-white shadow-lg">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium text-gray-600">Average Sleep</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-blue-600">
                        {formatDuration(analytics.average_sleep_duration)}
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        {analytics.total_sessions} sessions tracked
                      </p>
                    </CardContent>
                  </Card>

                  <Card className="bg-white shadow-lg">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium text-gray-600">Sleep Efficiency</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className={`text-2xl font-bold ${getEfficiencyColor(analytics.average_sleep_efficiency)}`}>
                        {analytics.average_sleep_efficiency.toFixed(1)}%
                      </div>
                      <Progress value={analytics.average_sleep_efficiency} className="mt-2" />
                    </CardContent>
                  </Card>

                  <Card className="bg-white shadow-lg">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium text-gray-600">Bedtime</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-purple-600">
                        {analytics.average_bedtime}
                      </div>
                      <p className="text-xs text-gray-500 mt-1">Average bedtime</p>
                    </CardContent>
                  </Card>

                  <Card className="bg-white shadow-lg">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium text-gray-600">Wake Time</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-orange-600">
                        {analytics.average_wake_time}
                      </div>
                      <p className="text-xs text-gray-500 mt-1">Average wake time</p>
                    </CardContent>
                  </Card>
                </div>

                {/* Sleep Stage Breakdown */}
                <Card className="bg-white shadow-lg">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      🌙 Sleep Stage Breakdown
                    </CardTitle>
                    <CardDescription>
                      Distribution of sleep stages during your {selectedPeriod}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="text-center">
                        <div className="text-2xl font-bold text-blue-600">
                          {analytics.stage_breakdown.deep_percentage.toFixed(1)}%
                        </div>
                        <p className="text-sm text-gray-600">Deep Sleep</p>
                        <Progress value={analytics.stage_breakdown.deep_percentage} className="mt-2" />
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold text-green-600">
                          {analytics.stage_breakdown.light_percentage.toFixed(1)}%
                        </div>
                        <p className="text-sm text-gray-600">Light Sleep</p>
                        <Progress value={analytics.stage_breakdown.light_percentage} className="mt-2" />
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold text-purple-600">
                          {analytics.stage_breakdown.rem_percentage.toFixed(1)}%
                        </div>
                        <p className="text-sm text-gray-600">REM Sleep</p>
                        <Progress value={analytics.stage_breakdown.rem_percentage} className="mt-2" />
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold text-red-600">
                          {analytics.stage_breakdown.awake_percentage.toFixed(1)}%
                        </div>
                        <p className="text-sm text-gray-600">Awake</p>
                        <Progress value={analytics.stage_breakdown.awake_percentage} className="mt-2" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Consistency Score */}
                <Card className="bg-white shadow-lg">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      📈 Sleep Consistency Score
                    </CardTitle>
                    <CardDescription>
                      How consistent your sleep schedule has been
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-3xl font-bold text-indigo-600">
                          {analytics.sleep_consistency_score.toFixed(0)}/100
                        </div>
                        <p className="text-sm text-gray-600 mt-1">
                          {analytics.sleep_consistency_score >= 80 ? 'Excellent consistency! 🎯' : 
                           analytics.sleep_consistency_score >= 60 ? 'Good consistency 👍' :
                           'Room for improvement 📝'}
                        </p>
                      </div>
                      <Progress value={analytics.sleep_consistency_score} className="w-32" />
                    </div>
                  </CardContent>
                </Card>
              </>
            )}
          </TabsContent>

          {/* Sleep Sessions Tab */}
          <TabsContent value="sessions" className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold text-gray-900">Recent Sleep Sessions</h2>
              <Button onClick={loadSleepData} disabled={isLoading}>
                {isLoading ? 'Refreshing...' : '🔄 Refresh'}
              </Button>
            </div>

            {sleepData.length === 0 ? (
              <Card className="bg-white shadow-lg">
                <CardContent className="p-8 text-center">
                  <div className="text-4xl mb-4">😴</div>
                  <p className="text-gray-600">No sleep sessions found. Start tracking your sleep!</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4">
                {sleepData.map((session: SleepSession) => {
                  const quality = getSleepQualityBadge(session.sleep_efficiency);
                  return (
                    <Card key={session.id} className="bg-white shadow-lg hover:shadow-xl transition-shadow">
                      <CardHeader>
                        <div className="flex justify-between items-start">
                          <div>
                            <CardTitle className="text-lg">
                              {session.start_time.toLocaleDateString('en-US', { 
                                weekday: 'long', 
                                month: 'short', 
                                day: 'numeric' 
                              })}
                            </CardTitle>
                            <CardDescription>
                              {session.start_time.toLocaleTimeString('en-US', { 
                                hour: 'numeric', 
                                minute: '2-digit' 
                              })} - {session.end_time.toLocaleTimeString('en-US', { 
                                hour: 'numeric', 
                                minute: '2-digit' 
                              })}
                            </CardDescription>
                          </div>
                          <Badge variant={quality.variant}>{quality.text}</Badge>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                          <div>
                            <p className="text-sm text-gray-600">Time in Bed</p>
                            <p className="text-lg font-semibold text-blue-600">
                              {formatDuration(session.time_in_bed_minutes)}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600">Time Asleep</p>
                            <p className="text-lg font-semibold text-green-600">
                              {formatDuration(session.time_asleep_minutes)}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600">Sleep Efficiency</p>
                            <p className={`text-lg font-semibold ${getEfficiencyColor(session.sleep_efficiency)}`}>
                              {session.sleep_efficiency.toFixed(1)}%
                            </p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600">Awake Time</p>
                            <p className="text-lg font-semibold text-red-600">
                              {formatDuration(session.time_in_bed_minutes - session.time_asleep_minutes)}
                            </p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* Insights Tab */}
          <TabsContent value="insights" className="space-y-4">
            <h2 className="text-2xl font-bold text-gray-900">Personalized Insights</h2>
            
            {insights.length === 0 ? (
              <Card className="bg-white shadow-lg">
                <CardContent className="p-8 text-center">
                  <div className="text-4xl mb-4">💡</div>
                  <p className="text-gray-600">No insights available yet. Keep tracking your sleep!</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4">
                {insights.map((insight: SleepInsight) => (
                  <Card key={insight.id} className="bg-white shadow-lg">
                    <CardHeader>
                      <div className="flex items-start gap-3">
                        <span className="text-2xl">{getInsightIcon(insight.insight_type)}</span>
                        <div className="flex-1">
                          <CardTitle className="text-lg">{insight.title}</CardTitle>
                          <CardDescription>
                            {insight.insight_date.toLocaleDateString()} • {insight.insight_type.replace('_', ' ')}
                          </CardDescription>
                        </div>
                        {insight.score && (
                          <Badge variant="outline" className="ml-auto">
                            {insight.score}/100
                          </Badge>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-gray-700">{insight.description}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Health Data Tab */}
          <TabsContent value="health" className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-900">Health & Activity Correlation</h2>
            
            {/* Heart Rate Trends */}
            <Card className="bg-white shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  ❤️ Heart Rate Trends
                </CardTitle>
                <CardDescription>
                  Recent heart rate data from your Apple Watch
                </CardDescription>
              </CardHeader>
              <CardContent>
                {heartRateData.length === 0 ? (
                  <p className="text-gray-600 text-center py-8">No heart rate data available</p>
                ) : (
                  <div className="space-y-4">
                    {heartRateData.slice(0, 10).map((hr: HeartRateData) => (
                      <div key={hr.id} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                        <div>
                          <p className="font-medium">{hr.heart_rate_bpm} BPM</p>
                          <p className="text-sm text-gray-600">
                            {hr.recorded_at.toLocaleString()} • {hr.context}
                          </p>
                        </div>
                        <Badge variant={hr.context === 'resting' ? 'secondary' : 'default'}>
                          {hr.context}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Activity Data */}
            <Card className="bg-white shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  🏃‍♂️ Activity Summary
                </CardTitle>
                <CardDescription>
                  Daily activity metrics and their correlation with sleep
                </CardDescription>
              </CardHeader>
              <CardContent>
                {activityData.length === 0 ? (
                  <p className="text-gray-600 text-center py-8">No activity data available</p>
                ) : (
                  <div className="space-y-4">
                    {activityData.slice(0, 7).map((activity: ActivityData) => (
                      <div key={activity.id} className="p-4 bg-gray-50 rounded-lg">
                        <div className="flex justify-between items-center mb-3">
                          <h4 className="font-medium">
                            {activity.date.toLocaleDateString('en-US', { 
                              weekday: 'short', 
                              month: 'short', 
                              day: 'numeric' 
                            })}
                          </h4>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                          <div>
                            <p className="text-gray-600">Steps</p>
                            <p className="font-semibold text-blue-600">
                              {activity.steps.toLocaleString()}
                            </p>
                          </div>
                          <div>
                            <p className="text-gray-600">Active Calories</p>
                            <p className="font-semibold text-red-600">
                              {Math.round(activity.active_calories)}
                            </p>
                          </div>
                          <div>
                            <p className="text-gray-600">Exercise Minutes</p>
                            <p className="font-semibold text-green-600">
                              {activity.exercise_minutes}
                            </p>
                          </div>
                          <div>
                            <p className="text-gray-600">Stand Hours</p>
                            <p className="font-semibold text-purple-600">
                              {activity.stand_hours}/12
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

export default App;
