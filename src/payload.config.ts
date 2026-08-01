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
  plugins: [],
})
