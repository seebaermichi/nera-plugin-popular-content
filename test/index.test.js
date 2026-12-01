import { beforeEach, describe, expect, it } from 'vitest'
import { captureConsole, useSiteCwd } from '@nera-static/test-utils'
import * as plugin from '../index.js'
import { doc, renderTemplate, titles } from './helpers.js'

const SHIPPED = [
    'properties:',
    '    - meta_property_name: is_popular',
    '      order: desc',
    '    - meta_property_name: is_home_teaser',
    '      order: desc',
    '',
].join('\n')

const one = (name, order = 'desc') => `properties:\n    - meta_property_name: ${name}\n      order: ${order}\n`

/** The hook's result for a site whose config/popular-content.yaml is `yaml` (`null`: no such file). */
function build(yaml, pagesData = [], app = {}) {
    useSiteCwd(yaml === null ? {} : { 'config/popular-content.yaml': yaml })
    return plugin.getAppData({ app, pagesData })
}

let warnings

beforeEach(() => {
    warnings = captureConsole('warn')
})

describe('plugin hooks', () => {
    it('exports the hook and nothing else', () => {
        expect(Object.keys(plugin)).toEqual(['getAppData'])
    })

    it('exports a synchronous hook, as core expects', () => {
        expect(plugin.getAppData.constructor.name).toBe('Function')
    })

    it('returns empty lists when called without pages', () => {
        useSiteCwd({ 'config/popular-content.yaml': SHIPPED })
        const empty = { popularContent: { is_popular: [], is_home_teaser: [] }, popularContentProperties: ['is_popular', 'is_home_teaser'] }

        expect(plugin.getAppData()).toEqual(empty)
        expect(plugin.getAppData({})).toEqual(empty)
        expect(plugin.getAppData({ pagesData: null })).toEqual(empty)
        expect(plugin.getAppData({ pagesData: 'pages' })).toEqual(empty)
    })

    // The fleet's hook signature destructures its argument; core always
    // passes the object.
    it('throws a TypeError when called with null', () => {
        useSiteCwd()

        expect(() => plugin.getAppData(null)).toThrow(TypeError)
    })
})

describe('getAppData', () => {
    it('collects the pages of each configured key, the highest value first', () => {
        const pagesData = [
            doc('one', { is_popular: 3 }),
            doc('two', { is_popular: 1, is_home_teaser: 2 }),
            doc('three', { is_home_teaser: 5 }),
            doc('regular'),
        ]
        const app = build(SHIPPED, pagesData)

        expect(titles(app.popularContent.is_popular)).toEqual(['one', 'two'])
        expect(titles(app.popularContent.is_home_teaser)).toEqual(['three', 'two'])
        expect(app.popularContentProperties).toEqual(['is_popular', 'is_home_teaser'])
        expect(app.popularContent.is_popular[0]).toEqual({ ...pagesData[0].meta, content: '<h1>one</h1>' })
        expect(warnings()).toEqual([])
    })

    it('keeps everything else of app and does not change the app it was given', () => {
        const given = { siteTitle: 'My Site', lang: 'en', translations: { de: { a: 'b' } } }
        const before = structuredClone(given)
        const app = build(SHIPPED, [doc('a', { is_popular: 1 })], given)

        expect(app).toMatchObject(before)
        expect(titles(app.popularContent.is_popular)).toEqual(['a'])
        expect(given).toEqual(before)
    })

    it('returns the lists whatever app is', () => {
        for (const app of [null, undefined, {}]) {
            expect(titles(build(SHIPPED, [doc('a', { is_popular: 1 })], app).popularContent.is_popular)).toEqual(['a'])
        }
    })

    // Regression: the hook returned null here, core rejected that, and the
    // shipped templates died reading a key of the missing app.popularContent.
    it.each([
        ['is missing', null],
        ['is empty', ''],
        ['holds only comments', '# properties:\n'],
        ['lists no property', 'properties: []\n'],
    ])('returns a usable app with empty lists when the config %s', (label, yaml) => {
        const app = build(yaml, [doc('a', { is_popular: 1 })], { lang: 'en' })

        expect(app).toEqual({ lang: 'en', popularContent: {}, popularContentProperties: [] })
        expect(renderTemplate('popular-content', { app })).toBe('')
        expect(renderTemplate('teaser', { app })).toBe('')
        expect(warnings()).toEqual([])
    })

    it('collects under a renamed key, which the templates render once they are told', () => {
        const app = build(one('featured'), [doc('f', { featured: 1, is_popular: 1 })])

        expect(titles(app.popularContent.featured)).toEqual(['f'])
        expect(app.popularContent.is_popular).toBeUndefined()
        expect(app.popularContentProperties).toEqual(['featured'])
        expect(renderTemplate('popular-content', { app })).toBe('')
        expect(renderTemplate('popular-content', { app, popularContentKey: 'featured' })).toContain(
            '<a class="popular-content__link" href="/f.html">f</a>',
        )
        expect(renderTemplate('teaser', { app, homeTeaserKey: 'featured' })).toContain(
            '<a class="home-teasers__link" href="/f.html">Read more</a>',
        )
    })

    it('reads the config on every call, not once per process', () => {
        const pagesData = [doc('a', { rank: 1 }), doc('b', { rank: 2 })]

        expect(titles(build(one('rank', 'asc'), pagesData).popularContent.rank)).toEqual(['a', 'b'])
        expect(titles(build(one('rank', 'desc'), pagesData).popularContent.rank)).toEqual(['b', 'a'])
    })

    it('reads the file from app.folders.config', () => {
        useSiteCwd({
            'settings/popular-content.yaml': one('moved'),
            'config/popular-content.yaml': one('wrong'),
        })
        const app = plugin.getAppData({ app: { folders: { config: 'settings' } }, pagesData: [] })

        expect(app.popularContentProperties).toEqual(['moved'])
    })

    // 3.2.3 read config/ whatever the config folder was. A file left behind
    // there is not found, and a site without the file is no warning.
    it('does not read config/popular-content.yaml when app.folders.config names another folder', () => {
        useSiteCwd({ 'config/popular-content.yaml': one('rank') })
        const app = plugin.getAppData({ app: { folders: { config: 'settings' } }, pagesData: [] })

        expect(app.popularContentProperties).toEqual([])
        expect(warnings()).toEqual([])
    })

    it('warns through the plugin logger about the config and about a date it cannot read', () => {
        const pagesData = [doc('a', { rank: 1, date: '5.1.2024' }), doc('b', { rank: 1, date: '2024-01-01' })]
        const yaml = 'properties:\n    - order: desc\n    - meta_property_name: rank\n      order: down\n'

        expect(titles(build(yaml, pagesData).popularContent.rank)).toEqual(['b', 'a'])
        expect(warnings()).toEqual([
            '⚠️ plugin-popular-content: config/popular-content.yaml: ' +
                'ignoring properties[0], expected a meta_property_name, the name of a frontmatter key',
            '⚠️ plugin-popular-content: config/popular-content.yaml: invalid properties[1].order "down", using "asc"',
            '⚠️ plugin-popular-content: /a.html: ignoring date "5.1.2024", ' +
                'expected a date like 2026-10-01 or 2026-10-01T09:30:00Z',
        ])
    })

    it('warns once per build about a page, not once per list', () => {
        const pagesData = ['a', 'b', 'c'].map((title) => doc(title, { is_popular: 1, is_home_teaser: 1, date: 'soon' }))

        build(SHIPPED, pagesData)

        expect(warnings()).toHaveLength(pagesData.length)
    })

    // The chain a build runs: frontmatter → getAppData → templates.
    it('gives the templates what they render', () => {
        const app = build(SHIPPED, [
            doc('amazing', { title: 'Amazing Article', description: 'This is amazing', is_popular: 1 }),
            doc('another', { title: 'Another Article', description: 'Another read', is_popular: 2, is_home_teaser: 1 }),
        ])

        expect(renderTemplate('popular-content', { app })).toBe(
            '<section class="popular-content"><h2 class="popular-content__title">Popular Content</h2>' +
                '<ul class="popular-content__list">' +
                '<li class="popular-content__item"><a class="popular-content__link" href="/another.html">Another Article</a>' +
                '<p class="popular-content__description">Another read</p></li>' +
                '<li class="popular-content__item"><a class="popular-content__link" href="/amazing.html">Amazing Article</a>' +
                '<p class="popular-content__description">This is amazing</p></li>' +
                '</ul></section>',
        )
        expect(renderTemplate('teaser', { app })).toBe(
            '<section class="home-teasers"><h2 class="home-teasers__title">Featured Content</h2>' +
                '<div class="home-teasers__grid"><article class="home-teasers__card">' +
                '<header class="home-teasers__header"><h3 class="home-teasers__card-title">Another Article</h3></header>' +
                '<div class="home-teasers__content"><p class="home-teasers__description">Another read</p></div>' +
                '<footer class="home-teasers__footer"><a class="home-teasers__link" href="/another.html">Read more</a></footer>' +
                '</article></div></section>',
        )
    })
})
