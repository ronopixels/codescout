import { cn } from '@/lib/utils'
import { useState, useMemo } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ExternalLink, Loader2 } from 'lucide-react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

interface SecurityCheck {
  id: string
  pullRequest: string
  issuesFound: number
  author: string
  lastScanned: string
}

interface RecentSecurityChecksProps {
  title?: string
  data?: SecurityCheck[]
  className?: string
  isLoading?: boolean
}

// Component will receive data from parent or API

export function RecentSecurityChecks({
  title = 'Recent security checks',
  data = [],
  className = '',
  isLoading = false,
}: RecentSecurityChecksProps) {
  const [timeFilter, setTimeFilter] = useState<string>('All time')
  const [issueFilter, setIssueFilter] = useState<string>('All issues')
  const [authorFilter, setAuthorFilter] = useState<string>('All authors')

  const timeFilterOptions = ['All time', 'Last 24 hours', 'Last 7 days', 'Last 30 days']
  const issueFilterOptions = ['All issues', 'No issues', 'Has issues']

  // Extract unique authors from data
  const authorFilterOptions = useMemo(() => {
    const authors = new Set(['All authors'])
    data.forEach((item) => authors.add(item.author))
    return Array.from(authors)
  }, [data])

  const filteredData = useMemo(() => {
    return data.filter((item) => {
      // Time filter logic (simplified for demo)
      if (timeFilter !== 'All time') {
        // In a real app, you'd filter by actual timestamps
        return true
      }

      // Issue filter logic
      if (issueFilter === 'No issues' && item.issuesFound > 0) {
        return false
      }
      if (issueFilter === 'Has issues' && item.issuesFound === 0) {
        return false
      }

      // Author filter logic
      if (authorFilter !== 'All authors' && item.author !== authorFilter) {
        return false
      }

      return true
    })
  }, [data, timeFilter, issueFilter, authorFilter])

  const getIssuesBadge = (issues: number) => {
    if (issues === 0) {
      return <Badge className="bg-success text-text-primary px-4 py-0.5">{issues}</Badge>
    }
    return <Badge className="bg-error text-text-primary px-4 py-0.5">{issues}</Badge>
  }

  return (
    <section className={cn('bg-surface-secondary rounded-lg p-6', className)}>
      <div className="flex flex-col items-start gap-y-6">
        <h2 className="text-text-primary text-base font-semibold">{title}</h2>

        {/* Filter Selects */}
        <div className="flex gap-2">
          <Select value={timeFilter} onValueChange={setTimeFilter}>
            <SelectTrigger>
              <SelectValue placeholder="Time" />
            </SelectTrigger>
            <SelectContent>
              {timeFilterOptions.map((option) => (
                <SelectItem
                  key={option}
                  value={option}
                  className="text-text-primary hover:bg-border-primary cursor-pointer">
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={issueFilter} onValueChange={setIssueFilter}>
            <SelectTrigger>
              <SelectValue placeholder="Issues" />
            </SelectTrigger>
            <SelectContent>
              {issueFilterOptions.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={authorFilter} onValueChange={setAuthorFilter}>
            <SelectTrigger>
              <SelectValue placeholder="Author" />
            </SelectTrigger>
            <SelectContent>
              {authorFilterOptions.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Table */}
        <div className="w-full">
          <Table className="border-border-primary [border-collapse:separate] [border-spacing:0] rounded-lg border">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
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
                <TableHead className="border-border-primary text-text-secondary border-b px-4 py-5 text-sm font-semibold"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="border-none px-4 py-12 text-center">
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 className="text-text-secondary h-5 w-5 animate-spin" />
                      <span className="text-text-secondary">Loading security checks...</span>
                    </div>
                  </TableCell>
                </TableRow>
              ) : filteredData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-text-secondary border-none px-4 py-12 text-center">
                    No security checks found
                  </TableCell>
                </TableRow>
              ) : (
                filteredData.map((item, idx) => {
                  const isLast = idx === filteredData.length - 1
                  return (
                    <TableRow key={item.id}>
                      <TableCell
                        className={cn(
                          'px-4 py-5 text-sm font-normal text-white',
                          isLast ? 'border-none' : 'border-border-primary border-b',
                        )}>
                        <div className="flex cursor-pointer items-center gap-2">
                          <span className="hover:text-text-muted">{item.pullRequest}</span>
                          <ExternalLink className="text-text-secondary h-4 w-4" />
                        </div>
                      </TableCell>
                      <TableCell
                        className={cn(
                          'px-4 py-5 text-sm font-normal text-white',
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
                      <TableCell
                        className={cn(
                          'px-4 py-5 text-sm font-normal text-white',
                          isLast ? 'border-none' : 'border-border-primary border-b',
                        )}>
                        <Button
                          size="sm"
                          className="bg-button-primary text-button-primary-text hover:bg-button-primary-hover">
                          <span>View GitHub comment</span>
                          <ExternalLink className="ml-2 h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </section>
  )
}
