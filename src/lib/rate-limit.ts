import { headers } from "next/headers"

interface RateLimitBucket {
  timestamps: number[]
}

const buckets = new Map<string, RateLimitBucket>()

setInterval(() => {
  const cutoff = Date.now() - 10 * 60 * 1000
  for (const [key, bucket] of buckets) {
    bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff)
    if (bucket.timestamps.length === 0) {
      buckets.delete(key)
    }
  }
}, 60_000).unref()

async function getClientKey(scope: string): Promise<string> {
  const headerList = await headers()
  const forwardedFor = headerList.get("x-forwarded-for")
  const ip = forwardedFor?.split(",")[0]?.trim() || "unknown"
  return `${scope}:${ip}`
}

export interface RateLimitResult {
  allowed: boolean
  retryAfterSeconds: number
}

export async function rateLimit(
  scope: string,
  limit: number,
  windowMs: number
): Promise<RateLimitResult> {
  const key = await getClientKey(scope)
  const now = Date.now()
  const cutoff = now - windowMs

  const bucket = buckets.get(key) ?? { timestamps: [] }
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff)

  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0]
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((oldest + windowMs - now) / 1000),
    }
  }

  bucket.timestamps.push(now)
  buckets.set(key, bucket)
  return { allowed: true, retryAfterSeconds: 0 }
}
