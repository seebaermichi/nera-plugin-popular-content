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
