import { useState, useMemo, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { ChartContainer, ChartTooltip } from '@/components/ui/chart'
import { Bar, BarChart, XAxis, YAxis, ResponsiveContainer } from 'recharts'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

interface MetricCard {
  id: string
  title: string
  value: string | number
  trend?: {
    value: string
    type: 'positive' | 'negative' | 'neutral'
  }
  badge?: {
    text: string
    variant: 'default' | 'secondary' | 'destructive' | 'outline'
  }
}

interface ChartData {
  date: string
  prsReviewed: number
  issuesFound: number
  activeUsers: number
}

interface OverviewSectionProps {
  title?: string
  timeRange?: string
  metrics?: MetricCard[]
  onTimeRangeChange?: (range: string) => void
  className?: string
}

// Mock data for different time ranges
const generateChartData = (timeRange: string): ChartData[] => {
  const data: ChartData[] = []
  const today = new Date()

  let days = 30
  if (timeRange === 'Last 7 days') days = 7
  else if (timeRange === 'Last 90 days') days = 90

  // Use different seeds for each metric to create distinct patterns
  const prsSeed = timeRange === 'Last 7 days' ? 7 : timeRange === 'Last 90 days' ? 90 : 30
  const issuesSeed = timeRange === 'Last 7 days' ? 17 : timeRange === 'Last 90 days' ? 190 : 130
  const usersSeed = timeRange === 'Last 7 days' ? 27 : timeRange === 'Last 90 days' ? 290 : 230

  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(today)
    date.setDate(date.getDate() - i)

    // Create deterministic "random" values with different ranges for each metric
    const dateSeed = date.getTime()

    // PRs Reviewed: Varied range (10-60) with more dynamic patterns
    const prsRandom = ((dateSeed + prsSeed) * 9301 + 49297) % 233280
    const prsRandom2 = ((dateSeed + prsSeed + 1000) * 9301 + 49297) % 233280

    // Create more varied patterns with peaks and valleys
    let prsReviewed
    if (prsRandom % 7 === 0) {
      // Weekend effect - lower activity
      prsReviewed = Math.floor((prsRandom % 15) + 10)
    } else if (prsRandom % 5 === 0) {
      // Mid-week peak - higher activity
      prsReviewed = Math.floor((prsRandom % 25) + 35)
    } else {
      // Regular day - varied activity
      prsReviewed = Math.floor((prsRandom % 30) + 20)
    }

    // Add some random spikes for more visual interest
    if (prsRandom2 % 13 === 0) {
      prsReviewed = Math.floor((prsRandom2 % 20) + 45)
    }

    // Issues Found: Medium range (8-25)
    const issuesRandom = ((dateSeed + issuesSeed) * 9301 + 49297) % 233280
    const issuesFound = Math.floor((issuesRandom % 17) + 8)

    // Active Users: Lower range (3-12)
    const usersRandom = ((dateSeed + usersSeed) * 9301 + 49297) % 233280
    const activeUsers = Math.floor((usersRandom % 17) + 5)

    data.push({
      date: date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      }),
      prsReviewed,
      issuesFound,
      activeUsers,
    })
  }

  return data
}

const defaultMetrics: MetricCard[] = [
  {
    id: 'prsReviewed',
    title: 'PRs reviewed',
    value: '320',
  },
  {
    id: 'issuesFound',
    title: 'Issues found',
    value: '48',
  },
  {
    id: 'activeUsers',
    title: 'Active users',
    value: '8',
  },
]

const chartConfig = {
  prsReviewed: {
    label: 'PRs Reviewed',
  },
  issuesFound: {
    label: 'Issues Found',
  },
  activeUsers: {
    label: 'Active Users',
  },
}

export function OverviewSection({
  title = 'Overview',
  timeRange = 'Last 30 days',
  metrics = defaultMetrics,
  onTimeRangeChange,
  className = '',
}: OverviewSectionProps) {
  const [selectedTimeRange, setSelectedTimeRange] = useState(timeRange)
  const [selectedMetric, setSelectedMetric] = useState<string>('prsReviewed')
  const [isClient, setIsClient] = useState(false)

  const timeRangeOptions = ['Last 7 days', 'Last 30 days', 'Last 90 days']

  // Prevent hydration issues by only rendering on client
  useEffect(() => {
    setIsClient(true)
  }, [])

  // Generate chart data based on selected time range
  const chartData = useMemo(() => {
    if (!isClient) return []
    return generateChartData(selectedTimeRange)
  }, [selectedTimeRange, isClient])

  const handleTimeRangeChange = (value: string) => {
    setSelectedTimeRange(value)
    onTimeRangeChange?.(value)
  }

  const handleMetricClick = (metricId: string) => {
    setSelectedMetric(metricId)
  }

  const getMetricValue = (metricId: string): number => {
    if (!isClient) return 0
    return chartData.reduce((sum, item) => sum + (item[metricId as keyof ChartData] as number), 0)
  }

  return (
    <section className={`bg-surface-secondary space-y-6 rounded-lg p-6 ${className}`}>
      <div className="flex flex-col items-start gap-y-6">
        <h2 className="text-text-primary text-base font-semibold">{title}</h2>
        <Select value={selectedTimeRange} onValueChange={handleTimeRangeChange}>
          <SelectTrigger>
            <SelectValue placeholder="Select time range" />
          </SelectTrigger>
          <SelectContent>
            {timeRangeOptions.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {metrics.map((metric) => (
          <Card
            key={metric.id}
            className={`border-surface-tertiary bg-surface-tertiary hover:bg-surface-hover cursor-pointer transition-all duration-200 ${
              selectedMetric === metric.id ? 'bg-surface-active' : ''
            }`}
            onClick={() => handleMetricClick(metric.id)}>
            <CardContent>
              <div className="flex flex-col items-center justify-center gap-y-1">
                <div className="text-text-primary text-[44px] font-light">{getMetricValue(metric.id)}</div>
                <div className="text-text-primary text-sm font-normal">{metric.title}</div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Bar Chart */}
      <div className="bg-surface-tertiary mt-8 rounded-lg p-6">
        <div className="mb-4">
          <h3 className="text-text-primary mb-2 text-sm font-medium">
            Daily Activity - {chartConfig[selectedMetric as keyof typeof chartConfig]?.label}
          </h3>
        </div>

        {!isClient ? (
          <div className="bg-surface-tertiary flex h-[250px] min-h-[250px] items-center justify-center rounded-lg">
            <div className="text-text-primary">Loading chart...</div>
          </div>
        ) : (
          <div className="[&_.recharts-rectangle]:hover:fill-opacity-100 -ml-8 h-[250px] min-h-[250px] w-full [&_.recharts-rectangle]:hover:bg-transparent [&_.recharts-rectangle]:hover:fill-white [&_.recharts-rectangle]:hover:stroke-none">
            <ChartContainer config={chartConfig} className="h-full w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 20, right: 0, left: 0, bottom: 0 }}>
                  <XAxis
                    dataKey="date"
                    stroke="var(--chart-text)"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: 'var(--chart-text)' }}
                  />
                  <YAxis
                    stroke="var(--chart-text)"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: 'var(--chart-text)' }}
                    tickFormatter={(value) => `${value}`}
                  />
                  <ChartTooltip
                    content={({ active, payload, label }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="bg-surface-tertiary rounded-lg border p-2 shadow-sm">
                            <div className="grid grid-cols-2 gap-2">
                              <div className="flex flex-col">
                                <span className="text-text-secondary text-[0.70rem] uppercase">Date</span>
                                <span className="text-text-secondary font-bold">{label}</span>
                              </div>
                              <div className="flex flex-col">
                                <span className="text-text-secondary text-[0.70rem] uppercase">
                                  {chartConfig[selectedMetric as keyof typeof chartConfig]?.label}
                                </span>
                                <span className="text-text-primary font-bold">{payload[0]?.value}</span>
                              </div>
                            </div>
                          </div>
                        )
                      }
                      return null
                    }}
                  />
                  <Bar dataKey={selectedMetric} fill="var(--chart-bar)" radius={[10, 10, 10, 10]} barSize={6} />
                </BarChart>
              </ResponsiveContainer>
            </ChartContainer>
          </div>
        )}
      </div>
    </section>
  )
}
