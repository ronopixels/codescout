import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export interface PaginationProps {
  // Data props
  totalItems: number
  currentPage: number
  itemsPerPage: number

  // Callbacks
  onPageChange: (page: number) => void
  onItemsPerPageChange: (itemsPerPage: number) => void

  // Customization
  itemsPerPageOptions?: number[]
  maxVisiblePages?: number
  showItemsPerPage?: boolean
  showItemsInfo?: boolean

  // Styling
  className?: string
  variant?: 'default' | 'compact'

  // Labels
  itemsPerPageLabel?: string
  itemsInfoLabel?: string
  previousLabel?: string
  nextLabel?: string
}

export function Pagination({
  totalItems,
  currentPage,
  itemsPerPage,
  onPageChange,
  onItemsPerPageChange,
  itemsPerPageOptions = [5, 10, 25, 50],
  maxVisiblePages = 7,
  showItemsPerPage = true,
  showItemsInfo = true,
  className = '',
  variant = 'default',
  itemsPerPageLabel = 'per page',
  itemsInfoLabel = 'items',
  previousLabel = 'Previous',
  nextLabel = 'Next',
}: PaginationProps) {
  const totalPages = Math.ceil(totalItems / itemsPerPage)
  const startItem = totalItems > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0
  const endItem = Math.min(currentPage * itemsPerPage, totalItems)

  // Generate page numbers for pagination
  const getPageNumbers = () => {
    const pages: (number | string)[] = []

    if (totalPages <= maxVisiblePages) {
      // Show all pages if total is less than max visible
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i)
      }
    } else {
      // Always show first page
      pages.push(1)

      // Calculate start and end of visible range
      let start = Math.max(2, currentPage - Math.floor(maxVisiblePages / 2))
      const end = Math.min(totalPages - 1, start + maxVisiblePages - 3)

      // Adjust start if end is too close to totalPages
      if (end === totalPages - 1) {
        start = Math.max(2, totalPages - maxVisiblePages + 2)
      }

      // Add ellipsis if there's a gap
      if (start > 2) {
        pages.push('...')
      }

      // Add middle pages
      for (let i = start; i <= end; i++) {
        pages.push(i)
      }

      // Add ellipsis if there's a gap
      if (end < totalPages - 1) {
        pages.push('...')
      }

      // Always show last page if more than 1 page
      if (totalPages > 1) {
        pages.push(totalPages)
      }
    }

    return pages
  }

  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      onPageChange(page)
    }
  }

  const handleItemsPerPageChange = (value: string) => {
    const newItemsPerPage = parseInt(value, 10)
    onItemsPerPageChange(newItemsPerPage)
  }

  // Don't render if no items
  if (totalItems === 0) {
    return null
  }

  const pageNumbers = getPageNumbers()

  return (
    <div className={`flex w-full items-center justify-between ${className}`}>
      <div className="flex items-center gap-4">
        {/* Items per page dropdown */}
        {showItemsPerPage && (
          <Select value={itemsPerPage.toString()} onValueChange={handleItemsPerPageChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {itemsPerPageOptions.map((option) => (
                <SelectItem key={option} value={option.toString()}>
                  {option} {itemsPerPageLabel}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {/* Items info */}
        {showItemsInfo && (
          <span className="text-sm text-white">
            {startItem}-{endItem} of {totalItems} {itemsInfoLabel}
          </span>
        )}
      </div>

      {/* Pagination controls */}
      <div className="flex items-center gap-1">
        {/* Previous button */}
        {currentPage === 1 ? (
          <div className="flex h-8 w-8 cursor-not-allowed items-center justify-center rounded-md bg-[#1E272C] opacity-50">
            <ChevronLeft className="h-5 w-5 text-white" />
          </div>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handlePageChange(currentPage - 1)}
            className="hover:bg-surface-active h-8 w-8 cursor-pointer bg-[#1E272C] p-0 text-white"
            title={previousLabel}>
            <ChevronLeft className="h-5 w-5" />
          </Button>
        )}

        {/* Page numbers */}
        {variant === 'default' &&
          pageNumbers.map((page, index) => (
            <div key={index}>
              {page === '...' ? (
                <span className="px-2 text-base text-white">...</span>
              ) : (
                <Button
                  variant={currentPage === page ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => handlePageChange(page as number)}
                  className={`h-8 w-8 cursor-pointer p-0 ${
                    currentPage === page
                      ? 'bg-surface-active hover:bg-surface-active text-white'
                      : 'hover:bg-surface-active bg-[#1E272C] text-white'
                  }`}>
                  {page}
                </Button>
              )}
            </div>
          ))}

        {/* Next button */}
        {currentPage === totalPages ? (
          <div className="flex h-8 w-8 cursor-not-allowed items-center justify-center rounded-md bg-[#1E272C] opacity-50">
            <ChevronRight className="h-5 w-5 text-white" />
          </div>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handlePageChange(currentPage + 1)}
            className="hover:bg-surface-active h-8 w-8 cursor-pointer bg-[#1E272C] p-0 text-white"
            title={nextLabel}>
            <ChevronRight className="h-5 w-5" />
          </Button>
        )}
      </div>
    </div>
  )
}

// Hook for managing pagination state
export function usePagination(initialItemsPerPage: number = 5) {
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(initialItemsPerPage)

  const handlePageChange = (page: number) => {
    setCurrentPage(page)
  }

  const handleItemsPerPageChange = (newItemsPerPage: number) => {
    setItemsPerPage(newItemsPerPage)
    setCurrentPage(1) // Reset to first page when changing items per page
  }

  const resetPagination = () => {
    setCurrentPage(1)
  }

  return {
    currentPage,
    itemsPerPage,
    handlePageChange,
    handleItemsPerPageChange,
    resetPagination,
  }
}

// Utility function to paginate data
export function paginateData<T>(data: T[], currentPage: number, itemsPerPage: number): T[] {
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  return data.slice(startIndex, endIndex)
}
