import type { Config, Plugin } from 'payload'

import { IoJobs } from '../../collections/IoJobs'

export const skylightIoPlugin =
  (): Plugin =>
  (config: Config): Config => {
    const collections = config.collections || []
    const alreadyRegistered = collections.some((c) => c.slug === 'io-jobs')

    return {
      ...config,
      collections: alreadyRegistered ? collections : [...collections, IoJobs],
    }
  }
