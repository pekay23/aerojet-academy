'use client'

import { Calendar, ClipboardCheck, FileCheck, LayoutDashboard, Mail, Bell } from 'lucide-react'
import DashboardSidebar, { type SidebarLink } from '@/components/layouts/DashboardSidebar'

const links: SidebarLink[] = [
  { href: '/examiner', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/examiner/schedule', label: 'Schedule', icon: Calendar },
  { href: '/examiner/results', label: 'Results Entry', icon: ClipboardCheck },
  { href: '/examiner/results/history', label: 'Results History', icon: FileCheck },
  { href: '/examiner/availability', label: 'Availability', icon: Calendar },
  { href: '/examiner/compliance', label: 'Compliance', icon: FileCheck },
  { href: '/examiner/notifications', label: 'Notifications', icon: Bell },
  { href: '/examiner/messages', label: 'Messages', icon: Mail },
]

export default function ExaminerSidebar() {
  return (
    <DashboardSidebar links={links} portalLabel="Examiner Portal" portalColor="text-blue-400" />
  )
}
