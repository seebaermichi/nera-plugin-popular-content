// What the plugin writes to `app`: one list of pages per configured
// frontmatter key, each ordered by the value the pages give that key, then
// by date, then by href. With values that are all numbers (or numeric text)
// or all text, that order is a total one, so it never depends on the order
// core hands the pages over in, which is the file system's. With numbers and
// text mixed under one key it is not (see `compareValues`).
//
// Runs on Node 20 too: no API newer than that in here.
import { byDate, pageDate, toDate } from '@nera-static/plugin-utils/dates'
import { byHref, byString } from '@nera-static/plugin-utils/sort'
import { isPlainObject } from '@nera-static/plugin-utils/values'

/**
 * Compares two values of a frontmatter key, ascending. Numbers and whatever
 * `Number()` reads as one (`'10'`, `true` as 1, an empty value as 0) compare
 * as numbers, so 2 comes before 10. When one of the two is no number
 * (`high`), both compare as text, by character code: subtracting them would
 * be NaN, which leaves `Array.prototype.sort` without an order.
 *
 * Not transitive when the two kinds mix: `'9'` is before `'10'` (numbers),
 * `'10'` before `'1a'` and `'1a'` before `'9'` (text). Within one kind it is.
 *
 * @param {unknown} a
 * @param {unknown} b
 * @returns {number} negative, 0 or positive, for `Array.prototype.sort`
 */
export function compareValues(a, b) {
    const left = Number(a)
    const right = Number(b)

    if (Number.isNaN(left) || Number.isNaN(right)) return byString(String(a), String(b))
    return left === right ? 0 : left - right
}

/**
 * A reader for the date that orders pages with the same value: the page's
 * published date (`date`, `datePublished`, `published`; see `pageDate`),
 * else `createdAt`, which core fills from the frontmatter or from the
 * file's birth time. Read as UTC when it names no offset, so the order is
 * the same on every machine. A page's date is read once per build, so a
 * value `pageDate` cannot read warns once, however many lists the page is in.
 *
 * @param {{ warn?: (message: string) => void }} [options] where warnings go
 * @returns {(meta: object) => Date | null} `null` for a page without a usable date
 */
export function tieDates({ warn } = {}) {
    const dates = new Map()

    return (meta) => {
        if (!dates.has(meta)) dates.set(meta, pageDate(meta, 'published', { warn }) ?? toDate(meta.createdAt))
        return dates.get(meta)
    }
}

/**
 * The comparator for the pages of one list: by the value under `name`, in
 * the direction `order`; among equal values the older page first, pages
 * without a usable date last, whatever the direction; then by href. A
 * page's date is read only when it decides, so a date nothing is ordered
 * by never warns.
 *
 * @param {{ meta_property_name: string, order: 'asc' | 'desc' }} property one entry of the config
 * @param {(meta: object) => Date | null} dateOf see `tieDates`
 * @returns {(a: { meta: object }, b: { meta: object }) => number}
 */
export function byValue({ meta_property_name: name, order }, dateOf) {
    const direction = order === 'desc' ? -1 : 1
    const byTieDate = byDate((page) => dateOf(page.meta))

    return (a, b) => (
        direction * compareValues(a.meta[name], b.meta[name]) || byTieDate(a, b) || byHref(a, b)
    )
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
    const dateOf = tieDates({ warn })
    const lists = config.properties.map((property) => {
        const name = property.meta_property_name
        const pages = pagesData.filter((page) => hasKey(page, name)).sort(byValue(property, dateOf))

        return [name, pages.map(({ meta, content }) => ({ ...meta, content }))]
    })

    return {
        // `fromEntries` defines own keys, so a name such as `__proto__` is a list like any other.
        popularContent: Object.fromEntries(lists),
        popularContentProperties: lists.map(([name]) => name),
    }
}
