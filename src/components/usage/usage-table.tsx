import { cn } from '@/lib/utils'
import { Pagination, usePagination, paginateData } from '@/components/common/pagination'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

interface UsageData {
  id: string
  typeModel: string
  tokensUsed: number
  timestamp: string
}

interface UsageTableProps {
  data?: UsageData[]
  className?: string
}

// Extended test data for proper pagination testing
const defaultData: UsageData[] = [
  {
    id: '1',
    typeModel: 'vuln-scan/gpt-4o',
    tokensUsed: 74320,
    timestamp: '9:55pm July 30, 2025',
  },
  {
    id: '2',
    typeModel: 'vuln-scan/gpt-4',
    tokensUsed: 28900,
    timestamp: '1:19pm July 27, 2025',
  },
  {
    id: '3',
    typeModel: 'lint-check/gpt-3.5',
    tokensUsed: 19250,
    timestamp: '9:27am July 25, 2025',
  },
  {
    id: '4',
    typeModel: 'code-review/gpt-4o',
    tokensUsed: 46880,
    timestamp: '6:06pm July 23, 2025',
  },
  {
    id: '5',
    typeModel: 'security/gpt-4o',
    tokensUsed: 61020,
    timestamp: '3:40pm July 22, 2025',
  },
  {
    id: '6',
    typeModel: 'vuln-scan/gpt-4o',
    tokensUsed: 52340,
    timestamp: '11:30am July 20, 2025',
  },
  {
    id: '7',
    typeModel: 'lint-check/gpt-3.5',
    tokensUsed: 15670,
    timestamp: '8:15pm July 18, 2025',
  },
  {
    id: '8',
    typeModel: 'code-review/gpt-4',
    tokensUsed: 38920,
    timestamp: '2:45pm July 16, 2025',
  },
  {
    id: '9',
    typeModel: 'security/gpt-4o',
    tokensUsed: 67450,
    timestamp: '10:20am July 14, 2025',
  },
  {
    id: '10',
    typeModel: 'vuln-scan/gpt-3.5',
    tokensUsed: 23410,
    timestamp: '7:30pm July 12, 2025',
  },
  {
    id: '11',
    typeModel: 'dependency-scan/gpt-4o',
    tokensUsed: 45670,
    timestamp: '4:15pm July 10, 2025',
  },
  {
    id: '12',
    typeModel: 'secrets-scan/gpt-4',
    tokensUsed: 32180,
    timestamp: '1:30pm July 8, 2025',
  },
  {
    id: '13',
    typeModel: 'vuln-scan/gpt-4o',
    tokensUsed: 89230,
    timestamp: '11:45am July 6, 2025',
  },
  {
    id: '14',
    typeModel: 'code-review/gpt-3.5',
    tokensUsed: 27890,
    timestamp: '8:20pm July 4, 2025',
  },
  {
    id: '15',
    typeModel: 'security/gpt-4o',
    tokensUsed: 54320,
    timestamp: '3:10pm July 2, 2025',
  },
  {
    id: '16',
    typeModel: 'lint-check/gpt-4',
    tokensUsed: 19870,
    timestamp: '9:55am June 30, 2025',
  },
  {
    id: '17',
    typeModel: 'vuln-scan/gpt-3.5',
    tokensUsed: 35640,
    timestamp: '6:30pm June 28, 2025',
  },
  {
    id: '18',
    typeModel: 'dependency-scan/gpt-4o',
    tokensUsed: 41230,
    timestamp: '2:15pm June 26, 2025',
  },
  {
    id: '19',
    typeModel: 'secrets-scan/gpt-4',
    tokensUsed: 28950,
    timestamp: '10:40am June 24, 2025',
  },
  {
    id: '20',
    typeModel: 'code-review/gpt-4o',
    tokensUsed: 67890,
    timestamp: '7:25pm June 22, 2025',
  },
  {
    id: '21',
    typeModel: 'security/gpt-3.5',
    tokensUsed: 23450,
    timestamp: '4:50pm June 20, 2025',
  },
  {
    id: '22',
    typeModel: 'vuln-scan/gpt-4',
    tokensUsed: 56780,
    timestamp: '12:30pm June 18, 2025',
  },
  {
    id: '23',
    typeModel: 'lint-check/gpt-4o',
    tokensUsed: 34560,
    timestamp: '9:15am June 16, 2025',
  },
  {
    id: '24',
    typeModel: 'dependency-scan/gpt-4',
    tokensUsed: 43210,
    timestamp: '5:45pm June 14, 2025',
  },
  {
    id: '25',
    typeModel: 'secrets-scan/gpt-3.5',
    tokensUsed: 29870,
    timestamp: '2:20pm June 12, 2025',
  },
]

export function UsageTable({ data = defaultData, className = '' }: UsageTableProps) {
  const { currentPage, itemsPerPage, handlePageChange, handleItemsPerPageChange } = usePagination(5)

  const formatNumber = (num: number) => {
    return num.toLocaleString()
  }

  // Paginate the data
  const paginatedData = paginateData(data, currentPage, itemsPerPage)

  return (
    <section className={cn('bg-surface-secondary rounded-lg p-6', className)}>
      <div className="flex flex-col items-start gap-y-6">
        <h2 className="text-base font-semibold text-white">Usage</h2>

        {/* Table */}
        <div className="w-full">
          <Table className="border-border-primary [border-collapse:separate] [border-spacing:0] rounded-lg border">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="border-border-primary text-text-secondary w-[60%] rounded-tl-md border-b px-4 py-5 text-sm font-semibold">
                  Type/Model
                </TableHead>
                <TableHead className="border-border-primary text-text-secondary w-[20%] border-b px-4 py-5 text-left text-sm font-semibold">
                  Tokens used
                </TableHead>
                <TableHead className="border-border-primary text-text-secondary w-[20%] border-b px-4 py-5 text-left text-sm font-semibold">
                  Timestamp
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="text-text-secondary border-none px-4 py-12 text-center">
                    No usage found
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
                        {item.typeModel}
                      </TableCell>
                      <TableCell
                        className={cn(
                          'px-4 py-5 text-left text-sm font-normal text-white',
                          isLast ? 'border-none' : 'border-border-primary border-b',
                        )}>
                        {formatNumber(item.tokensUsed)}
                      </TableCell>
                      <TableCell
                        className={cn(
                          'px-4 py-5 text-left text-sm font-normal text-white',
                          isLast ? 'border-none' : 'border-border-primary border-b',
                        )}>
                        {item.timestamp}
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
          totalItems={data.length}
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
          itemsInfoLabel="items"
        />
      </div>
    </section>
  )
}
