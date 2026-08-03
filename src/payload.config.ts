import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Households } from './collections/Households'
import { Memberships } from './collections/Memberships'
import { Profiles } from './collections/Profiles'
import { Devices } from './collections/Devices'
import { SyncedCalendars } from './collections/SyncedCalendars'
import { Events } from './collections/Events'
import { Tasks } from './collections/Tasks'
import { TaskCompletions } from './collections/TaskCompletions'
import { StarLedger } from './collections/StarLedger'
import { Lists } from './collections/Lists'
import { ListItems } from './collections/ListItems'
import { Recipes } from './collections/Recipes'
import { MealPlans } from './collections/MealPlans'
import { MealSlots } from './collections/MealSlots'
import { PlannedMeals } from './collections/PlannedMeals'
import { Rewards } from './collections/Rewards'
import { Albums } from './collections/Albums'
import { onboardEndpoint } from './endpoints/onboard'
import { sendDueNotificationsTask } from './jobs/sendDueNotifications'
import { syncGoogleCalendarTask } from './jobs/syncGoogleCalendar'
import { skylightIoPlugin } from './plugins/skylight-io'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  collections: [
    Users,
    Media,
    Households,
    Memberships,
    Profiles,
    Devices,
    SyncedCalendars,
    Events,
    Tasks,
    TaskCompletions,
    StarLedger,
    Lists,
    ListItems,
    Recipes,
    MealPlans,
    MealSlots,
    PlannedMeals,
    Rewards,
    Albums,
  ],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: sqliteAdapter({
    client: {
      url: process.env.DATABASE_URL || '',
    },
    blocksAsJSON: true,
    idType: 'uuid',
    push: true,
  }),
  sharp,
  endpoints: [onboardEndpoint],
  plugins: [skylightIoPlugin()],
  jobs: {
    // Required for autoRun cron initialization (see getPayload({ cron: true })).
    access: {
      run: () => true,
    },
    tasks: [syncGoogleCalendarTask, sendDueNotificationsTask],
    autoRun: [
      {
        cron: '* * * * *',
        queue: 'default',
        limit: 50,
      },
    ],
  },
})
