import { Link } from 'react-router'
import { Button } from '@/components/ds'
import { SystemMessage } from '@/components/system/SystemMessage'
import { useApp } from '@/context/AppContext'
import { ROLE_ROUTE } from '@/data/constants'

export default function Forbidden() {
  const { role, viewingAs } = useApp()
  return (
    <SystemMessage title="You can’t open this page" actions={<Button asChild><Link to={ROLE_ROUTE[role === 'admin' ? viewingAs : role]}>Go to dashboard</Link></Button>}>
      Your account doesn’t have permission to view it. If you think this is a mistake, contact your administrator.
    </SystemMessage>
  )
}
