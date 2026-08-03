import type { CollectionSlug, Field, Tab } from 'payload'

export type RelatedJoinConfig = {
  label: string
  name: string
  collection: CollectionSlug | CollectionSlug[]
  on: string
  defaultColumns?: string[]
}

export type WithRelatedTabsArgs = {
  details: Field[]
  related?: RelatedJoinConfig[]
}

export const withRelatedTabs = ({
  details,
  related = [],
}: WithRelatedTabsArgs): Field[] => {
  const relatedTabs: Tab[] = related.map((join) => ({
    label: join.label,
    fields: [
      {
        name: join.name,
        type: 'join',
        collection: join.collection,
        on: join.on,
        admin: {
          allowCreate: true,
          ...(join.defaultColumns
            ? { defaultColumns: join.defaultColumns }
            : {}),
        },
      },
    ],
  }))

  return [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Details',
          fields: details,
        },
        ...relatedTabs,
      ],
    },
  ]
}
