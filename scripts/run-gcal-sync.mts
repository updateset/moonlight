import 'dotenv/config'

import config from '../src/payload.config.ts'
import { getPayload } from 'payload'
import { syncGoogleCalendar } from '../src/lib/google-calendar/syncCalendar.ts'

const payload = await getPayload({ config })
const id = process.argv[2] || 'd7a7e0aa-bcdc-4531-acda-c019be2447b3'

try {
  const result = await syncGoogleCalendar(payload, id)
  console.log('SYNC_OK', JSON.stringify(result))
  process.exit(0)
} catch (error) {
  console.error('SYNC_FAIL', error instanceof Error ? error.message : error)
  process.exit(1)
}
