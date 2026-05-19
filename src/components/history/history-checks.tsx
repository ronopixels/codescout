import { cn } from '@/lib/utils'
import { useState, useMemo } from 'react'
import { ExternalLink } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Pagination, usePagination, paginateData } from '@/components/common/pagination'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

interface HistoryCheck {
  id: string
  pullRequest: string
  issuesFound: number
  author: string
  lastScanned: string
}

interface HistoryCheckProps {
  title?: string
  data?: HistoryCheck[]
  className?: string
}

type TimeFilter = 'all-time' | 'last-7-days' | 'last-30-days' | 'last-90-days'
type IssueFilter = 'all-prs' | 'prs-with-issues' | 'prs-without-issues'

const defaultData: HistoryCheck[] = [
  {
    id: '1',
    pullRequest: 'kalehealth/Refactor auth token validation',
    issuesFound: 3,
    author: '@max',
    lastScanned: '9:55pm July 30, 2025',
  },
  {
    id: '2',
    pullRequest: 'kalehealth/Add user profile endpoint',
    issuesFound: 0,
    author: '@alice',
    lastScanned: '9:52pm July 30, 2025',
  },
  {
    id: '3',
    pullRequest: 'kalehealth/Fix dashboard loading bug',
    issuesFound: 1,
    author: '@bob',
    lastScanned: '9:50pm July 30, 2025',
  },
  {
    id: '4',
    pullRequest: 'kalehealth/Improve logging for API',
    issuesFound: 2,
    author: '@carol',
    lastScanned: '9:48pm July 30, 2025',
  },
  {
    id: '5',
    pullRequest: 'kalehealth/Update dependencies',
    issuesFound: 0,
    author: '@dave',
    lastScanned: '9:46pm July 30, 2025',
  },
  {
    id: '6',
    pullRequest: 'kalehealth/Optimize image upload',
    issuesFound: 1,
    author: '@eve',
    lastScanned: '9:45pm July 30, 2025',
  },
  {
    id: '7',
    pullRequest: 'kalehealth/Remove deprecated endpoints',
    issuesFound: 0,
    author: '@frank',
    lastScanned: '9:44pm July 30, 2025',
  },
  {
    id: '8',
    pullRequest: 'kalehealth/Add password reset feature',
    issuesFound: 2,
    author: '@grace',
    lastScanned: '9:43pm July 30, 2025',
  },
  {
    id: '9',
    pullRequest: 'kalehealth/Refactor notification service',
    issuesFound: 1,
    author: '@heidi',
    lastScanned: '9:42pm July 30, 2025',
  },
  {
    id: '10',
    pullRequest: 'kalehealth/Improve error handling',
    issuesFound: 0,
    author: '@ivan',
    lastScanned: '9:41pm July 30, 2025',
  },
  {
    id: '11',
    pullRequest: 'kalehealth/Update README',
    issuesFound: 0,
    author: '@judy',
    lastScanned: '9:40pm July 30, 2025',
  },
  {
    id: '12',
    pullRequest: 'kalehealth/Add audit logging',
    issuesFound: 3,
    author: '@kate',
    lastScanned: '9:35pm July 29, 2025',
  },
  {
    id: '13',
    pullRequest: 'kalehealth/Refactor user onboarding',
    issuesFound: 1,
    author: '@leo',
    lastScanned: '9:33pm July 29, 2025',
  },
  {
    id: '14',
    pullRequest: 'kalehealth/Optimize database queries',
    issuesFound: 0,
    author: '@mallory',
    lastScanned: '9:31pm July 29, 2025',
  },
  {
    id: '15',
    pullRequest: 'kalehealth/Update API docs',
    issuesFound: 2,
    author: '@nancy',
    lastScanned: '9:29pm July 29, 2025',
  },
  {
    id: '16',
    pullRequest: 'kalehealth/Remove unused dependencies',
    issuesFound: 0,
    author: '@oscar',
    lastScanned: '9:27pm July 29, 2025',
  },
  {
    id: '17',
    pullRequest: 'kalehealth/Improve mobile responsiveness',
    issuesFound: 1,
    author: '@peggy',
    lastScanned: '9:25pm July 29, 2025',
  },
  {
    id: '18',
    pullRequest: 'kalehealth/Add dark mode support',
    issuesFound: 0,
    author: '@quentin',
    lastScanned: '9:23pm July 29, 2025',
  },
  {
    id: '19',
    pullRequest: 'kalehealth/Refactor settings page',
    issuesFound: 2,
    author: '@rachel',
    lastScanned: '9:21pm July 29, 2025',
  },
  {
    id: '20',
    pullRequest: 'kalehealth/Improve accessibility',
    issuesFound: 1,
    author: '@sam',
    lastScanned: '9:19pm July 29, 2025',
  },
  {
    id: '21',
    pullRequest: 'kalehealth/Update CI pipeline',
    issuesFound: 0,
    author: '@trudy',
    lastScanned: '9:17pm July 29, 2025',
  },
  {
    id: '22',
    pullRequest: 'kalehealth/Add localization support',
    issuesFound: 3,
    author: '@ursula',
    lastScanned: '9:15pm July 28, 2025',
  },
  {
    id: '23',
    pullRequest: 'kalehealth/Refactor payment integration',
    issuesFound: 1,
    author: '@victor',
    lastScanned: '9:12pm July 28, 2025',
  },
  {
    id: '24',
    pullRequest: 'kalehealth/Improve session management',
    issuesFound: 0,
    author: '@wendy',
    lastScanned: '9:10pm July 28, 2025',
  },
  {
    id: '25',
    pullRequest: 'kalehealth/Update third-party libraries',
    issuesFound: 2,
    author: '@xavier',
    lastScanned: '9:08pm July 28, 2025',
  },
  {
    id: '26',
    pullRequest: 'kalehealth/Refactor analytics module',
    issuesFound: 1,
    author: '@yvonne',
    lastScanned: '9:06pm July 28, 2025',
  },
  {
    id: '27',
    pullRequest: 'kalehealth/Remove legacy code',
    issuesFound: 0,
    author: '@zach',
    lastScanned: '9:04pm July 28, 2025',
  },
  {
    id: '28',
    pullRequest: 'kalehealth/Add unit tests',
    issuesFound: 3,
    author: '@anna',
    lastScanned: '9:02pm July 27, 2025',
  },
  {
    id: '29',
    pullRequest: 'kalehealth/Fix memory leak',
    issuesFound: 1,
    author: '@ben',
    lastScanned: '9:00pm July 27, 2025',
  },
  {
    id: '30',
    pullRequest: 'kalehealth/Update security headers',
    issuesFound: 0,
    author: '@clara',
    lastScanned: '8:58pm July 27, 2025',
  },
  {
    id: '31',
    pullRequest: 'kalehealth/Add rate limiting',
    issuesFound: 2,
    author: '@dan',
    lastScanned: '8:56pm July 27, 2025',
  },
  {
    id: '32',
    pullRequest: 'kalehealth/Improve caching strategy',
    issuesFound: 1,
    author: '@emma',
    lastScanned: '8:54pm July 27, 2025',
  },
  {
    id: '33',
    pullRequest: 'kalehealth/Update deployment config',
    issuesFound: 0,
    author: '@finn',
    lastScanned: '8:52pm July 27, 2025',
  },
  {
    id: '34',
    pullRequest: 'kalehealth/Add monitoring alerts',
    issuesFound: 3,
    author: '@gina',
    lastScanned: '8:50pm July 25, 2025',
  },
  {
    id: '35',
    pullRequest: 'kalehealth/Refactor data models',
    issuesFound: 1,
    author: '@hugo',
    lastScanned: '8:48pm July 25, 2025',
  },
  {
    id: '36',
    pullRequest: 'kalehealth/Update environment config',
    issuesFound: 0,
    author: '@iris',
    lastScanned: '8:46pm July 25, 2025',
  },
  {
    id: '37',
    pullRequest: 'kalehealth/Add backup system',
    issuesFound: 2,
    author: '@jack',
    lastScanned: '8:44pm July 25, 2025',
  },
  {
    id: '38',
    pullRequest: 'kalehealth/Improve search functionality',
    issuesFound: 1,
    author: '@kelly',
    lastScanned: '8:42pm July 25, 2025',
  },
  {
    id: '39',
    pullRequest: 'kalehealth/Update user permissions',
    issuesFound: 0,
    author: '@luke',
    lastScanned: '8:40pm July 25, 2025',
  },
  {
    id: '40',
    pullRequest: 'kalehealth/Add export feature',
    issuesFound: 3,
    author: '@maya',
    lastScanned: '8:38pm July 25, 2025',
  },
]

export function HistoryChecks({ title = 'History', data = defaultData, className = '' }: HistoryCheckProps) {
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('all-time')
  const [issueFilter, setIssueFilter] = useState<IssueFilter>('all-prs')

  // Pagination state
  const { currentPage, itemsPerPage, handlePageChange, handleItemsPerPageChange } = usePagination(10)

  // Helper function to parse the timestamp format "9:55pm July 30, 2025"
  const parseTimestamp = (timestamp: string): Date => {
    try {
      // Convert "9:55pm July 30, 2025" to a format JavaScript can parse
      const parts = timestamp.split(' ')
      const time = parts[0] // "9:55pm"
      const month = parts[1] // "July"
      const day = parts[2] // "30,"
      const year = parts[3] // "2025"

      // Remove comma from day
      const cleanDay = day.replace(',', '')

      // Convert 12-hour format to 24-hour format
      let hour = parseInt(time.split(':')[0])
      const minute = parseInt(time.split(':')[1].replace('pm', '').replace('am', ''))
      const isPM = time.includes('pm')

      if (isPM && hour !== 12) {
        hour += 12
      } else if (!isPM && hour === 12) {
        hour = 0
      }

      // Create date using individual components
      const monthIndex = new Date(`${month} 1, 2000`).getMonth()
      const date = new Date(parseInt(year), monthIndex, parseInt(cleanDay), hour, minute)

      // Validate the date
      if (isNaN(date.getTime())) {
        throw new Error('Invalid date')
      }

      return date
    } catch (error) {
      console.error('Error parsing timestamp:', timestamp, error)
      // Return a fallback date if parsing fails
      return new Date('1970-01-01')
    }
  }

  const timeFilterOptions = [
    { value: 'all-time', label: 'All time' },
    { value: 'last-7-days', label: 'Last 7 days' },
    { value: 'last-30-days', label: 'Last 30 days' },
    { value: 'last-90-days', label: 'Last 90 days' },
  ]

  const issueFilterOptions = [
    { value: 'all-prs', label: 'All PRs' },
    { value: 'prs-with-issues', label: 'PRs with issues' },
    { value: 'prs-without-issues', label: 'PRs without issues' },
  ]

  // Filter data based on selected filters
  const filteredData = useMemo(() => {
    let filtered = [...data]

    // Filter by issues
    if (issueFilter === 'prs-with-issues') {
      filtered = filtered.filter((item) => item.issuesFound > 0)
    } else if (issueFilter === 'prs-without-issues') {
      filtered = filtered.filter((item) => item.issuesFound === 0)
    }

    // Filter by time based on the new timestamp format
    if (timeFilter !== 'all-time') {
      const filterMap = {
        'last-7-days': 7,
        'last-30-days': 30,
        'last-90-days': 90,
      }

      const daysToSubtract = filterMap[timeFilter]
      // Use a properly formatted date string
      const now = new Date('2025-07-30T21:55:00')
      const cutoffDate = new Date(now.getTime() - daysToSubtract * 24 * 60 * 60 * 1000)

      console.log('Filtering by time:', timeFilter)
      console.log('Now:', now.toString())
      console.log('Cutoff date:', cutoffDate.toString())

      filtered = filtered.filter((item) => {
        const date = parseTimestamp(item.lastScanned)
        const isInRange = date >= cutoffDate
        console.log(`Item ${item.id}: ${item.lastScanned} -> ${date.toString()} (in range: ${isInRange})`)
        return isInRange
      })
    }

    console.log('Filtered data count:', filtered.length)
    return filtered
  }, [data, timeFilter, issueFilter])

  // Paginate the filtered data
  const paginatedData = paginateData(filteredData, currentPage, itemsPerPage)

  const getIssuesBadge = (issues: number) => {
    if (issues === 0) {
      return <Badge className="bg-success px-4 py-0.5 text-white">{issues}</Badge>
    }
    return <Badge className="bg-error px-4 py-0.5 text-white">{issues}</Badge>
  }

  return (
    <section className={cn('bg-surface-secondary rounded-lg p-6', className)}>
      <div className="flex flex-col items-start gap-y-6">
        <h2 className="text-base font-semibold text-white">{title}</h2>

        {/* Filter Buttons */}
        <div className="flex gap-2">
          <Select value={timeFilter} onValueChange={(value: TimeFilter) => setTimeFilter(value)}>
            <SelectTrigger>
              <SelectValue placeholder="All time" />
            </SelectTrigger>
            <SelectContent>
              {timeFilterOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={issueFilter} onValueChange={(value: IssueFilter) => setIssueFilter(value)}>
            <SelectTrigger>
              <SelectValue placeholder="All PRs" />
            </SelectTrigger>
            <SelectContent>
              {issueFilterOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Table */}
        <div className="w-full">
          <Table className="border-border-primary [border-collapse:separate] [border-spacing:0] rounded-lg border">
            <TableHeader>
              <TableRow>
                <TableHead className="border-border-primary text-text-secondary rounded-tl-md border-b px-4 py-5 text-sm font-semibold">
                  Pull request
                </TableHead>
                <TableHead className="border-border-primary text-text-secondary border-b px-4 py-5 text-center text-sm font-semibold">
                  Issues found
                </TableHead>
                <TableHead className="border-border-primary text-text-secondary border-b px-4 py-5 text-sm font-semibold">
                  Author
                </TableHead>
                <TableHead className="border-border-primary text-text-secondary border-b px-4 py-5 text-sm font-semibold">
                  Last scanned
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-text-secondary border-none px-4 py-12 text-center">
                    No history found
                  </TableCell>
                </TableRow>
              ) : (
                paginatedData.map((item, idx) => {
                  const isLast = idx === paginatedData.length - 1
                  return (
                    <TableRow key={item.id}>
                      <TableCell
                        className={cn(
                          'px-4 py-5 text-sm font-normal text-white',
                          isLast ? 'border-none' : 'border-border-primary border-b',
                        )}>
                        <div
                          className="hover:text-text-muted flex cursor-pointer items-center gap-2"
                          role="button"
                          tabIndex={0}
                          onClick={() => window.open(`https://github.com/${item.pullRequest}`, '_blank')}>
                          <span>{item.pullRequest}</span>
                          <ExternalLink className="h-4 w-4" />
                        </div>
                      </TableCell>
                      <TableCell
                        className={cn(
                          'px-4 py-5 text-center text-sm font-normal text-white',
                          isLast ? 'border-none' : 'border-border-primary border-b',
                        )}>
                        {getIssuesBadge(item.issuesFound)}
                      </TableCell>
                      <TableCell
                        className={cn(
                          'px-4 py-5 text-sm font-normal text-white',
                          isLast ? 'border-none' : 'border-border-primary border-b',
                        )}>
                        {item.author}
                      </TableCell>
                      <TableCell
                        className={cn(
                          'px-4 py-5 text-sm font-normal text-white',
                          isLast ? 'border-none' : 'border-border-primary border-b',
                        )}>
                        {item.lastScanned}
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination Component */}
        <Pagination
          totalItems={filteredData.length}
          currentPage={currentPage}
          itemsPerPage={itemsPerPage}
          onPageChange={handlePageChange}
          onItemsPerPageChange={handleItemsPerPageChange}
          itemsPerPageOptions={[5, 10, 25, 50]}
          maxVisiblePages={7}
          showItemsPerPage={true}
          showItemsInfo={true}
          className="w-full"
          variant="default"
          itemsPerPageLabel="per page"
          itemsInfoLabel="security checks"
        />
      </div>
    </section>
  )
}
