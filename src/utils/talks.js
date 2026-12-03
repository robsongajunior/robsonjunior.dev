import { getCollection } from 'astro:content'
import { entryHref, entryLang } from '@utils/alternates.js'

export const talkStats = (talks, decks) => [
  { value: talks.stats.events, label: talks.stats.eventsLabel, wide: true },
  { value: decks, label: talks.stats.decks },
  { value: new Date().getFullYear() - 2014, label: talks.stats.years }
]

export const isExternal = (href) => /^https?:\/\//.test(href)

// Talks with an `event` in their frontmatter have their own page on the site
// and join the list after the curated items (all of them older).
export async function talkItems(lang, source) {
  const pages = (
    await getCollection('talks', (entry) => entryLang(entry) === lang && entry.data.event)
  )
    .sort((a, b) => b.data.date - a.data.date)
    .map((entry) => ({
      href: entryHref('talks', entry),
      meta: `${entry.data.date.getUTCFullYear()} · ${entry.data.event}`,
      title: entry.data.title,
      description: entry.data.summary ?? entry.data.meta_description
    }))
  return [...source.items, ...pages].map((talk) => ({ ...talk, cta: source.cta }))
}
