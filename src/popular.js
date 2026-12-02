// What the plugin writes to `app`: one list of pages per configured
// frontmatter key, each ordered by the value the pages give that key, then
// by date, then by href: the shared page order of plugin-utils (`byValue`,
// `byOrderDate`). It is a total order, so it never depends on the order core
// hands the pages over in, which is the file system's.
//
// Runs on Node 20 too: no API newer than that in here.
import { byOrderDate } from '@nera-static/plugin-utils/dates'
import { byValue } from '@nera-static/plugin-utils/sort'
import { isPlainObject } from '@nera-static/plugin-utils/values'

/**
 * The comparator for the pages of one list: by the value under `name`, in
 * the direction `order` (numbers first, then text, a page with an empty
 * value last in both directions); among equal values `byPageOrder` decides.
 *
 * @param {{ meta_property_name: string, order: 'asc' | 'desc' }} property one entry of the config
 * @param {(a: { meta: object }, b: { meta: object }) => number} byPageOrder the tie-break, one `byOrderDate` per build
 * @returns {(a: { meta: object }, b: { meta: object }) => number}
 */
export function byProperty({ meta_property_name: name, order }, byPageOrder) {
    const byKey = byValue((page) => page.meta[name], { descending: order === 'desc' })

    return (a, b) => byKey(a, b) || byPageOrder(a, b)
}

// A page is in the list of every key its frontmatter sets, whatever the
// value: `false` and an empty key count too.
const hasKey = (page, name) => (
    isPlainObject(page?.meta) && Object.hasOwn(page.meta, name) && page.meta[name] !== undefined
)

/**
 * The two keys the plugin adds to `app`: `popularContent`, a mapping of
 * each configured name to its pages (`{ ...meta, content }`, ordered), and
 * `popularContentProperties`, the names in the config's order.
 *
 * @param {Array<{ content?: string, meta: object }>} pagesData every page of the build
 * @param {{ properties: Array<{ meta_property_name: string, order: 'asc' | 'desc' }> }} config the normalized config
 * @param {{ warn?: (message: string) => void }} [options] where warnings go
 * @returns {{ popularContent: Record<string, object[]>, popularContentProperties: string[] }}
 */
export function popularLists(pagesData, config, { warn } = {}) {
    // One comparator per build: it reads each page's date once, so a page
    // warns once, however many lists it is in. The date stays oldest first
    // in both directions.
    const byPageOrder = byOrderDate({ warn })
    const lists = config.properties.map((property) => {
        const name = property.meta_property_name
        const pages = pagesData.filter((page) => hasKey(page, name)).sort(byProperty(property, byPageOrder))

        return [name, pages.map(({ meta, content }) => ({ ...meta, content }))]
    })

    return {
        // `fromEntries` defines own keys, so a name such as `__proto__` is a list like any other.
        popularContent: Object.fromEntries(lists),
        popularContentProperties: lists.map(([name]) => name),
    }
}
