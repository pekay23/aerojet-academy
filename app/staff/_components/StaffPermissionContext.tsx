'use client'

import { createContext, useContext, type ReactNode } from 'react'

const StaffPermissions = createContext<{ unrestricted: boolean; permissions: string[] }>({
  unrestricted: false,
  permissions: [],
})

export function StaffPermissionProvider({
  children,
  unrestricted,
  permissions,
}: {
  children: ReactNode
  unrestricted: boolean
  permissions: string[]
}) {
  return (
    <StaffPermissions.Provider value={{ unrestricted, permissions }}>
      {children}
    </StaffPermissions.Provider>
  )
}

export function useStaffPermission(permission: string) {
  const { unrestricted, permissions } = useContext(StaffPermissions)
  return unrestricted || permissions.includes(permission)
}
