import { afterEach, describe, expect, it, vi } from 'vitest'
import { byValue, compareValues, popularLists, tieDates } from '../src/popular.js'
import { doc, permutations, titles } from './helpers.js'

const DATE_HINT = 'expected a date like 2026-10-01 or 2026-10-01T09:30:00Z'

const property = (name, order = 'asc') => ({ meta_property_name: name, order })

/** The lists for `pagesData` with one config entry per `[name, order]`, plus the warnings. */
function lists(pagesData, ...properties) {
    const warnings = []
    const config = { properties: properties.map(([name, order]) => property(name, order)) }
    return { ...popularLists(pagesData, config, { warn: (message) => warnings.push(message) }), warnings }
}

/** The titles of the one list `rank`, ordered `order`. */
const ranked = (pagesData, order = 'asc') => titles(lists(pagesData, ['rank', order]).popularContent.rank)

/** Every distinct order of titles the list takes over all orders of the input. */
const orders = (pagesData, order = 'asc') => (
    [...new Set(permutations(pagesData).map((input) => ranked(input, order).join(' ')))]
)

afterEach(() => {
    vi.unstubAllEnvs()
})

describe('compareValues', () => {
    it('compares numbers and numeric text as numbers', () => {
        expect(compareValues(2, 10)).toBeLessThan(0)
        expect(compareValues('10', '2')).toBeGreaterThan(0)
        expect(compareValues('10', 10)).toBe(0)
        expect(compareValues(1.5, 1)).toBeGreaterThan(0)
    })

    it('reads true as 1 and false or an empty value as 0, as Number() does', () => {
        expect(compareValues(true, 1)).toBe(0)
        expect(compareValues(false, 0)).toBe(0)
        expect(compareValues(null, 0)).toBe(0)
        expect(compareValues('', 0)).toBe(0)
        expect(compareValues(true, false)).toBeGreaterThan(0)
    })

    it('compares as text, by character code, when one of the two is no number', () => {
        expect(compareValues('high', 'low')).toBeLessThan(0)
        expect(compareValues('10', 'a')).toBeLessThan(0)
        expect(compareValues('Zed', 'alpha')).toBeLessThan(0)
        expect(compareValues('zebra', 'ärger')).toBeLessThan(0)
        expect(compareValues('a-b', 'a_b')).toBeLessThan(0)
        expect(compareValues('same', 'same')).toBe(0)
    })

    // Pinned, not wanted: numbers and text under one key have no single order.
    it('is not transitive when numbers and text mix', () => {
        expect(compareValues('9', '10')).toBeLessThan(0)
        expect(compareValues('10', '1a')).toBeLessThan(0)
        expect(compareValues('1a', '9')).toBeLessThan(0)
    })
})

describe('popularLists', () => {
    it('collects the pages that set the key, as their meta plus content', () => {
        const pagesData = [doc('a', { rank: 1, description: 'About a' }), doc('b'), doc('c', { rank: 2 })]
        const { popularContent, popularContentProperties, warnings } = lists(pagesData, ['rank'])

        expect(popularContentProperties).toEqual(['rank'])
        expect(popularContent).toEqual({
            rank: [
                { ...pagesData[0].meta, content: '<h1>a</h1>' },
                { ...pagesData[2].meta, content: '<h1>c</h1>' },
            ],
        })
        expect(warnings).toEqual([])
    })

    it('gives every configured name a list, in the config order, empty when no page sets the key', () => {
        const { popularContent, popularContentProperties } = lists([doc('a', { second: 1 })], ['first'], ['second'])

        expect(popularContentProperties).toEqual(['first', 'second'])
        expect(Object.keys(popularContent)).toEqual(['first', 'second'])
        expect(popularContent.first).toEqual([])
        expect(titles(popularContent.second)).toEqual(['a'])
    })

    it('gives an empty mapping and no names without config entries', () => {
        expect(lists([doc('a', { rank: 1 })])).toMatchObject({ popularContent: {}, popularContentProperties: [] })
        expect(lists([], ['rank'])).toMatchObject({ popularContent: { rank: [] }, popularContentProperties: ['rank'] })
    })

    it('puts a page into every list whose key it sets', () => {
        const pagesData = [doc('a', { first: 1, second: 2 }), doc('b', { second: 1 })]
        const { popularContent } = lists(pagesData, ['first'], ['second'])

        expect(titles(popularContent.first)).toEqual(['a'])
        expect(titles(popularContent.second)).toEqual(['b', 'a'])
        expect(popularContent.first[0]).not.toBe(popularContent.second[1])
    })

    it('orders ascending or descending by the value', () => {
        const pagesData = [doc('a', { rank: 1 }), doc('b', { rank: 3 }), doc('c', { rank: 2 })]

        expect(ranked(pagesData, 'asc')).toEqual(['a', 'c', 'b'])
        expect(ranked(pagesData, 'desc')).toEqual(['b', 'c', 'a'])
    })

    it('orders numeric text as numbers', () => {
        const pagesData = [doc('a', { rank: '10' }), doc('b', { rank: '9' }), doc('c', { rank: 100 })]

        expect(ranked(pagesData)).toEqual(['b', 'a', 'c'])
    })

    // A key that is set counts, whatever its value: only a page without the
    // key is left out.
    it('lists a page whose key is false or empty too', () => {
        const pagesData = [doc('a', { rank: 2 }), doc('b', { rank: false }), doc('c', { rank: null }), doc('d', { rank: true })]

        expect(ranked(pagesData, 'desc')).toEqual(['a', 'd', 'b', 'c'])
    })

    it('lists a page without a layout too', () => {
        expect(ranked([doc('a', { rank: 1, layout: undefined }), doc('b', { rank: 2 })])).toEqual(['a', 'b'])
    })

    it('leaves out a page object without a meta instead of throwing', () => {
        expect(ranked([{ content: 'x' }, null, { meta: null }, doc('a', { rank: 1 })])).toEqual(['a'])
    })

    it('does not take what every object inherits for a key of the page', () => {
        const { popularContent } = lists([doc('a'), doc('b', { constructor: 1 })], ['constructor'], ['toString'])

        expect(titles(popularContent.constructor)).toEqual(['b'])
        expect(popularContent.toString).toEqual([])
    })

    it('takes __proto__ as a name like any other', () => {
        const pagesData = [{ content: '', meta: JSON.parse('{ "title": "a", "href": "/a.html", "__proto__": 1 }') }]
        const { popularContent, popularContentProperties } = lists(pagesData, ['__proto__'])

        expect(popularContentProperties).toEqual(['__proto__'])
        expect(Object.keys(popularContent)).toEqual(['__proto__'])
        expect(Object.getPrototypeOf(popularContent)).toBe(Object.prototype)
        expect(titles(Object.entries(popularContent)[0][1])).toEqual(['a'])
    })

    it('does not change the pages it was given', () => {
        const pagesData = [doc('b', { rank: 2, tags: ['x'] }), doc('a', { rank: 1 })]
        const before = structuredClone(pagesData)

        lists(pagesData, ['rank', 'desc'])

        expect(pagesData).toEqual(before)
    })
})

describe('the order of a list', () => {
    // Regression: the comparator was `valueA - valueB`, NaN for text, which
    // leaves the sort without an order.
    it('is the same for every order of the input when the values are text', () => {
        const pagesData = [doc('a', { rank: 'high' }), doc('b', { rank: 'low' }), doc('c', { rank: 'medium' }), doc('d', { rank: 'urgent' })]

        expect(orders(pagesData, 'desc')).toEqual(['d c b a'])
        expect(orders(pagesData, 'asc')).toEqual(['a b c d'])
    })

    it('compares text by character code, not by the rules of a language', () => {
        const pagesData = [doc('a', { rank: 'alpha' }), doc('b', { rank: 'Zed' }), doc('c', { rank: 'ärger' }), doc('d', { rank: 'zebra' })]

        expect(orders(pagesData)).toEqual(['b a d c'])
    })

    it('puts the older of two pages with the same value first, in both directions', () => {
        const pagesData = [
            doc('newer', { rank: 1, createdAt: new Date('2024-01-01') }),
            doc('older', { rank: 1, createdAt: new Date('2020-01-01') }),
            doc('top', { rank: 2, createdAt: new Date('2022-01-01') }),
        ]

        expect(orders(pagesData, 'asc')).toEqual(['older newer top'])
        expect(orders(pagesData, 'desc')).toEqual(['top older newer'])
    })

    it('takes date, datePublished or published before createdAt', () => {
        const pagesData = [
            doc('a', { rank: 1, date: '2024-03-01', createdAt: '2020-01-01' }),
            doc('b', { rank: 1, datePublished: '2024-02-01', createdAt: '2020-01-02' }),
            doc('c', { rank: 1, published: '2024-01-01', createdAt: '2020-01-03' }),
            doc('d', { rank: 1, createdAt: '2024-01-15' }),
        ]

        expect(orders(pagesData)).toEqual(['c d b a'])
    })

    it('reads a time without an offset as UTC, whatever the time zone of the machine', () => {
        const pagesData = [
            doc('late', { rank: 1, date: '2024-01-02T03:00:00Z' }),
            doc('early', { rank: 1, date: '2024-01-01 23:30' }),
        ]

        for (const zone of ['UTC', 'America/Los_Angeles', 'Asia/Tokyo']) {
            vi.stubEnv('TZ', zone)
            expect(orders(pagesData)).toEqual(['early late'])
        }
    })

    it('puts a page without a readable date after the dated ones and warns about it once', () => {
        const pagesData = [
            doc('odd', { rank: 1, date: '5.1.2024' }),
            doc('b', { rank: 1, date: '2024-03-01' }),
            doc('a', { rank: 1, date: '2024-01-01' }),
        ]
        const { popularContent, warnings } = lists(pagesData, ['rank', 'desc'])

        expect(titles(popularContent.rank)).toEqual(['a', 'b', 'odd'])
        expect(warnings).toEqual([`/odd.html: ignoring date "5.1.2024", ${DATE_HINT}`])
    })

    it('falls back to createdAt when the published date cannot be read', () => {
        const pagesData = [
            doc('odd', { rank: 1, date: 'October 1, 2023', createdAt: '2023-10-01' }),
            doc('a', { rank: 1, date: '2024-01-01' }),
        ]
        const { popularContent, warnings } = lists(pagesData, ['rank'])

        expect(titles(popularContent.rank)).toEqual(['odd', 'a'])
        expect(warnings).toEqual([`/odd.html: ignoring date "October 1, 2023", ${DATE_HINT}`])
    })

    it('puts a page whose createdAt is no date last, silently', () => {
        const pagesData = [
            doc('odd', { rank: 1, createdAt: 'soon' }),
            doc('none', { rank: 1, createdAt: null }),
            doc('number', { rank: 1, createdAt: 1704067200000 }),
            doc('a', { rank: 1, createdAt: '2024-01-01' }),
        ]
        const { popularContent, warnings } = lists(pagesData, ['rank'])

        expect(titles(popularContent.rank)).toEqual(['a', 'none', 'number', 'odd'])
        expect(warnings).toEqual([])
    })

    it('does not read a date that decides nothing', () => {
        const pagesData = [doc('a', { rank: 1, date: 'soon' }), doc('b', { rank: 2, date: 'later' }), doc('c', { date: 'never' })]

        expect(lists(pagesData, ['rank']).warnings).toEqual([])
    })

    it('warns once about a page that is in several lists', () => {
        const pagesData = [doc('a', { first: 1, second: 1, date: 'soon' }), doc('b', { first: 1, second: 1, date: '2024-01-01' })]

        expect(lists(pagesData, ['first'], ['second']).warnings).toEqual([`/a.html: ignoring date "soon", ${DATE_HINT}`])
    })

    it('warns about a boolean published and orders the page by createdAt', () => {
        const pagesData = [
            doc('flagged', { rank: 1, published: true, createdAt: '2024-01-01' }),
            doc('dated', { rank: 1, published: false, date: '2024-02-01' }),
        ]
        const { popularContent, warnings } = lists(pagesData, ['rank'])

        expect(titles(popularContent.rank)).toEqual(['flagged', 'dated'])
        expect(warnings).toEqual([`/flagged.html: ignoring published true, ${DATE_HINT}`])
    })

    it('orders pages that tie on value and date by href, for every order of the input', () => {
        const pagesData = [
            doc('b', { rank: 1, date: '2024-01-01' }),
            doc('a', { rank: 1, date: '2024-01-01' }),
            doc('Z', { rank: 1, date: '2024-01-01' }),
            doc('d', { rank: 1 }),
            doc('c', { rank: 1 }),
        ]

        expect(orders(pagesData, 'asc')).toEqual(['Z a b c d'])
        expect(orders(pagesData, 'desc')).toEqual(['Z a b c d'])
    })

    // Pinned for the CHANGELOG of 3.3.0: `-`, `.` and the space sort before
    // `/`, so a page stands before the pages of the folder with its name or
    // the start of its name. Core reads the folder first, the order 3.2.3 kept.
    it('puts a page before the pages of the folder that has its name or starts it', () => {
        const tied = { rank: 1, date: '2024-01-01' }
        const pagesData = [
            doc('blog/post', tied),
            doc('blog-archive', tied),
            doc('blog old', tied),
            doc('blog_old', tied),
            doc('blogs', tied),
            doc('docs/intro', tied),
            doc('docs', tied),
        ]
        const expected = ['blog old', 'blog-archive', 'blog/post', 'blog_old', 'blogs', 'docs', 'docs/intro']

        expect(ranked(pagesData, 'asc')).toEqual(expected)
        expect(ranked(pagesData, 'desc')).toEqual(expected)
        expect(ranked(pagesData.toReversed())).toEqual(expected)
    })

    // Pinned, not wanted: see compareValues. Such a list depends on the order
    // the pages arrive in.
    it('depends on the order of the input when numbers and text mix under one key', () => {
        const pagesData = [doc('a', { rank: '10' }), doc('b', { rank: '9' }), doc('c', { rank: '1a' })]

        expect(orders(pagesData).length).toBeGreaterThan(1)
    })
})

describe('byValue', () => {
    it('reads the dates through the reader it is given', () => {
        const read = []
        const dateOf = (meta) => {
            read.push(meta.title)
            return null
        }
        const [a, b, c] = [doc('a', { rank: 1 }), doc('b', { rank: 1 }), doc('c', { rank: 2 })]
        const compare = byValue(property('rank', 'desc'), dateOf)

        expect(compare(a, c)).toBeGreaterThan(0)
        expect(read).toEqual([])
        expect(compare(a, b)).toBeLessThan(0)
        expect(read).toEqual(['a', 'b'])
    })
})

describe('tieDates', () => {
    it('reads each page once', () => {
        const warn = vi.fn()
        const dateOf = tieDates({ warn })
        const meta = { href: '/a.html', date: 'soon', createdAt: '2024-01-01' }

        expect(dateOf(meta)).toEqual(new Date('2024-01-01T00:00:00Z'))
        expect(dateOf(meta)).toEqual(new Date('2024-01-01T00:00:00Z'))
        expect(warn).toHaveBeenCalledTimes(1)
    })

    it('gives null for a page without a usable date', () => {
        expect(tieDates()({ href: '/a.html' })).toBeNull()
    })
})
