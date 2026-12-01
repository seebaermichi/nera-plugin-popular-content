import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { $, buildSite, makeSite, readPublic } from '@nera-static/test-utils'
import { ROOT, TEMPLATES, VIEWS } from './helpers.js'

// End to end through core's real pipeline: a throwaway site loads this
// repo's index.js as a local plugin, carries the shipped views under
// views/vendor/plugin-popular-content/ as `npx nera-popular-content` puts
// them there, includes them in its layout, and `run()` builds it.

const ENTRY = path.join(ROOT, 'index.js')

const VENDOR = Object.fromEntries(TEMPLATES.map((file) => (
    [`views/vendor/plugin-popular-content/${file}`, fs.readFileSync(path.join(VIEWS, file), 'utf-8')]
)))

const SHIPPED_CONFIG = fs.readFileSync(path.join(ROOT, 'config/popular-content.yaml'), 'utf-8')

const markdown = (frontmatter) => ['---', 'layout: layout.pug', ...frontmatter, '---', 'Text', ''].join('\n')

const layout = (...before) => [
    'doctype html',
    'html',
    '    body',
    '        main!= content',
    '        aside',
    ...before.map((line) => `            ${line}`),
    '            include /vendor/plugin-popular-content/popular-content',
    '            include /vendor/plugin-popular-content/teaser',
].join('\n')

const PAGES = {
    'pages/index.md': markdown(['title: Home']),
    'pages/blog/first.md': markdown(['title: First', 'description: The first post', 'is_popular: 1', 'date: 2024-01-01']),
    'pages/blog/second.md': markdown(['title: Second', 'is_popular: 3', 'is_home_teaser: 1', 'date: 2024-01-02']),
    // The same value as first.md: the older page comes first.
    'pages/blog/third.md': markdown(['title: Third', 'is_popular: 1', 'date: "2023-12-31 23:30"']),
    'pages/blog/fourth.md': markdown(['title: Fourth', 'is_home_teaser: 2', 'featured: 1', 'date: 5.1.2024']),
}

/** The links of one block of the page at `rel`, as `[href, text]`. */
function links(root, rel, selector) {
    const page = $(readPublic(root, rel))
    return page(selector).map((_, el) => [[page(el).attr('href'), page(el).text()]]).get()
}

describe('a site with the shipped config/popular-content.yaml', () => {
    let root
    let warnings

    beforeAll(async () => {
        root = makeSite({
            plugins: { 'popular-content': ENTRY },
            files: { ...VENDOR, ...PAGES, 'config/popular-content.yaml': SHIPPED_CONFIG, 'views/layout.pug': layout() },
        })
        warnings = (await buildSite(root)).warnings
    }, 60_000)

    it('builds without warnings', () => {
        expect(warnings).toEqual([])
    })

    it('renders the popular list on every page, the highest value first, the older page first among equals', () => {
        const expected = [
            ['/blog/second.html', 'Second'],
            ['/blog/third.html', 'Third'],
            ['/blog/first.html', 'First'],
        ]

        expect(links(root, 'index.html', '.popular-content__link')).toEqual(expected)
        expect(links(root, 'blog/first.html', '.popular-content__link')).toEqual(expected)
    })

    it('renders the teasers', () => {
        const page = $(readPublic(root, 'index.html'))

        expect(page('.home-teasers__card-title').map((_, el) => page(el).text()).get()).toEqual(['Fourth', 'Second'])
        expect(links(root, 'index.html', '.home-teasers__link')).toEqual([
            ['/blog/fourth.html', 'Read more'],
            ['/blog/second.html', 'Read more'],
        ])
    })

    it('renders the markup the README documents', () => {
        const item = $(readPublic(root, 'index.html')).html('.popular-content__item:last-child')

        expect(item.replace(/\s*\n\s*/g, '').replace(/<span class="popular-content__date">[^<]*<\/span>/, '')).toBe(
            '<li class="popular-content__item">' +
                '<a class="popular-content__link" href="/blog/first.html">First</a>' +
                '<p class="popular-content__description">The first post</p>' +
                '</li>',
        )
    })
})

describe('a site with its own key and no config for the shipped ones', () => {
    let root
    let warnings

    beforeAll(async () => {
        root = makeSite({
            plugins: { 'popular-content': ENTRY },
            files: {
                ...VENDOR,
                ...PAGES,
                'config/popular-content.yaml': 'properties:\n    - meta_property_name: featured\n    - meta_property_name: is_home_teaser\n',
                'views/layout.pug': layout('- var popularContentKey = \'featured\''),
            },
        })
        warnings = (await buildSite(root)).warnings
    }, 60_000)

    it('builds without warnings: the date it cannot read decides nothing', () => {
        expect(warnings).toEqual([])
    })

    it('renders the renamed list through popularContentKey', () => {
        expect(links(root, 'index.html', '.popular-content__link')).toEqual([['/blog/fourth.html', 'Fourth']])
    })

    it('orders ascending without an order', () => {
        expect(links(root, 'index.html', '.home-teasers__link').map(([href]) => href)).toEqual([
            '/blog/second.html',
            '/blog/fourth.html',
        ])
    })
})

describe('a site without config/popular-content.yaml', () => {
    let root
    let warnings

    beforeAll(async () => {
        root = makeSite({
            plugins: { 'popular-content': ENTRY },
            files: { ...VENDOR, ...PAGES, 'views/layout.pug': layout() },
        })
        warnings = (await buildSite(root)).warnings
    }, 60_000)

    it('builds without warnings and renders neither block', () => {
        const page = $(readPublic(root, 'index.html'))

        expect(warnings).toEqual([])
        expect(page('.popular-content')).toHaveLength(0)
        expect(page('.home-teasers')).toHaveLength(0)
        expect(page('main').text()).toContain('Text')
    })
})
