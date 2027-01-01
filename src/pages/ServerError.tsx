import { Link } from 'react-router'
import { Button } from '@/components/ds'
import { SystemMessage } from '@/components/system/SystemMessage'

export default function ServerError() {
  return (
    <SystemMessage title="Something went wrong" actions={<>
      <Button onClick={() => window.location.reload()}>Try again</Button>
      <Button variant="secondary" asChild><Link to="/">Go home</Link></Button>
    </>}>
      Our servers had a problem. Try again, or contact support if it keeps happening.
    </SystemMessage>
  )
}
