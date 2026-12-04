import { canonicalBlogUrl } from '../../shared/blog-duplicate.js'
import { blogs } from '../../shared/blogr-function-data.js'
import { communities, websites } from '../../shared/cloudflare-function-data.js'

/* global Response */

const RATE_WINDOW_MS = 60_000
const RATE_LIMIT = 30
const rateBuckets = new Map()
const listedUrls = new Map(
  [...blogs, ...websites, ...communities].map((entry) => [
    canonicalBlogUrl(entry.url),
    entry.url
  ])
)

const error = (message, status) =>
  new Response(message, {
    status,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'no-store'
    }
  })

const allowRequest = (env, key) => {
  if (env.OUTBOUND_RATE_LIMIT)
    return env.OUTBOUND_RATE_LIMIT.limit({ key: `outbound-clicks:${key}` })
  const now = Date.now()
  const bucket = rateBuckets.get(key)
  if (!bucket || bucket.expires <= now) {
    rateBuckets.set(key, { count: 1, expires: now + RATE_WINDOW_MS })
    return { success: true }
  }
  bucket.count += 1
  return { success: bucket.count <= RATE_LIMIT }
}

const isAutomatedUserAgent = (value) =>
  /(bot|crawler|spider|slurp|headless|preview|prefetch|validator|lighthouse|pagespeed|link[- ]?check)/i.test(
    value ?? ''
  )

const parsePayload = async (request) => {
  try {
    const body = await request.json()
    return body && typeof body.url === 'string' ? body.url : null
  } catch {
    return null
  }
}

export async function onRequestPost({ request, env }) {
  if (isAutomatedUserAgent(request.headers.get('user-agent')))
    return error('Automated outbound requests are not counted', 403)

  const rawUrl = await parsePayload(request)
  let destination
  try {
    destination = canonicalBlogUrl(rawUrl)
  } catch {
    return error('Invalid outbound URL', 400)
  }

  if (!listedUrls.has(destination))
    return error('Outbound URL is not listed', 404)

  try {
    const key = `${request.headers.get('CF-Connecting-IP') ?? 'unknown'}:${destination}`
    const allowed = await allowRequest(env, key)
    if (!allowed.success)
      return error('Outbound tracking is temporarily rate limited', 429)
  } catch {
    return new Response(null, {
      status: 204,
      headers: { 'cache-control': 'no-store' }
    })
  }

  if (env.OUTBOUND_CLICKS) {
    try {
      await env.OUTBOUND_CLICKS.prepare(
        `INSERT INTO outbound_clicks
          (site_key, total_clicks, reliable_clicks, updated_at)
         VALUES (?, 0, 1, ?)
         ON CONFLICT(site_key) DO UPDATE SET
            reliable_clicks = outbound_clicks.reliable_clicks + 1,
           updated_at = excluded.updated_at`
      )
        .bind(destination, new Date().toISOString())
        .run()
    } catch {
      // Tracking must never prevent a visitor reaching a listed website.
    }
  }

  return new Response(null, {
    status: 204,
    headers: { 'cache-control': 'no-store' }
  })
}

export function onRequestGet() {
  return error('Outbound tracking requires POST', 405)
}
