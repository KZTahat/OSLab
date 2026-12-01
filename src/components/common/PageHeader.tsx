import { useEffect } from 'react'

interface PageHeaderProps {
  title: string
  description?: string
}

export function PageHeader({ title, description }: PageHeaderProps) {
  useEffect(() => {
    document.title = `${title} | OS Lab`
  }, [title])

  return (
    <header className="page-header">
      <h1 tabIndex={-1}>{title}</h1>
      {description && <p>{description}</p>}
    </header>
  )
}
