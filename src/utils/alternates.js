import { getCollection } from 'astro:content'
import i18nConfig from '@i18n/config'
import { pages } from './pages.js'

export { pageOgImage } from './pages.js'

export const hreflangCode = { 'pt-br': 'pt-BR', en: 'en' }
export const defaultLang = 'pt-br'

export const pageAlternates = (key) => pages[key]

export const pageLangs = (key) => i18nConfig.langs.filter((lang) => pages[key][lang])

export const langOrder = (langs) => i18nConfig.langs.filter((lang) => langs.includes(lang))

const sections = {
  blog: { 'pt-br': 'blog', en: 'blog' },
  deliveries: { 'pt-br': 'entregas', en: 'deliveries' },
  talks: { 'pt-br': 'palestras', en: 'talks' }
}

export const sectionOf = (collection, lang) => sections[collection][lang]

const splitId = (entry) => {
  const [lang, ...rest] = entry.id.split('/')
  return { lang, path: rest.join('/') }
}

export const entryLang = (entry) => splitId(entry).lang

export const entryPath = (entry) => splitId(entry).path

export const entryHref = (collection, entry) => {
  const { lang, path } = splitId(entry)
  return `/${lang}/${sectionOf(collection, lang)}/${path}/`
}

const entryKey = (entry) => entry.data.translationKey ?? splitId(entry).path

export async function entryAlternates(collection, entry) {
  const key = entryKey(entry)
  const matches = (await getCollection(collection)).filter((other) => entryKey(other) === key)
  return Object.fromEntries(
    langOrder(matches.map(entryLang)).map((lang) => {
      const other = matches.find((entry) => entryLang(entry) === lang)
      return [lang, entryHref(collection, other)]
    })
  )
}
