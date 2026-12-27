import { get, list, put } from '@vercel/blob'

type SlotChoice = {
  watchId: number
  kind: 'hour' | 'full'
  offsetMin: number
  durationMin: number
}

type Registration = {
  name: string
  slots: SlotChoice[]
  updatedAt: string
}

type ListedBlob = {
  pathname: string
  url: string
}

const GROUPS = new Set(['protocol', 'prayer'])
const ACCESS = process.env.BLOB_ACCESS === 'public' ? 'public' : 'private'

function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store',
    },
  })
}

function groupFrom(value: string | null): string | null {
  const group = (value ?? '').trim().toLowerCase()
  return GROUPS.has(group) ? group : null
}

function blobPath(group: string, name: string): string {
  return `registrations/${group}/${Buffer.from(name, 'utf8').toString('base64url')}.json`
}

async function readRegistration(blob: ListedBlob): Promise<Registration | null> {
  const candidates = [blob.url, blob.pathname]
  try {
    candidates.push(decodeURIComponent(blob.pathname))
  } catch {
    // Keep the original pathname if it is not encoded.
  }

  for (const candidate of candidates) {
    try {
      const result = await get(candidate, { access: ACCESS, useCache: false })
      if (!result || result.statusCode === 304 || !result.stream) continue
      const text = await new Response(result.stream).text()
      const parsed = JSON.parse(text) as Registration
      if (parsed?.name && Array.isArray(parsed.slots)) return parsed
    } catch {
      // Try the next locator. Encoded names can fail pathname reads.
    }
  }
  return null
}

async function listRegistrations(group: string): Promise<Registration[]> {
  const registrations: Registration[] = []
  let cursor: string | undefined
  do {
    const page = await list({ prefix: `registrations/${group}/`, cursor })
    for (const blob of page.blobs) {
      const registration = await readRegistration(blob)
      if (registration) registrations.push(registration)
    }
    cursor = page.hasMore ? page.cursor : undefined
  } while (cursor)
  return registrations.sort((a, b) => a.name.localeCompare(b.name))
}

export async function GET(request: Request): Promise<Response> {
  const group = groupFrom(new URL(request.url).searchParams.get('group'))
  if (!group) return json({ ok: false, message: 'Missing group' }, 400)
  try {
    return json({ ok: true, registrations: await listRegistrations(group) })
  } catch (error) {
    return json(
      { ok: false, message: error instanceof Error ? error.message : 'Could not load registrations' },
      500,
    )
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as {
      group?: string
      name?: string
      slots?: SlotChoice[]
      updatedAt?: string
    }
    const group = groupFrom(body.group ?? null)
    const name = (body.name ?? '').trim()
    if (!group || !name || !Array.isArray(body.slots)) {
      return json({ ok: false, message: 'Missing group, name, or slots' }, 400)
    }

    const registration: Registration = {
      name,
      slots: body.slots,
      updatedAt: body.updatedAt || new Date().toISOString(),
    }
    await put(blobPath(group, name), JSON.stringify(registration), {
      access: ACCESS,
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'application/json',
      cacheControlMaxAge: 60,
    })
    return json({ ok: true, registration, registrations: await listRegistrations(group) })
  } catch (error) {
    return json(
      { ok: false, message: error instanceof Error ? error.message : 'Could not save registration' },
      500,
    )
  }
}
