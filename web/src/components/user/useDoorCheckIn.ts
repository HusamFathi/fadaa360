import { useCallback, useState } from 'react'
import type { CheckInState } from '@/components/user/CheckInResult'
import { doorCheckIn } from '@/lib/doorCheckIn'
import { getPosition } from '@/lib/geo'

// Reads where the phone is, then asks the server whether the signed-in person may enter.
// Used by the scan dialog and by the link page.
export function useDoorCheckIn() {
  const [state, setState] = useState<CheckInState | null>(null)

  const run = useCallback(async (spaceId: string, code: string) => {
    setState({ status: 'checking', step: 'location' })
    const position = await getPosition()
    setState({ status: 'checking', step: 'server' })
    const res = await doorCheckIn(spaceId, code, position)
    if (res.data) {
      setState({ status: 'answer', answer: res.data })
    } else {
      // A bad request or an unknown session means the link itself is wrong; anything else is the connection
      setState({ status: res.error === 'bad_request' || res.error === 'not_found' ? 'invalid' : 'error' })
    }
  }, [])

  const reset = useCallback(() => setState(null), [])
  return { state, run, reset, setState }
}
