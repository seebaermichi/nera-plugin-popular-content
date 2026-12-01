import { beforeEach, describe, expect, it } from 'vitest'
import { createLogger } from '@nera-static/plugin-utils/log'
import { captureConsole, tempDir, writeFiles } from '@nera-static/test-utils'
import { defaults, loadConfig, normalizeConfig } from '../src/config.js'

// The plugin's own logger, so the warnings read exactly as a build prints them.
const { warn } = createLogger('plugin-popular-content')
const normalize = (raw) => normalizeConfig(raw, { warn })

const PREFIX = '⚠️ plugin-popular-content: config/popular-content.yaml: '

const property = (name, order = 'asc') => ({ meta_property_name: name, order })

let warnings

beforeEach(() => {
    warnings = captureConsole('warn')
})

describe('normalizeConfig', () => {
    it('returns the defaults for an empty or missing config', () => {
        expect(normalize({})).toEqual(defaults())
        expect(normalize(null)).toEqual(defaults())
        expect(normalize(undefined)).toEqual(defaults())
        expect(warnings()).toEqual([])
    })

    it('defaults to no list at all', () => {
        expect(defaults()).toEqual({ properties: [] })
    })

    it('takes the entries in the order of the file, each with its direction', () => {
        const raw = {
            properties: [
                { meta_property_name: 'is_popular', order: 'desc' },
                { meta_property_name: 'rank', order: 'asc' },
            ],
        }

        expect(normalize(raw)).toEqual({ properties: [property('is_popular', 'desc'), property('rank')] })
        expect(warnings()).toEqual([])
    })

    it('orders ascending when an entry names no order', () => {
        const raw = { properties: [{ meta_property_name: 'a' }, { meta_property_name: 'b', order: null }] }

        expect(normalize(raw)).toEqual({ properties: [property('a'), property('b')] })
        expect(warnings()).toEqual([])
    })

    it('trims the name', () => {
        expect(normalize({ properties: [{ meta_property_name: ' rank ' }] })).toEqual({ properties: [property('rank')] })
        expect(warnings()).toEqual([])
    })

    it('treats a properties key that is present but empty like an absent one', () => {
        expect(normalize({ properties: null })).toEqual(defaults())
        expect(normalize({ properties: [] })).toEqual(defaults())
        expect(warnings()).toEqual([])
    })

    it('warns about properties that are no list and collects nothing', () => {
        for (const value of ['is_popular', 5, true, { meta_property_name: 'is_popular' }]) {
            expect(normalize({ properties: value })).toEqual(defaults())
        }
        expect(warnings()).toEqual(
            ['"is_popular"', '5', 'true', '{"meta_property_name":"is_popular"}'].map(
                (shown) => `${PREFIX}invalid properties ${shown}, using []`,
            ),
        )
    })

    it('warns about an entry that is no mapping and leaves it out', () => {
        const raw = { properties: ['is_popular', null, 5, ['a'], { meta_property_name: 'rank' }] }

        expect(normalize(raw)).toEqual({ properties: [property('rank')] })
        expect(warnings()).toEqual([0, 1, 2, 3].map(
            (index) => `${PREFIX}ignoring properties[${index}], expected a mapping with meta_property_name`,
        ))
    })

    it('warns about an entry without a usable meta_property_name and leaves it out', () => {
        const raw = {
            properties: [
                { order: 'desc' },
                { meta_property_name: null },
                { meta_property_name: '' },
                { meta_property_name: '  ' },
                { meta_property_name: 5 },
                { meta_property_name: ['rank'] },
                { meta_property_name: 'rank' },
            ],
        }

        expect(normalize(raw)).toEqual({ properties: [property('rank')] })
        expect(warnings()).toEqual([0, 1, 2, 3, 4, 5].map(
            (index) => (
                `${PREFIX}ignoring properties[${index}], expected a meta_property_name, the name of a frontmatter key`
            ),
        ))
    })

    it('warns about an order that is neither asc nor desc and orders ascending', () => {
        const raw = {
            properties: ['DESC', 'descending', '', true, 1].map((order, index) => ({ meta_property_name: `p${index}`, order })),
        }

        expect(normalize(raw).properties.map((entry) => entry.order)).toEqual(['asc', 'asc', 'asc', 'asc', 'asc'])
        expect(warnings()).toEqual(
            ['"DESC"', '"descending"', '""', 'true', '1'].map(
                (shown, index) => `${PREFIX}invalid properties[${index}].order ${shown}, using "asc"`,
            ),
        )
    })

    it('warns about a name that is listed twice and keeps the first entry', () => {
        const raw = {
            properties: [
                { meta_property_name: 'rank', order: 'desc' },
                { meta_property_name: 'other' },
                { meta_property_name: ' rank ', order: 'asc' },
            ],
        }

        expect(normalize(raw)).toEqual({ properties: [property('rank', 'desc'), property('other')] })
        expect(warnings()).toEqual([`${PREFIX}ignoring properties[2], meta_property_name "rank" is already listed`])
    })

    it('warns about an unknown key and ignores it', () => {
        const raw = {
            property: [],
            constructor: 'y',
            properties: [{ meta_property_name: 'rank', direction: 'desc', toString: 1 }],
        }

        expect(normalize(raw)).toEqual({ properties: [property('rank')] })
        expect(warnings()).toEqual([
            `${PREFIX}ignoring unknown key "property"`,
            `${PREFIX}ignoring unknown key "constructor"`,
            `${PREFIX}ignoring unknown key properties[0]."direction"`,
            `${PREFIX}ignoring unknown key properties[0]."toString"`,
        ])
    })

    it('takes a name every object inherits as a name like any other', () => {
        const raw = { properties: [{ meta_property_name: 'constructor' }, { meta_property_name: '__proto__' }] }

        expect(normalize(raw).properties.map((entry) => entry.meta_property_name)).toEqual(['constructor', '__proto__'])
        expect(warnings()).toEqual([])
    })

    it('warns about a file whose top level is no mapping and uses the defaults', () => {
        expect(normalize(['a'])).toEqual(defaults())
        expect(normalize('abc')).toEqual(defaults())
        expect(warnings()).toEqual([
            `${PREFIX}expected a mapping at the top level, using defaults`,
            `${PREFIX}expected a mapping at the top level, using defaults`,
        ])
    })

    it('hands out a fresh copy of the defaults every time', () => {
        const first = defaults()
        first.properties.push(property('changed'))

        expect(defaults().properties).toEqual([])
        expect(normalize({}).properties).toEqual([])
    })
})

describe('loadConfig', () => {
    const site = (files) => writeFiles(tempDir('popular-content-config-'), files)
    const yaml = (name) => `properties:\n    - meta_property_name: ${name}\n      order: desc\n`

    it('reads config/popular-content.yaml below cwd', () => {
        const cwd = site({ 'config/popular-content.yaml': yaml('rank') })

        expect(loadConfig({ cwd, warn })).toEqual({ properties: [property('rank', 'desc')] })
        expect(warnings()).toEqual([])
    })

    it.each([
        ['is missing', {}],
        ['is empty', { 'config/popular-content.yaml': '' }],
        ['holds only comments', { 'config/popular-content.yaml': '# properties:\n#     - meta_property_name: rank\n' }],
    ])('returns the defaults, silently, when the file %s', (label, files) => {
        expect(loadConfig({ cwd: site(files), warn })).toEqual(defaults())
        expect(warnings()).toEqual([])
    })

    it('reads the file from app.folders.config, and only from there', () => {
        const cwd = site({
            'settings/popular-content.yaml': yaml('moved'),
            'config/popular-content.yaml': yaml('left_behind'),
        })

        expect(loadConfig({ cwd, app: { folders: { config: 'settings' } }, warn })).toEqual({
            properties: [property('moved', 'desc')],
        })
        expect(loadConfig({ cwd, app: { folders: { config: 'other' } }, warn })).toEqual(defaults())
        expect(warnings()).toEqual([])
    })

    it('throws on YAML that does not parse, so the build stops', () => {
        const cwd = site({ 'config/popular-content.yaml': 'properties: [unclosed\n' })

        expect(() => loadConfig({ cwd, warn })).toThrow()
    })
})
