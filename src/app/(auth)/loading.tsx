import React from 'react'

const Loading = () => {
  return (
    <div className="bg-surface-primary flex min-h-screen items-center justify-center">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#10c875] border-t-transparent"></div>
    </div>
  )
}

export default Loading
