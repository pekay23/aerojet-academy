'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Search } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { SidebarLink } from './DashboardSidebar'
import { hasUnsavedForms } from '@/lib/ui/unsaved-forms'
import { confirmAction } from '@/lib/ui/confirm-action'

export function PortalNavigationSearch({
  links,
  basePath,
  open,
  onOpenChange,
}: {
  links: SidebarLink[]
  basePath: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-3">
        <PortalNavigationSearchContents links={links} basePath={basePath} onOpenChange={onOpenChange} />
      </DialogContent>
    </Dialog>
  )
}

function PortalNavigationSearchContents({
  links,
  basePath,
  onOpenChange,
}: {
  links: SidebarLink[]
  basePath: string
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)
  const destinations = useMemo(() => {
    const result: { label: string; group: string; href: string }[] = []
    const seen = new Set<string>()
    const add = (label: string, href: string, group: string) => {
      const path =
        !basePath || href === basePath || href.startsWith(basePath + '/') ? href : basePath + href
      if (!seen.has(path)) {
        seen.add(path)
        result.push({ label, href: path, group })
      }
    }
    let section = ''
    for (const link of links) {
      if (link.type === 'header') {
        section = link.label
        continue
      }
      if (link.href) add(link.label, link.href, section)
      for (const child of link.children ?? []) add(child.label, child.href, link.label)
    }
    return result
  }, [links, basePath])
  const results = useMemo(() => {
    const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
    return destinations
      .filter((item) =>
        terms.every((term) =>
          `${item.label} ${item.group} ${item.href}`.toLowerCase().includes(term)
        )
      )
      .slice(0, 30)
  }, [destinations, query])


  async function navigate(href: string) {
    onOpenChange(false)
    if (
      hasUnsavedForms() &&
      !(await confirmAction('You have unsaved changes. Leave this page and discard them?'))
    )
      return
    router.push(href)
  }

  return (
    <>
        <DialogHeader>
          <DialogTitle>Search portal pages</DialogTitle>
          <DialogDescription>Find a page available in your portal.</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2 rounded-lg border px-3">
          <Search className="text-muted-foreground h-4 w-4 shrink-0" aria-hidden="true" />
          <input
            autoFocus
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setSelected(0)
            }}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault()
                setSelected((index) =>
                  results.length
                    ? (index + (event.key === 'ArrowDown' ? 1 : -1) + results.length) %
                      results.length
                    : 0
                )
              }
              if (event.key === 'Enter' && results[selected]) {
                event.preventDefault()
                navigate(results[selected].href)
              }
            }}
            aria-label="Search portal pages"
            aria-controls="portal-search-results"
            placeholder="Search pages…"
            className="min-h-11 w-full min-w-0 bg-transparent text-sm outline-none"
          />
        </div>
        <div
          id="portal-search-results"
          className="max-h-[45dvh] space-y-1 overflow-y-auto"
          aria-label="Matching pages"
        >
          {results.length === 0 && (
            <p role="status" className="text-muted-foreground p-3 text-sm">
              No matching pages. Try a different search.
            </p>
          )}
          {results.map((item, index) => (
            <button
              key={item.href}
              type="button"
              onMouseEnter={() => setSelected(index)}
              onClick={() => navigate(item.href)}
              className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left ${selected === index ? 'bg-accent text-accent-foreground' : 'hover:bg-accent'}`}
            >
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{item.label}</span>
                {item.group && (
                  <span className="text-muted-foreground block text-xs">{item.group}</span>
                )}
              </span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          ))}
        </div>
    </>
  )
}
