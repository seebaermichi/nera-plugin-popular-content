// The plugin's config: config/popular-content.yaml in the site, a list of
// the frontmatter keys to collect pages by. The readers of
// @nera-static/plugin-utils/config merge the file over defaults() and warn
// about an unknown key or a bad value rather than failing the build: a bad
// entry of the list is left out, a bad `order` keeps its default.
import { createConfigReader, loadPluginConfig } from '@nera-static/plugin-utils/config'
import { isPlainObject, isText } from '@nera-static/plugin-utils/values'

/** The config file's name in the site's config folder, without `.yaml`. */
export const CONFIG_NAME = 'popular-content'

/** The config file as the site owner knows it, the prefix of every config warning. */
export const CONFIG_FILE = `config/${CONFIG_NAME}.yaml`

/** The directions a list can be ordered in, the default first. */
export const ORDERS = Object.freeze(['asc', 'desc'])

// No list at all: a site without the file gets an empty `app.popularContent`.
const DEFAULTS = Object.freeze({
    properties: [],
})

const ENTRY_KEYS = ['meta_property_name', 'order']

// One entry of `properties` as `{ meta_property_name, order }`, or `null`
// for an entry that cannot be used. `names` holds the names taken so far.
function readProperty(entry, where, names, reader) {
    if (!isPlainObject(entry)) {
        reader.ignore(where, 'a mapping with meta_property_name')
        return null
    }
    for (const key of Object.keys(entry)) {
        if (!ENTRY_KEYS.includes(key)) reader.unknown(`${where}.`, key)
    }
    if (!isText(entry.meta_property_name)) {
        reader.ignore(where, 'a meta_property_name, the name of a frontmatter key')
        return null
    }

    const name = entry.meta_property_name.trim()
    if (names.has(name)) {
        reader.warn(`ignoring ${where}, meta_property_name ${reader.show(name)} is already listed`)
        return null
    }

    const given = entry.order ?? ORDERS[0]
    const order = ORDERS.includes(given) ? given : reader.bad(`${where}.order`, given, ORDERS[0])
    return { meta_property_name: name, order }
}

const READERS = {
    properties(value, current, reader) {
        if (!Array.isArray(value)) return reader.bad('properties', value, current)

        const names = new Set()
        return value.flatMap((entry, index) => {
            const property = readProperty(entry, `properties[${index}]`, names, reader)
            if (!property) return []
            names.add(property.meta_property_name)
            return [property]
        })
    },
}

/** The full default config, a fresh copy on every call. */
export function defaults() {
    return structuredClone(DEFAULTS)
}

/**
 * The config from a parsed config/popular-content.yaml: defaults() with
 * every valid key of `raw` over it. Pure apart from warnings;
 * `normalizeConfig({})` is the full default config.
 *
 * @param {unknown} raw the parsed file (`{}` when it is missing)
 * @param {{ warn?: (message: string) => void }} [options] where warnings go
 * @returns {{ properties: Array<{ meta_property_name: string, order: 'asc' | 'desc' }> }}
 *   every usable entry, each name once, in the file's order
 */
export function normalizeConfig(raw, { warn } = {}) {
    return createConfigReader({ file: CONFIG_FILE, defaults: DEFAULTS, readers: READERS, warn }).normalize(raw)
}

/**
 * The site's config: config/popular-content.yaml below `cwd`, in
 * `app.folders.config` when the build uses another config folder. Called
 * inside the hook, not at module scope, so each build (and each test) sees
 * the current file.
 *
 * @param {{ cwd?: string, app?: object, warn?: (message: string) => void }} [options]
 * @returns {ReturnType<typeof normalizeConfig>}
 */
export function loadConfig({ cwd = process.cwd(), app, warn } = {}) {
    return normalizeConfig(loadPluginConfig(CONFIG_NAME, { cwd, app }), { warn })
}
