import { AppSidebarProvider } from '@/components/shared/Sidebar'
import { AdminPageShell } from '@/components/admin/AdminPageShell'
import { RedeemCodesPanel } from '@/components/admin/redeem/RedeemCodesPanel'
import { useAdminAppSidebar } from '@/hooks/use-sidebar-user'

export default function AdminRedeemCodesPage() {
  const { role: shellRole, user: sidebarUser } = useAdminAppSidebar()

  return (
    <AppSidebarProvider role={shellRole} user={sidebarUser}>
      <AdminPageShell>
        <RedeemCodesPanel />
      </AdminPageShell>
    </AppSidebarProvider>
  )
}
