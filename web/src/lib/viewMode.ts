// Staff can look at the app the way an attendee sees it. The choice lives only in this browser tab,
// so closing the tab or signing out puts them back in the admin area.
const KEY = 'view-as-attendee'

export function isViewingAsAttendee(): boolean {
  try {
    return sessionStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export function setViewingAsAttendee(on: boolean) {
  try {
    if (on) sessionStorage.setItem(KEY, '1')
    else sessionStorage.removeItem(KEY)
  } catch {
    // storage blocked: the switch simply does not stick
  }
}
