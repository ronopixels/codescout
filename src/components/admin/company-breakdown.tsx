'use client'
import { cn } from '@/lib/utils'
import { Pagination, usePagination, paginateData } from '@/components/common/pagination'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

interface CompanyData {
  id: string
  company: string
  revenue: number
  tokensUsed: number
  cost: number
  prsScanned: number
  dateJoined: string
}

interface CompanyBreakdownProps {
  title?: string
  data?: CompanyData[]
  className?: string
}

// Extended test data for proper pagination testing
const defaultData: CompanyData[] = [
  {
    id: '1',
    company: 'Kale Health',
    revenue: 100,
    tokensUsed: 50000,
    cost: 25.0,
    prsScanned: 100,
    dateJoined: 'August 1, 2025',
  },
  {
    id: '2',
    company: 'TechCorp Solutions',
    revenue: 250,
    tokensUsed: 125000,
    cost: 62.5,
    prsScanned: 250,
    dateJoined: 'July 15, 2025',
  },
  {
    id: '3',
    company: 'DataFlow Systems',
    revenue: 180,
    tokensUsed: 90000,
    cost: 45.0,
    prsScanned: 180,
    dateJoined: 'July 28, 2025',
  },
  {
    id: '4',
    company: 'CloudSecure Inc',
    revenue: 320,
    tokensUsed: 160000,
    cost: 80.0,
    prsScanned: 320,
    dateJoined: 'July 10, 2025',
  },
  {
    id: '5',
    company: 'DevOps Pro',
    revenue: 150,
    tokensUsed: 75000,
    cost: 37.5,
    prsScanned: 150,
    dateJoined: 'August 5, 2025',
  },
  {
    id: '6',
    company: 'CodeGuard Analytics',
    revenue: 420,
    tokensUsed: 210000,
    cost: 105.0,
    prsScanned: 420,
    dateJoined: 'June 20, 2025',
  },
  {
    id: '7',
    company: 'SecureNet Solutions',
    revenue: 280,
    tokensUsed: 140000,
    cost: 70.0,
    prsScanned: 280,
    dateJoined: 'July 22, 2025',
  },
  {
    id: '8',
    company: 'VulnScan Pro',
    revenue: 190,
    tokensUsed: 95000,
    cost: 47.5,
    prsScanned: 190,
    dateJoined: 'August 8, 2025',
  },
  {
    id: '9',
    company: 'CyberShield Labs',
    revenue: 350,
    tokensUsed: 175000,
    cost: 87.5,
    prsScanned: 350,
    dateJoined: 'June 15, 2025',
  },
  {
    id: '10',
    company: 'SafeCode Systems',
    revenue: 220,
    tokensUsed: 110000,
    cost: 55.0,
    prsScanned: 220,
    dateJoined: 'July 30, 2025',
  },
  {
    id: '11',
    company: 'Guardian Tech',
    revenue: 400,
    tokensUsed: 200000,
    cost: 100.0,
    prsScanned: 400,
    dateJoined: 'June 10, 2025',
  },
  {
    id: '12',
    company: 'SecureFlow Inc',
    revenue: 170,
    tokensUsed: 85000,
    cost: 42.5,
    prsScanned: 170,
    dateJoined: 'August 12, 2025',
  },
  {
    id: '13',
    company: 'CodeVault Security',
    revenue: 310,
    tokensUsed: 155000,
    cost: 77.5,
    prsScanned: 310,
    dateJoined: 'July 5, 2025',
  },
  {
    id: '14',
    company: 'DevShield Pro',
    revenue: 260,
    tokensUsed: 130000,
    cost: 65.0,
    prsScanned: 260,
    dateJoined: 'July 18, 2025',
  },
  {
    id: '15',
    company: 'VulnGuard Systems',
    revenue: 380,
    tokensUsed: 190000,
    cost: 95.0,
    prsScanned: 380,
    dateJoined: 'June 25, 2025',
  },
  {
    id: '16',
    company: 'SecureDev Labs',
    revenue: 200,
    tokensUsed: 100000,
    cost: 50.0,
    prsScanned: 200,
    dateJoined: 'August 3, 2025',
  },
  {
    id: '17',
    company: 'CodeProtect Inc',
    revenue: 290,
    tokensUsed: 145000,
    cost: 72.5,
    prsScanned: 290,
    dateJoined: 'July 12, 2025',
  },
  {
    id: '18',
    company: 'GuardianFlow Tech',
    revenue: 340,
    tokensUsed: 170000,
    cost: 85.0,
    prsScanned: 340,
    dateJoined: 'June 30, 2025',
  },
  {
    id: '19',
    company: 'SecureCode Pro',
    revenue: 240,
    tokensUsed: 120000,
    cost: 60.0,
    prsScanned: 240,
    dateJoined: 'July 25, 2025',
  },
  {
    id: '20',
    company: 'VulnShield Analytics',
    revenue: 360,
    tokensUsed: 180000,
    cost: 90.0,
    prsScanned: 360,
    dateJoined: 'June 18, 2025',
  },
  {
    id: '21',
    company: 'DevGuard Systems',
    revenue: 210,
    tokensUsed: 105000,
    cost: 52.5,
    prsScanned: 210,
    dateJoined: 'August 7, 2025',
  },
  {
    id: '22',
    company: 'CodeSecure Labs',
    revenue: 330,
    tokensUsed: 165000,
    cost: 82.5,
    prsScanned: 330,
    dateJoined: 'July 8, 2025',
  },
  {
    id: '23',
    company: 'GuardianVault Inc',
    revenue: 270,
    tokensUsed: 135000,
    cost: 67.5,
    prsScanned: 270,
    dateJoined: 'July 20, 2025',
  },
  {
    id: '24',
    company: 'SecureFlow Pro',
    revenue: 390,
    tokensUsed: 195000,
    cost: 97.5,
    prsScanned: 390,
    dateJoined: 'June 12, 2025',
  },
  {
    id: '25',
    company: 'VulnCode Tech',
    revenue: 230,
    tokensUsed: 115000,
    cost: 57.5,
    prsScanned: 230,
    dateJoined: 'August 10, 2025',
  },
]

export function CompanyBreakdown({
  title = 'Company breakdown',
  data = defaultData,
  className = '',
}: CompanyBreakdownProps) {
  const { currentPage, itemsPerPage, handlePageChange, handleItemsPerPageChange } = usePagination(10)

  const formatCurrency = (amount: number) => {
    return `$${amount.toFixed(2)}`
  }

  const formatNumber = (num: number) => {
    return num.toLocaleString()
  }

  // Paginate the data
  const paginatedData = paginateData(data, currentPage, itemsPerPage)

  return (
    <section className={cn('bg-surface-secondary rounded-lg p-6', className)}>
      <div className="flex flex-col items-start gap-y-6">
        <h2 className="text-base font-semibold text-white">{title}</h2>

        {/* Table */}
        <div className="w-full">
          <Table className="border-border-primary [border-collapse:separate] [border-spacing:0] rounded-lg border">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="border-border-primary text-text-secondary rounded-tl-md border-b px-4 py-5 text-sm font-semibold">
                  Company
                </TableHead>
                <TableHead className="border-border-primary text-text-secondary border-b px-4 py-5 text-left text-sm font-semibold">
                  Revenue
                </TableHead>
                <TableHead className="border-border-primary text-text-secondary border-b px-4 py-5 text-left text-sm font-semibold">
                  Tokens used
                </TableHead>
                <TableHead className="border-border-primary text-text-secondary border-b px-4 py-5 text-left text-sm font-semibold">
                  Cost
                </TableHead>
                <TableHead className="border-border-primary text-text-secondary border-b px-4 py-5 text-left text-sm font-semibold">
                  PRs scanned
                </TableHead>
                <TableHead className="border-border-primary text-text-secondary border-b px-4 py-5 text-left text-sm font-semibold">
                  Date joined
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-text-secondary border-none px-4 py-12 text-center">
                    No companies found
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
                        {item.company}
                      </TableCell>
                      <TableCell
                        className={cn(
                          'px-4 py-5 text-sm font-normal text-white',
                          isLast ? 'border-none' : 'border-border-primary border-b',
                        )}>
                        {formatCurrency(item.revenue)}
                      </TableCell>
                      <TableCell
                        className={cn(
                          'px-4 py-5 text-sm font-normal text-white',
                          isLast ? 'border-none' : 'border-border-primary border-b',
                        )}>
                        {formatNumber(item.tokensUsed)}
                      </TableCell>
                      <TableCell
                        className={cn(
                          'px-4 py-5 text-sm font-normal text-white',
                          isLast ? 'border-none' : 'border-border-primary border-b',
                        )}>
                        {formatCurrency(item.cost)}
                      </TableCell>
                      <TableCell
                        className={cn(
                          'px-4 py-5 text-sm font-normal text-white',
                          isLast ? 'border-none' : 'border-border-primary border-b',
                        )}>
                        {formatNumber(item.prsScanned)}
                      </TableCell>
                      <TableCell
                        className={cn(
                          'px-4 py-5 text-sm font-normal text-white',
                          isLast ? 'border-none' : 'border-border-primary border-b',
                        )}>
                        {item.dateJoined}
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
          itemsInfoLabel="companies"
        />
      </div>
    </section>
  )
}
