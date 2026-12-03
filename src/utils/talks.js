import { getCollection } from 'astro:content'
import { entryHref, entryLang } from '@utils/alternates.js'

export const talkStats = (talks, decks) => [
  { value: talks.stats.events, label: talks.stats.eventsLabel, wide: true },
  { value: decks, label: talks.stats.decks },
  { value: new Date().getFullYear() - 2014, label: talks.stats.years }
]

export const isExternal = (href) => /^https?:\/\//.test(href)

const yearOf = (talk) => talk.year ?? (parseInt(talk.meta, 10) || 0)

// Talks with an `event` in their frontmatter have their own page on the site
// and join the curated items. An empty `event` lists the talk with only its
// year. The list is ordered by year, newest first, keeping the curated order
// inside a year.
export async function talkItems(lang, source) {
  const pages = (
    await getCollection(
      'talks',
      (entry) => entryLang(entry) === lang && entry.data.event !== undefined
    )
  )
    .sort((a, b) => b.data.date - a.data.date)
    .map((entry) => {
      const year = entry.data.date.getUTCFullYear()
      return {
        href: entryHref('talks', entry),
        year,
        meta: entry.data.event ? `${year} · ${entry.data.event}` : `${year}`,
        title: entry.data.title,
        description: entry.data.summary ?? entry.data.meta_description
      }
    })
  return [...source.items, ...pages]
    .sort((a, b) => yearOf(b) - yearOf(a))
    .map(({ year, ...talk }) => ({ ...talk, cta: source.cta }))
}
