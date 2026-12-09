import { AdminPageShell } from '@/components/admin/AdminPageShell'
import { MentorAppPageShell } from '@/components/mentor/MentorAppPageShell'
import { RedeemCodesPanel } from '@/components/admin/redeem/RedeemCodesPanel'

export default function MentorRedeemCodesPage() {
  return (
    <MentorAppPageShell layout="content">
      <AdminPageShell>
        <RedeemCodesPanel />
      </AdminPageShell>
    </MentorAppPageShell>
  )
}
