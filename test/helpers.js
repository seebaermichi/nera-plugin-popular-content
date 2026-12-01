import path from 'node:path'
import pug from 'pug'

export const ROOT = path.resolve(import.meta.dirname, '..')
export const VIEWS = path.join(ROOT, 'views')

/** Every file the plugin ships under views/, relative to it. */
export const TEMPLATES = ['popular-content.pug', 'teaser.pug']

/**
 * A shipped template, rendered as it stands in the package.
 *
 * @param {'popular-content' | 'teaser'} name the template, without `.pug`
 * @param {object} [locals] `app` and whatever else a layout passes on
 * @returns {string}
 */
export function renderTemplate(name, locals = {}) {
    return pug.renderFile(path.join(VIEWS, `${name}.pug`), locals)
}

/**
 * One entry of `pagesData` as core hands it to the hook: a rendered page
 * `/<title>.html`, its title as its name.
 *
 * @param {string} title
 * @param {object} [meta] more frontmatter, such as `is_popular` or `date`; a key set to `undefined` is left out
 * @returns {{ content: string, meta: object }}
 */
export function doc(title, meta = {}) {
    const entry = {
        content: `<h1>${title}</h1>`,
        meta: { title, href: `/${title}.html`, dirname: '/', layout: 'layouts/default.pug', ...meta },
    }
    for (const [key, value] of Object.entries(entry.meta)) {
        if (value === undefined) delete entry.meta[key]
    }
    return entry
}

/**
 * The titles of a list, in its order.
 *
 * @param {Array<{ title: string }>} items one list of `app.popularContent`
 * @returns {string[]}
 */
export const titles = (items) => items.map((item) => item.title)

/**
 * Every order of `items`.
 *
 * @template T
 * @param {T[]} items
 * @returns {T[][]}
 */
export function permutations(items) {
    if (items.length <= 1) return [items]
    return items.flatMap((item, index) => (
        permutations([...items.slice(0, index), ...items.slice(index + 1)]).map((rest) => [item, ...rest])
    ))
}
