let cachedToken: { token: string; expiresAt: number } | null = null
let inFlightToken: Promise<string> | null = null

const IGDB_FETCH_TIMEOUT_MS = 8000

export async function getIGDBToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.token
  }

  if (inFlightToken) {
    return inFlightToken
  }

  const clientId = process.env.IGDB_CLIENT_ID
  const clientSecret = process.env.IGDB_CLIENT_SECRET

  if (!clientId || !clientSecret) {
    throw new Error("IGDB credentials not configured")
  }

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "client_credentials",
  })

  inFlightToken = (async () => {
    const response = await fetch("https://id.twitch.tv/oauth2/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
      signal: AbortSignal.timeout(IGDB_FETCH_TIMEOUT_MS),
    })

    if (!response.ok) {
      throw new Error(`Failed to fetch IGDB token: ${response.statusText}`)
    }

    const data = await response.json()
    if (typeof data?.access_token !== "string" || !data.access_token) {
      throw new Error("Invalid IGDB token response")
    }
    cachedToken = {
      token: data.access_token,
      expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
    }

    return data.access_token as string
  })().finally(() => {
    inFlightToken = null
  })

  return inFlightToken
}

export async function queryIGDB<T>(
  endpoint: string,
  token: string,
  body: string
): Promise<{ ok: true; data: T[] } | { ok: false; status: number }> {
  try {
    const res = await fetch(`https://api.igdb.com/v4/${endpoint}`, {
      method: "POST",
      headers: {
        "Client-ID": process.env.IGDB_CLIENT_ID as string,
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      body,
      signal: AbortSignal.timeout(IGDB_FETCH_TIMEOUT_MS),
    })
    if (res.status === 401) {
      cachedToken = null
      return { ok: false, status: 401 }
    }
    if (!res.ok) {
      return { ok: false, status: res.status }
    }
    return { ok: true, data: (await res.json()) as T[] }
  } catch {
    return { ok: false, status: 0 }
  }
}
