import { Loader2, Search, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'

export type PickedUser = {
  id: number
  username: string
  display_name?: string
}

type Props = {
  value: number[]
  onChange: (ids: number[]) => void
  /** 已选用户的展示信息缓存，避免重复请求 */
  knownUsers?: Record<number, PickedUser>
}

type SearchResp = {
  success: boolean
  data?: {
    items?: Array<{ id: number; username: string; display_name?: string }>
  }
}

/**
 * 用户选择器：搜索（用户名 / ID）+ 点选 + 批量添加
 */
export function UserPicker({ value, onChange, knownUsers = {} }: Props) {
  const { t } = useTranslation()
  const [keyword, setKeyword] = useState('')
  const [results, setResults] = useState<PickedUser[]>([])
  const [loading, setLoading] = useState(false)
  const [cache, setCache] = useState<Record<number, PickedUser>>(knownUsers)

  const search = useCallback(async (kw: string) => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set('keyword', kw)
      params.set('group', '')
      params.set('p', '1')
      params.set('page_size', '20')
      const res = await api.get(`/api/user/search?${params.toString()}`, {
        skipErrorHandler: true,
      })
      const d = (res.data as SearchResp).data
      const items = d?.items ?? []
      setResults(items.map((u) => ({ id: u.id, username: u.username, display_name: u.display_name })))
    } catch {
      setResults([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void search('')
  }, [search])

  const add = (u: PickedUser) => {
    if (value.includes(u.id)) return
    setCache((p) => ({ ...p, [u.id]: u }))
    onChange([...value, u.id])
  }

  const addAll = () => {
    const next = [...value]
    const c = { ...cache }
    for (const u of results) {
      if (!next.includes(u.id)) {
        next.push(u.id)
        c[u.id] = u
      }
    }
    setCache(c)
    onChange(next)
  }

  const remove = (id: number) => onChange(value.filter((x) => x !== id))

  const clearAll = () => onChange([])

  return (
    <div className='space-y-2'>
      <div className='flex gap-2'>
        <div className='relative flex-1'>
          <Search className='text-muted-foreground absolute top-2.5 left-2.5 h-4 w-4' />
          <Input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void search(keyword)
            }}
            placeholder={t('搜索用户名或用户 ID')}
            className='h-9 pl-8'
          />
        </div>
        <Button type='button' size='sm' variant='outline' onClick={() => void search(keyword)}>
          {t('搜索')}
        </Button>
        {results.length > 0 ? (
          <Button type='button' size='sm' variant='ghost' onClick={addAll}>
            {t('全部添加')}
          </Button>
        ) : null}
        {value.length > 0 ? (
          <Button type='button' size='sm' variant='ghost' onClick={clearAll}>
            {t('全部清除')}
          </Button>
        ) : null}
      </div>

      {loading ? (
        <div className='text-muted-foreground flex items-center gap-2 text-xs'>
          <Loader2 className='h-3 w-3 animate-spin' />
          {t('搜索中…')}
        </div>
      ) : (
        <div className='max-h-40 space-y-1 overflow-y-auto rounded-md border p-1.5'>
          {results.length === 0 ? (
            <p className='text-muted-foreground p-1 text-xs'>{t('无匹配用户')}</p>
          ) : (
            results.map((u) => {
              const picked = value.includes(u.id)
              return (
                <button
                  key={u.id}
                  type='button'
                  onClick={() => (picked ? remove(u.id) : add(u))}
                  className={`hover:bg-accent flex w-full items-center justify-between rounded px-2 py-1 text-left text-xs transition-colors ${
                    picked ? 'bg-accent/60' : ''
                  }`}
                >
                  <span className='truncate'>
                    <span className='font-mono'>{u.username}</span>
                    {u.display_name && u.display_name !== u.username ? (
                      <span className='text-muted-foreground ml-1.5'>({u.display_name})</span>
                    ) : null}
                  </span>
                  <span className='text-muted-foreground ml-2 shrink-0'>#{u.id}</span>
                </button>
              )
            })
          )}
        </div>
      )}

      {value.length > 0 ? (
        <div className='flex flex-wrap gap-1.5'>
          {value.map((id) => {
            const u = cache[id]
            return (
              <Badge key={id} variant='secondary' className='gap-1 text-xs'>
                <span className='font-mono'>{u?.username ?? `#${id}`}</span>
                <button type='button' onClick={() => remove(id)} className='hover:text-destructive'>
                  <X className='h-3 w-3' />
                </button>
              </Badge>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
