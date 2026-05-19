'use client'

import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { RefreshCw, Download, Info } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useBillingContext, type Invoice } from '@/contexts/billing-context'
import { useOrganizationContext } from '@/contexts/organization-context'
import { toast } from 'sonner'

interface InvoiceTableProps {
  className?: string
}

export function InvoiceTable({ className = '' }: InvoiceTableProps) {
  const { currentOrganization } = useOrganizationContext()
  const { invoices, isLoadingBilling: loading, billingError: error, refreshBilling } = useBillingContext()

  const syncInvoices = async () => {
    try {
      const response = await fetch('/api/billing/sync-invoices', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          organizationId: currentOrganization?.id,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to sync invoices')
      }

      const data = await response.json()
      toast.success(data.message)

      // Refresh the billing data
      await refreshBilling()
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to sync invoices'
      toast.error(errorMessage)
    }
  }

  const formatCurrency = (amountCents: number, currency: string = 'USD') => {
    const amount = amountCents / 100
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency.toUpperCase(),
    }).format(amount)
  }

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '-'
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  }

  const getInvoiceDate = (invoice: Invoice) => {
    // For paid invoices, show the payment date
    if (invoice.status === 'paid' && invoice.paidAt) {
      return formatDate(invoice.paidAt)
    }
    // For other invoices, show the creation date
    return formatDate(invoice.createdAt)
  }

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      draft: { label: 'Draft', className: 'bg-gray-500/20 text-gray-300' },
      open: { label: 'Open', className: 'bg-yellow-500/20 text-yellow-300' },
      paid: { label: 'Paid', className: 'bg-green-500/20 text-green-300' },
      void: { label: 'Void', className: 'bg-red-500/20 text-red-300' },
      uncollectible: { label: 'Uncollectible', className: 'bg-red-500/20 text-red-300' },
    }

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.draft

    return <span className={cn('rounded-full px-2 py-1 text-xs font-medium', config.className)}>{config.label}</span>
  }

  if (loading) {
    return (
      <section className={cn('bg-surface-secondary rounded-lg p-6', className)}>
        <div className="flex flex-col items-start gap-y-6">
          <h2 className="text-base font-semibold text-white">Invoices</h2>
          <div className="bg-surface-tertiary h-32 w-full animate-pulse rounded-lg"></div>
        </div>
      </section>
    )
  }

  return (
    <section className={cn('bg-surface-secondary rounded-lg p-6', className)}>
      <div className="flex flex-col items-start gap-y-6">
        <div className="flex w-full items-center justify-between">
          <div className="flex flex-col gap-1">
            <h2 className="text-base font-semibold text-white">Invoices</h2>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={syncInvoices}
              disabled={loading}
              className="border-white bg-transparent text-white hover:bg-white hover:text-black">
              <Download className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={refreshBilling}
              disabled={loading}
              className="border-white bg-transparent text-white hover:bg-white hover:text-black">
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>

        {error && !loading && (
          <div className="w-full rounded-lg border border-red-500/20 bg-red-500/10 p-4">
            <p className="text-sm text-red-400">{error}</p>
          </div>
        )}

        {/* Table */}
        <div className="w-full">
          <Table className="border-border-primary [border-collapse:separate] [border-spacing:0] rounded-lg border">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="border-border-primary text-text-secondary rounded-tl-md border-b px-4 py-5 text-sm font-semibold">
                  Invoice
                </TableHead>
                <TableHead className="border-border-primary text-text-secondary border-b px-4 py-5 text-sm font-semibold">
                  <div className="flex items-center gap-1">
                    Date (Paid/Created)
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger>
                          <Info className="text-text-secondary h-3 w-3" />
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>Shows payment date for paid invoices, creation date for others</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                </TableHead>
                <TableHead className="border-border-primary text-text-secondary border-b px-4 py-5 text-sm font-semibold">
                  Status
                </TableHead>
                <TableHead className="border-border-primary text-text-secondary border-b px-4 py-5 text-sm font-semibold">
                  Amount
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-text-secondary border-none px-4 py-12 text-center">
                    No invoices found
                  </TableCell>
                </TableRow>
              ) : (
                invoices.map((invoice, idx) => {
                  const isLast = idx === invoices.length - 1
                  return (
                    <TableRow key={invoice.id}>
                      <TableCell
                        className={cn(
                          'px-4 py-5 text-sm font-normal text-white',
                          isLast ? 'border-none' : 'border-border-primary border-b',
                        )}>
                        {invoice.invoiceNumber || 'N/A'}
                      </TableCell>
                      <TableCell
                        className={cn(
                          'px-4 py-5 text-sm font-normal text-white',
                          isLast ? 'border-none' : 'border-border-primary border-b',
                        )}>
                        {getInvoiceDate(invoice)}
                      </TableCell>
                      <TableCell
                        className={cn(
                          'px-4 py-5 text-sm font-normal text-white',
                          isLast ? 'border-none' : 'border-border-primary border-b',
                        )}>
                        {getStatusBadge(invoice.status)}
                      </TableCell>
                      <TableCell
                        className={cn(
                          'px-4 py-5 text-sm font-normal text-white',
                          isLast ? 'border-none' : 'border-border-primary border-b',
                        )}>
                        {formatCurrency(invoice.amountCents, invoice.currency)}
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
