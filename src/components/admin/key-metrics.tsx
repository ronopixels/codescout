'use client'
import { useState, useMemo, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

interface MetricCard {
  id: string
  title: string
  value: string | number
  prefix?: string
  suffix?: string
}

interface KeyMetricsProps {
  title?: string
  timeRange?: string
  metrics?: MetricCard[]
  onTimeRangeChange?: (range: string) => void
  className?: string
}

// Mock data for different time ranges
const generateMetricsData = (timeRange: string): MetricCard[] => {
  const baseData = {
    'All time': {
      totalRevenue: 4820,
      companiesSignedUp: 48,
      companiesOnPro: 28,
      prsScanned: 1824,
      totalTokenUsage: 2540000,
      totalCost: 254,
    },
    'Last 30 days': {
      totalRevenue: 1240,
      companiesSignedUp: 12,
      companiesOnPro: 8,
      prsScanned: 456,
      totalTokenUsage: 680000,
      totalCost: 68,
    },
    'Last 7 days': {
      totalRevenue: 320,
      companiesSignedUp: 3,
      companiesOnPro: 2,
      prsScanned: 128,
      totalTokenUsage: 180000,
      totalCost: 18,
    },
  }

  const data = baseData[timeRange as keyof typeof baseData] || baseData['All time']

  return [
    {
      id: 'totalRevenue',
      title: 'Total revenue',
      value: data.totalRevenue,
      prefix: '$',
    },
    {
      id: 'companiesSignedUp',
      title: 'Companies signed up',
      value: data.companiesSignedUp,
    },
    {
      id: 'companiesOnPro',
      title: 'Companies on Pro',
      value: data.companiesOnPro,
    },
    {
      id: 'prsScanned',
      title: 'PRs scanned',
      value: data.prsScanned,
    },
    {
      id: 'totalTokenUsage',
      title: 'Total token usage',
      value: data.totalTokenUsage,
    },
    {
      id: 'totalCost',
      title: 'Total cost',
      value: data.totalCost,
      prefix: '$',
    },
  ]
}

const defaultMetrics: MetricCard[] = [
  {
    id: 'totalRevenue',
    title: 'Total revenue',
    value: 4820,
    prefix: '$',
  },
  {
    id: 'companiesSignedUp',
    title: 'Companies signed up',
    value: 48,
  },
  {
    id: 'companiesOnPro',
    title: 'Companies on Pro',
    value: 28,
  },
  {
    id: 'prsScanned',
    title: 'PRs scanned',
    value: 1824,
  },
  {
    id: 'totalTokenUsage',
    title: 'Total token usage',
    value: 2540000,
  },
  {
    id: 'totalCost',
    title: 'Total cost',
    value: 254,
    prefix: '$',
  },
]

export function KeyMetrics({
  title = 'Key metrics',
  timeRange = 'All time',
  metrics = defaultMetrics,
  onTimeRangeChange,
  className = '',
}: KeyMetricsProps) {
  const [selectedTimeRange, setSelectedTimeRange] = useState(timeRange)
  const [isClient, setIsClient] = useState(false)

  const timeRangeOptions = ['All time', 'Last 7 days', 'Last 30 days']

  // Prevent hydration issues by only rendering on client
  useEffect(() => {
    setIsClient(true)
  }, [])

  // Generate metrics data based on selected time range
  const metricsData = useMemo(() => {
    if (!isClient) return metrics
    return generateMetricsData(selectedTimeRange)
  }, [selectedTimeRange, isClient, metrics])

  const handleTimeRangeChange = (value: string) => {
    setSelectedTimeRange(value)
    onTimeRangeChange?.(value)
  }

  const formatValue = (metric: MetricCard): string => {
    const value = metric.value

    // Format large numbers with commas
    if (typeof value === 'number') {
      if (value >= 1000000) {
        return `${metric.prefix || ''}${(value / 1000000).toFixed(1)}M`
      } else if (value >= 1000) {
        return `${metric.prefix || ''}${value.toLocaleString()}`
      } else {
        return `${metric.prefix || ''}${value}`
      }
    }

    return `${metric.prefix || ''}${value}`
  }

  return (
    <section className={`bg-surface-secondary space-y-6 rounded-lg p-6 ${className}`}>
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-white">{title}</h2>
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

      {/* Metrics Cards Grid */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {metricsData.map((metric) => (
          <Card key={metric.id} className="border-surface-tertiary bg-surface-tertiary">
            <CardContent className="flex items-center justify-center">
              <div className="flex flex-col items-center gap-y-0.5">
                <div className="text-[40px] font-light text-white">{formatValue(metric)}</div>
                <div className="text-sm font-normal text-white">{metric.title}</div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  )
}
