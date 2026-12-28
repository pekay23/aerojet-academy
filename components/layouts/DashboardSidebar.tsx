'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import Logo from '@/components/shared/Logo'
import { usePathname, useSearchParams } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { useTheme } from '@/components/shared/theme-provider'
import {
  ChevronDown,
  LogOut,
  Menu,
  X,
  Home,
  PanelLeftClose,
  PanelLeft,
  Sun,
  Moon,
  Monitor,
  Search,
  Bell,
  Mail,
} from 'lucide-react'
import { ElementType } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { PortalNavigationSearch } from './PortalNavigationSearch'
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet'

export type SidebarLinkItem = {
  type?: 'link'
  label: string
  href: string
  icon?: ElementType
  badge?: number
  /** Stable selector for the onboarding tour (`[data-tour-id=...]`). */
  tourId?: string
  children?: { label: string; href: string; badge?: number }[]
}

export type SidebarLinkHeader = {
  type: 'header'
  label: string
  href?: never
  icon?: never
  badge?: never
  children?: never
}

export type SidebarLink = SidebarLinkItem | SidebarLinkHeader

function buildHref(basePath: string, href: string) {
  if (!basePath) return href
  if (href === basePath || href.startsWith(`${basePath}/`)) return href
  return `${basePath}${href}`
}

interface DashboardSidebarProps {
  links: SidebarLink[]
  portalLabel: string
  portalColor?: string
  userName?: string
  userRole?: string
  userImage?: string
  basePath?: string
  userMenuItems?: SidebarLinkItem[]
  appVersion?: string
  onBack?: () => void
  backLabel?: string
}

/* ── Mobile Top Bar with inline breadcrumb ─────────────────────────── */
function segmentToLabel(segment: string): string {
  if (segment.length > 20) return '...'
  return segment
    .replace(/\[.*?\]/g, '')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

function MobileTopBar({
  portalLabel,
  onOpenMenu,
  onOpenSearch,
}: {
  portalLabel: string
  onOpenMenu: () => void
  onOpenSearch: () => void
}) {
  const pathname = usePathname()
  const portalRoots = ['staff', 'student', 'instructor', 'applicant', 'examiner']
  const root = pathname.split('/')[1]
  const [unread, setUnread] = useState({ notifications: false, messages: false })
  useEffect(() => {
    if (!portalRoots.includes(root)) return
    const media = window.matchMedia('(max-width: 1023px)')
    let active = true
    const refresh = () => {
      if (!media.matches) return
      fetch(`/api/${root}/topbar-items`)
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => {
          if (active && data)
            setUnread({
              notifications: (data.notifications ?? []).some(
                (item: { isRead: boolean }) => !item.isRead
              ),
              messages: (data.messages ?? []).some((item: { isRead: boolean }) => !item.isRead),
            })
        })
        .catch(() => {})
    }
    refresh()
    media.addEventListener('change', refresh)
    return () => {
      active = false
      media.removeEventListener('change', refresh)
    }
  }, [root, pathname])
  const segments = pathname
    .split('/')
    .filter((s) => Boolean(s) && !s.startsWith('(') && !s.endsWith(')'))

  const subSegments =
    segments.length > 0 && portalRoots.includes(segments[0]) ? segments.slice(1) : segments

  const displaySegments = subSegments.length > 2 ? subSegments.slice(-2) : subSegments
  const currentPageLabel = displaySegments.length === 0 ? 'Dashboard' : null

  return (
    <div className="border-border/50 fixed top-0 right-0 left-0 z-40 flex items-center gap-2 border-b bg-white/95 px-3 py-2 backdrop-blur-lg lg:hidden dark:bg-slate-900/95">
      {/* Hamburger */}
      <button
        onClick={onOpenMenu}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-md transition-transform active:scale-95 dark:bg-slate-700"
        aria-label="Open navigation menu"
      >
        <Menu className="h-4 w-4" aria-hidden="true" />
      </button>

      {/* Breadcrumb trail */}
      <nav className="flex min-w-0 items-center gap-1.5 overflow-hidden" aria-label="Breadcrumb">
        {currentPageLabel ? (
          <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
            {currentPageLabel}
          </span>
        ) : (
          displaySegments.map((segment, i) => {
            const isLast = i === displaySegments.length - 1
            const label = segmentToLabel(segment)

            return (
              <span key={i} className="flex shrink-0 items-center gap-1.5">
                {i > 0 && <span className="text-xs text-slate-500 dark:text-slate-500">/</span>}
                <span
                  className={`max-w-30 truncate text-xs ${
                    isLast
                      ? 'font-bold text-slate-800 dark:text-slate-100'
                      : 'font-medium text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {label}
                </span>
              </span>
            )
          })
        )}
      </nav>

      <div className="ml-auto flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Search portal pages"
          className="hover:bg-accent flex h-11 w-11 items-center justify-center rounded-lg"
        >
          <Search className="h-5 w-5" />
        </button>
        {portalRoots.includes(root) &&
          (
            [
              ['notifications', 'Notifications', Bell],
              ['messages', 'Messages', Mail],
            ] as const
          ).map(([key, label, Icon]) => (
            <Link
              key={key}
              href={`/${root}/${key}`}
              aria-label={`${label}${unread[key] ? ', unread items' : ''}`}
              className="hover:bg-accent relative flex h-11 w-11 items-center justify-center rounded-lg"
            >
              <Icon className="h-5 w-5" />
              {unread[key] && (
                <span className="absolute top-2 right-2 h-2.5 w-2.5 rounded-full bg-blue-600 ring-2 ring-white dark:ring-slate-900" />
              )}
            </Link>
          ))}
      </div>
      <span className="hidden text-xs font-bold text-slate-500 uppercase sm:inline dark:text-slate-400">
        {portalLabel.replace(' Portal', '')}
      </span>
    </div>
  )
}
/* ── Nav item with optional tooltip when collapsed ── */
function NavItem({
  href,
  icon: Icon,
  label,
  badge,
  active,
  collapsed,
  basePath,
  setMobileOpen,
  hoveredItem,
  setHoveredItem,
  tourId,
}: {
  href: string
  icon?: ElementType
  label: string
  badge?: number
  active: boolean
  collapsed: boolean
  basePath: string
  setMobileOpen: (open: boolean) => void
  hoveredItem: string | null
  setHoveredItem: (key: string | null) => void
  tourId?: string
}) {
  const itemKey = `nav-${href}`
  const isHovered = hoveredItem === itemKey && !active && !collapsed

  const content = (
    <Link
      href={basePath + href}
      onClick={() => setMobileOpen(false)}
      onMouseEnter={() => !collapsed && setHoveredItem(itemKey)}
      onMouseLeave={() => setHoveredItem(null)}
      data-tour-id={tourId}
      className={`relative flex items-center rounded-xl border px-3 py-2.5 text-sm font-medium transition-all duration-150 ease-out ${
        collapsed ? 'mx-auto h-10 w-10 justify-center p-0' : 'gap-3'
      } ${
        active
          ? 'border-sidebar-border/40 bg-sidebar-accent text-sidebar-foreground font-semibold shadow-sm'
          : 'text-sidebar-foreground/60 hover:text-sidebar-foreground border-transparent'
      }`}
    >
      {isHovered && (
        <motion.div
          layoutId="sidebar-hover"
          className="bg-sidebar-accent/60 absolute inset-0 rounded-xl"
          style={{ zIndex: 0 }}
          transition={{ type: 'spring', bounce: 0.15, duration: 0.4 }}
        />
      )}
      {Icon && <Icon className="relative z-10 h-4.5 w-4.5 shrink-0" />}
      {!collapsed && <span className="relative z-10 flex-1">{label}</span>}
      {!collapsed && badge ? (
        <span className="relative z-10 min-w-4.5 rounded-full bg-red-500 px-1.5 py-0.5 text-center text-[10px] font-black text-white">
          {badge}
        </span>
      ) : null}
    </Link>
  )

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{content}</TooltipTrigger>
        <TooltipContent side="right" className="flex items-center gap-2">
          {label}
          {badge ? (
            <span className="min-w-4 rounded-full bg-red-500 px-1 py-0.5 text-center text-[10px] font-black text-white">
              {badge}
            </span>
          ) : null}
        </TooltipContent>
      </Tooltip>
    )
  }

  return content
}

/* ── Group item with optional tooltip when collapsed ── */
function GroupItem({
  link,
  collapsed,
  openGroups,
  toggleGroup,
  basePath,
  setMobileOpen,
  isActivePath,
  isGroupActive,
  hoveredItem,
  setHoveredItem,
}: {
  link: SidebarLinkItem
  collapsed: boolean
  openGroups: string[]
  toggleGroup: (label: string) => void
  basePath: string
  setMobileOpen: (open: boolean) => void
  isActivePath: (href: string) => boolean
  isGroupActive: (link: SidebarLink) => boolean
  hoveredItem: string | null
  setHoveredItem: (key: string | null) => void
}) {
  const Icon = link.icon
  const active = isGroupActive(link)
  const isOpen = openGroups.includes(link.label)
  const groupKey = `group-${link.label}`
  const isHovered = hoveredItem === groupKey && !active && !collapsed

  const trigger = (
    <button
      onClick={() => toggleGroup(link.label)}
      onMouseEnter={() => !collapsed && setHoveredItem(groupKey)}
      onMouseLeave={() => setHoveredItem(null)}
      data-tour-id={link.tourId}
      className={`relative flex w-full items-center rounded-xl border px-3 py-2.5 text-sm font-medium transition-all duration-150 ease-out ${
        collapsed ? 'mx-auto h-10 w-10 justify-center p-0' : 'gap-3'
      } ${
        active
          ? 'border-sidebar-border/40 bg-sidebar-accent text-sidebar-foreground font-semibold shadow-sm'
          : 'text-sidebar-foreground/60 hover:text-sidebar-foreground border-transparent'
      }`}
    >
      {isHovered && (
        <motion.div
          layoutId="sidebar-hover"
          className="bg-sidebar-accent/60 absolute inset-0 rounded-xl"
          style={{ zIndex: 0 }}
          transition={{ type: 'spring', bounce: 0.15, duration: 0.4 }}
        />
      )}
      {Icon && <Icon className="relative z-10 h-4.5 w-4.5 shrink-0" />}
      {!collapsed && <span className="relative z-10 flex-1 text-left">{link.label}</span>}
      {!collapsed && link.badge ? (
        <span className="relative z-10 min-w-4.5 rounded-full bg-red-500 px-1.5 py-0.5 text-center text-[10px] font-black text-white">
          {link.badge}
        </span>
      ) : null}
      {!collapsed && (
        <ChevronDown
          className={`relative z-10 h-3.5 w-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`}
        />
      )}
    </button>
  )

  return (
    <div>
      {collapsed ? (
        <Tooltip>
          <TooltipTrigger asChild>{trigger}</TooltipTrigger>
          <TooltipContent side="right" className="flex items-center gap-2">
            {link.label}
            {link.badge ? (
              <span className="min-w-4 rounded-full bg-red-500 px-1 py-0.5 text-center text-[10px] font-black text-white">
                {link.badge}
              </span>
            ) : null}
          </TooltipContent>
        </Tooltip>
      ) : (
        trigger
      )}
      {!collapsed && isOpen && link.children && (
        <div className="border-sidebar-border mt-0.5 ml-7 space-y-0.5 border-l pl-3">
          {link.children.map((child) => {
            const childKey = `child-${child.href}`
            const childActive = isActivePath(child.href)
            const childHovered = hoveredItem === childKey && !childActive
            return (
              <Link
                key={child.href}
                href={basePath + child.href}
                onClick={() => setMobileOpen(false)}
                onMouseEnter={() => setHoveredItem(childKey)}
                onMouseLeave={() => setHoveredItem(null)}
                className={`relative flex items-center rounded-xl px-3 py-2 text-[13px] font-medium transition-all ${
                  childActive
                    ? 'bg-sidebar-accent text-sidebar-foreground font-semibold'
                    : 'text-sidebar-foreground/60 hover:text-sidebar-foreground'
                }`}
              >
                {childHovered && (
                  <motion.div
                    layoutId="sidebar-hover"
                    className="bg-sidebar-accent/60 absolute inset-0 rounded-xl"
                    style={{ zIndex: 0 }}
                    transition={{ type: 'spring', bounce: 0.15, duration: 0.4 }}
                  />
                )}
                <span className="relative z-10 flex-1">{child.label}</span>
                {child.badge ? (
                  <span className="relative z-10 min-w-4.5 rounded-full bg-red-500 px-1.5 py-0.5 text-center text-[10px] font-black text-white">
                    {child.badge}
                  </span>
                ) : null}
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}

/* ── User profile panel ── */
const THEME_OPTIONS = [
  { value: 'light', icon: Sun, label: 'Light' },
  { value: 'dark', icon: Moon, label: 'Dark' },
  { value: 'system', icon: Monitor, label: 'System' },
] as const

function UserMenu({
  collapsed,
  userImage,
  userName,
  userRole,
  portalColor,
  basePath,
  userMenuItems,
  theme,
  setTheme,
}: {
  collapsed: boolean
  userImage?: string
  userName?: string
  userRole?: string
  portalColor: string
  basePath: string
  userMenuItems?: SidebarLinkItem[]
  theme: string | undefined
  setTheme: (t: string) => void
}) {
  const [open, setOpen] = useState(false)

  const initials = userName
    ? userName
        .split(' ')
        .map((w) => w[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : '?'

  const avatar = () => (
    <div className="border-sidebar-border/50 bg-sidebar-accent relative h-8 w-8 shrink-0 overflow-hidden rounded-xl border">
      {userImage ? (
        <Image
          src={userImage}
          alt={userName || 'User'}
          fill
          sizes="32px"
          className="object-cover"
          priority={false}
        />
      ) : (
        <div className="text-sidebar-foreground/50 flex h-full w-full items-center justify-center text-[11px] font-black uppercase">
          {initials}
        </div>
      )}
    </div>
  )

  const menuLink =
    'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-sidebar-foreground/70 transition-all duration-150 ease-out hover:bg-sidebar-accent hover:text-sidebar-foreground'

  return (
    <div className="relative">
      {/* Click-outside overlay */}
      <AnimatePresence>
        {open && (
          <motion.div
            key="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Panel */}
      <AnimatePresence>
        {open && (
          <motion.div
            key="panel"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ type: 'spring', bounce: 0.1, duration: 0.22 }}
            className="bg-sidebar/95 absolute right-0 bottom-full left-0 z-50 mb-2 overflow-hidden rounded-2xl border border-white/15 shadow-2xl backdrop-blur-xl"
          >
            <div className="p-1.5">
              {userMenuItems?.map((item) => {
                const Icon = item.icon

                return (
                  <Link
                    key={item.href}
                    href={buildHref(basePath, item.href)}
                    onClick={() => setOpen(false)}
                    className={menuLink}
                  >
                    {Icon ? <Icon className="text-sidebar-foreground/40 h-4 w-4" /> : null}
                    {!collapsed && item.label}
                  </Link>
                )
              })}

              {/* Homepage */}
              <Link href="/" onClick={() => setOpen(false)} className={menuLink}>
                <Home className="text-sidebar-foreground/40 h-4 w-4" />
                {!collapsed && 'Homepage'}
              </Link>

              {/* Appearance */}
              {!collapsed && (
                <>
                  <div className="bg-sidebar-border/50 my-1.5 h-px" />
                  <div className="px-1 py-1.5">
                    <p className="text-sidebar-foreground/30 mb-2 px-2 text-[10px] font-black tracking-widest uppercase">
                      Appearance
                    </p>
                    <div className="flex gap-1 rounded-2xl bg-black/20 p-1.5 ring-1 ring-white/5">
                      {THEME_OPTIONS.map(({ value, icon: Icon, label }) => (
                        <button
                          key={value}
                          onClick={() => setTheme(value)}
                          className={`relative flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-[10px] font-bold transition-all duration-150 ${
                            theme === value
                              ? 'bg-sidebar-accent text-sidebar-foreground shadow-md ring-1 ring-white/10'
                              : 'text-sidebar-foreground/35 hover:text-sidebar-foreground/70'
                          }`}
                        >
                          <Icon className="h-3 w-3" />
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <div className="bg-sidebar-border/50 my-1.5 h-px" />

              {/* Sign out */}
              <button
                onClick={() => signOut({ callbackUrl: `${window.location.origin}/login` })}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-red-400 transition-all duration-150 hover:bg-red-500/10 hover:text-red-300"
              >
                <LogOut className="h-4 w-4" />
                {!collapsed && 'Sign Out'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Trigger */}
      {collapsed ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={() => setOpen((v) => !v)}
              className="border-sidebar-border/40 bg-sidebar-accent/20 hover:border-sidebar-border/70 hover:bg-sidebar-accent/50 mx-auto flex h-10 w-10 items-center justify-center rounded-xl border transition-all duration-150 ease-out"
            >
              {avatar()}
            </button>
          </TooltipTrigger>
          <TooltipContent side="right">{userName || 'User menu'}</TooltipContent>
        </Tooltip>
      ) : (
        <button
          onClick={() => setOpen((v) => !v)}
          className="border-sidebar-border/40 bg-sidebar-accent/20 hover:border-sidebar-border/70 hover:bg-sidebar-accent/50 flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-all duration-150 ease-out"
        >
          {avatar()}
          <div className="min-w-0 flex-1">
            <p className="text-sidebar-foreground truncate text-xs font-bold">
              {userName || 'User'}
            </p>
            {userRole && (
              <p
                className={`mt-0.5 truncate text-[10px] font-bold tracking-widest uppercase ${portalColor}`}
              >
                {userRole}
              </p>
            )}
          </div>
          <ChevronDown
            className={`text-sidebar-foreground/30 h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
              open ? 'rotate-180' : ''
            }`}
          />
        </button>
      )}
    </div>
  )
}

function renderSidebarContent({
  isCollapsed,
  setIsCollapsed,
  links,
  basePath,
  portalLabel,
  portalColor,
  userName,
  userRole,
  userImage,
  userMenuItems,
  openGroups,
  toggleGroup,
  isActivePath,
  isGroupActive,
  setMobileOpen,
  hoveredItem,
  setHoveredItem,
  theme,
  setTheme,
  appVersion,
  forceFull = false,
  onBack,
  backLabel,
  onOpenSearch,
}: {
  isCollapsed: boolean
  setIsCollapsed: (c: boolean) => void
  links: SidebarLink[]
  basePath: string
  portalLabel: string
  portalColor: string
  userName?: string
  userRole?: string
  userImage?: string
  userMenuItems?: SidebarLinkItem[]
  openGroups: string[]
  toggleGroup: (label: string) => void
  isActivePath: (href: string) => boolean
  isGroupActive: (link: SidebarLink) => boolean
  setMobileOpen: (open: boolean) => void
  hoveredItem: string | null
  setHoveredItem: (key: string | null) => void
  theme: string | undefined
  setTheme: (t: string) => void
  appVersion?: string
  forceFull?: boolean
  onBack?: () => void
  backLabel?: string
  onOpenSearch: () => void
}) {
  const collapsed = forceFull ? false : isCollapsed

  return (
    <div className="flex h-full flex-col">
      {/* Logo & Collapse Toggle */}
      <div
        className={`border-sidebar-border relative flex flex-col border-b px-5 py-5 ${
          collapsed ? 'items-center' : ''
        }`}
      >
        <div className="flex items-center justify-between">
          <Link
            href={basePath || '/'}
            className={`flex items-center gap-3 ${collapsed ? 'justify-center' : ''}`}
          >
            {collapsed ? (
              <Image
                src="/apple-touch-icon.webp"
                alt="Aerojet Academy"
                width={32}
                height={32}
                className="h-8 w-8"
                priority
              />
            ) : (
              <Logo tone="onDark" className="h-8 w-auto" priority />
            )}
          </Link>

          {!collapsed && (
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="text-sidebar-foreground/40 hover:bg-sidebar-accent hover:text-sidebar-foreground hidden h-8 w-8 items-center justify-center rounded-md transition-all lg:flex"
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {collapsed && (
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="text-sidebar-foreground/40 hover:bg-sidebar-accent hover:text-sidebar-foreground mt-4 hidden h-8 w-8 items-center justify-center rounded-md transition-all lg:flex"
            title="Expand sidebar"
            aria-label="Expand sidebar"
          >
            <PanelLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        {!collapsed && (
          <div className="mt-2 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span
                className={`block text-[10px] font-black tracking-[0.2em] uppercase ${portalColor}`}
              >
                {portalLabel}
              </span>
            </div>
            {appVersion && (
              <span className="bg-sidebar-foreground/10 text-sidebar-foreground/70 rounded-md px-1.5 py-0.5 text-[9px] font-black">
                v{appVersion}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Nav Links */}
      <nav
        id="sidebar-nav"
        className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4"
        style={{
          scrollbarWidth: 'thin',
          scrollbarColor: 'rgba(255,255,255,0.08) transparent',
        }}
      >
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false)
            onOpenSearch()
          }}
          aria-label="Search portal pages"
          title="Search portal pages"
          className={`border-sidebar-border text-sidebar-foreground/80 hover:bg-sidebar-accent mb-3 flex min-h-11 w-full items-center gap-3 rounded-xl border px-3 text-sm ${collapsed ? 'justify-center' : ''}`}
        >
          <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
          {!collapsed && (
            <>
              <span>Search pages</span>
              <kbd className="ml-auto text-xs opacity-70">⌘ K</kbd>
            </>
          )}
        </button>
        {onBack && (
          <button
            onClick={onBack}
            className={`group text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground mb-2 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all ${
              collapsed ? 'justify-center' : ''
            }`}
            title="Go back"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4 shrink-0 transition-transform group-hover:-translate-x-1"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
            {!collapsed && <span>{backLabel || 'Back'}</span>}
          </button>
        )}

        {links.map((link, idx) => {
          if (link.type === 'header') {
            return (
              <div
                key={link.label || idx}
                className={`text-muted-foreground/50 px-3 pt-5 pb-2 text-[10px] font-black tracking-widest uppercase transition-all ${
                  collapsed ? 'text-center' : ''
                }`}
              >
                {collapsed ? '---' : link.label}
              </div>
            )
          }

          if (link.children) {
            return (
              <GroupItem
                key={link.label}
                link={link}
                collapsed={collapsed}
                openGroups={openGroups}
                toggleGroup={toggleGroup}
                basePath={basePath}
                setMobileOpen={setMobileOpen}
                isActivePath={isActivePath}
                isGroupActive={isGroupActive}
                hoveredItem={hoveredItem}
                setHoveredItem={setHoveredItem}
              />
            )
          }

          return (
            <NavItem
              key={link.href}
              href={link.href}
              icon={link.icon}
              label={link.label}
              badge={link.badge}
              active={!!isActivePath(link.href)}
              collapsed={collapsed}
              basePath={basePath}
              setMobileOpen={setMobileOpen}
              hoveredItem={hoveredItem}
              setHoveredItem={setHoveredItem}
              tourId={link.tourId}
            />
          )
        })}
      </nav>

      {/* Footer — User Dropdown Menu */}
      <div id="sidebar-user-menu" className="border-sidebar-border border-t px-3 py-4">
        <UserMenu
          collapsed={collapsed}
          userImage={userImage}
          userName={userName}
          userRole={userRole}
          portalColor={portalColor}
          basePath={basePath}
          userMenuItems={userMenuItems}
          theme={theme}
          setTheme={setTheme}
        />
      </div>
    </div>
  )
}

export default function DashboardSidebar({
  links,
  portalLabel,
  portalColor = 'text-blue-400',
  userName,
  userRole,
  userImage,
  basePath = '',
  userMenuItems,
  appVersion,
  onBack,
  backLabel,
}: DashboardSidebarProps) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { theme, setTheme } = useTheme()
  const [_mounted, setMounted] = useState(false)
  const [openGroups, setOpenGroups] = useState<string[]>([])
  const [mobileOpen, setMobileOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [hoveredItem, setHoveredItem] = useState<string | null>(null)

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setMobileOpen(false)
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true)
  }, [])

  useEffect(() => {
    links.forEach((link) => {
      if (link.children) {
        const isActive = link.children.some((child) => pathname.startsWith(basePath + child.href))
        if (isActive) {
          setOpenGroups((prev) => (prev.includes(link.label) ? prev : [...prev, link.label]))
        }
      }
    })
  }, [pathname, links, basePath])

  const toggleGroup = (label: string) => {
    if (isCollapsed) setIsCollapsed(false)
    setOpenGroups((prev) =>
      prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label]
    )
  }

  const _getComparableUrl = (href: string) => {
    if (!href.includes('?')) return basePath + href
    return basePath + href
  }

  const isActivePath = (href: string) => {
    if (href.includes('?')) {
      const url = new URL(`http://localhost${basePath}${href}`)
      let allMatch = true
      url.searchParams.forEach((val, key) => {
        if (searchParams.get(key) !== val) allMatch = false
      })
      return pathname === url.pathname && allMatch
    }
    return pathname === basePath + href
  }

  const isGroupActive = (link: SidebarLink): boolean => {
    if (link.type === 'header') return false
    if (link.href && isActivePath(link.href)) return true
    return link.children?.some((c) => isActivePath(c.href)) ?? false
  }

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`bg-sidebar border-sidebar-border sticky top-0 hidden h-screen shrink-0 flex-col border-r transition-all duration-300 lg:flex ${
          isCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        {renderSidebarContent({
          isCollapsed,
          setIsCollapsed,
          links,
          basePath,
          portalLabel,
          portalColor,
          userName,
          userRole,
          userImage,
          userMenuItems,
          openGroups,
          toggleGroup,
          isActivePath,
          isGroupActive,
          setMobileOpen,
          hoveredItem,
          setHoveredItem,
          theme,
          setTheme,
          appVersion,
          onBack,
          backLabel,
          onOpenSearch: () => setSearchOpen(true),
        })}
      </aside>

      {/* Mobile Top Bar */}
      <MobileTopBar
        portalLabel={portalLabel}
        onOpenMenu={() => setMobileOpen(true)}
        onOpenSearch={() => setSearchOpen(true)}
      />

      {/* Mobile navigation uses a modal sheet for keyboard and focus management. */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className="bg-sidebar text-sidebar-foreground w-72 max-w-[90vw] gap-0 p-0 lg:hidden"
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            if (!searchOpen)
              document
                .querySelector<HTMLButtonElement>('[aria-label="Open navigation menu"]')
                ?.focus()
          }}
        >
          <SheetTitle className="sr-only">{portalLabel} navigation</SheetTitle>
          <SheetDescription className="sr-only">Browse pages in your portal.</SheetDescription>
          <div className="h-full overflow-y-auto">
            {renderSidebarContent({
              isCollapsed,
              setIsCollapsed,
              links,
              basePath,
              portalLabel,
              portalColor,
              userName,
              userRole,
              userImage,
              userMenuItems,
              openGroups,
              toggleGroup,
              isActivePath,
              isGroupActive,
              setMobileOpen,
              hoveredItem,
              setHoveredItem,
              theme,
              setTheme,
              forceFull: true,
              appVersion,
              onBack,
              backLabel,
              onOpenSearch: () => setSearchOpen(true),
            })}
          </div>
        </SheetContent>
      </Sheet>
      <PortalNavigationSearch
        links={links}
        basePath={basePath}
        open={searchOpen}
        onOpenChange={setSearchOpen}
      />
    </>
  )
}
