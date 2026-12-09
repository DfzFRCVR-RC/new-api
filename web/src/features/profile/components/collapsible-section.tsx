import { ChevronDown } from 'lucide-react'
import { useState } from 'react'

type Props = {
  title: string
  description?: string
  children: React.ReactNode
  defaultOpen?: boolean
}

/**
 * 可折叠的分区：默认收起，点标题展开。
 */
export function CollapsibleSection({ title, description, children, defaultOpen = false }: Props) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <div className='border-b'>
      <button
        type='button'
        onClick={() => setOpen((v) => !v)}
        className='hover:bg-accent/40 flex w-full items-center justify-between gap-3 px-3 py-3 text-left transition-colors sm:px-5'
      >
        <div className='min-w-0'>
          <p className='text-sm font-medium'>{title}</p>
          {description ? (
            <p className='text-muted-foreground mt-0.5 text-xs'>{description}</p>
          ) : null}
        </div>
        <ChevronDown
          className={`text-muted-foreground h-4 w-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open ? <div className='px-3 pb-4 sm:px-5'>{children}</div> : null}
    </div>
  )
}
