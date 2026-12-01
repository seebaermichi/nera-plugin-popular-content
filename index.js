// @nera-static/plugin-popular-content — lists of the pages a frontmatter key
// marks, for popular lists, featured sections and teasers.
//
// `getAppData` reads config/popular-content.yaml from the site (the
// frontmatter keys to collect by, each with a direction) and writes
// `app.popularContent`, one ordered list of pages per key, and
// `app.popularContentProperties`, the keys. The two shipped templates render
// a list each. The hook is synchronous; the work lives in src/.
import { createLogger } from '@nera-static/plugin-utils/log'
import { loadConfig } from './src/config.js'
import { popularLists } from './src/popular.js'

const log = createLogger('plugin-popular-content')

/**
 * Adds `popularContent` and `popularContentProperties` to `app`, keeping
 * everything else of it. Both are always there: empty without a config.
 *
 * @param {{ app?: object, pagesData?: Array<{ content: string, meta: object }> }} [data]
 * @returns {object} the new `app`
 */
export function getAppData({ app = {}, pagesData = [] } = {}) {
    const config = loadConfig({ app, warn: log.warn })
    const pages = Array.isArray(pagesData) ? pagesData : []

    return { ...app, ...popularLists(pages, config, { warn: log.warn }) }
}
