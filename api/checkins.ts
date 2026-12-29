import { handleCheckIn, listCheckIns, type CheckInBody } from './_checkin.js'
import { json } from './_sheets.js'

export function GET(request: Request): Promise<Response> {
  return listCheckIns(request)
}

export async function POST(request: Request): Promise<Response> {
  try {
    return await handleCheckIn((await request.json()) as CheckInBody)
  } catch (error) {
    return json(
      { ok: false, message: error instanceof Error ? error.message : 'Could not save check-in' },
      500,
    )
  }
}
