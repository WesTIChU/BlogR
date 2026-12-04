import {
  OUTBOUND_CLICK_ENDPOINT,
  outboundTrackingPayload
  // @ts-ignore Shared JavaScript module has no declaration file.
} from '../../../shared/outbound-click.js'

const recentlyTracked = new Set()
const AUTOMATED_USER_AGENT =
  /(bot|crawler|spider|slurp|headless|preview|prefetch|validator|lighthouse|pagespeed|link[- ]?check)/i

const isTrackableActivation = (event: MouseEvent) =>
  event.isTrusted !== false &&
  !event.defaultPrevented &&
  !AUTOMATED_USER_AGENT.test(navigator.userAgent) &&
  !event.altKey &&
  (event.type === 'auxclick' ? event.button === 1 : event.button === 0)

const record = (url: string) => {
  if (recentlyTracked.has(url)) return
  recentlyTracked.add(url)
  window.setTimeout(() => recentlyTracked.delete(url), 1000)
  const body = outboundTrackingPayload(url)
  const blob = new Blob([body], { type: 'application/json' })
  if (navigator.sendBeacon?.(OUTBOUND_CLICK_ENDPOINT, blob)) return
  void fetch(OUTBOUND_CLICK_ENDPOINT, {
    method: 'POST',
    body,
    headers: { 'content-type': 'application/json' },
    keepalive: true,
    credentials: 'same-origin'
  }).catch(() => undefined)
}

export const installOutboundClickTracking = () => {
  if (typeof document === 'undefined') return () => undefined
  const handleActivation = (event: MouseEvent) => {
    if (!isTrackableActivation(event)) return
    const link = (event.target as Element | null)?.closest(
      'a[data-outbound-url]'
    )
    const url = link?.getAttribute('data-outbound-url')
    if (url) record(url)
  }
  document.addEventListener('click', handleActivation, true)
  document.addEventListener('auxclick', handleActivation, true)
  return () => {
    document.removeEventListener('click', handleActivation, true)
    document.removeEventListener('auxclick', handleActivation, true)
  }
}
