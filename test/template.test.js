import { describe, expect, it } from 'vitest'
import { renderTemplate } from './helpers.js'

// The two shipped views, rendered from an `app.popularContent` as the hook
// writes it. Markup and class names are the public contract a site styles
// against, so every expectation is the whole string: these are the bytes
// 3.2.3 rendered.

const list = (items) => (
    '<section class="popular-content"><h2 class="popular-content__title">Popular Content</h2>' +
        `<ul class="popular-content__list">${items}</ul></section>`
)
const item = (inner) => `<li class="popular-content__item">${inner}</li>`

const grid = (cards) => (
    '<section class="home-teasers"><h2 class="home-teasers__title">Featured Content</h2>' +
        `<div class="home-teasers__grid">${cards}</div></section>`
)
const card = (title, description, href) => (
    '<article class="home-teasers__card">' +
        `<header class="home-teasers__header"><h3 class="home-teasers__card-title">${title}</h3></header>` +
        `<div class="home-teasers__content">${description}</div>` +
        `<footer class="home-teasers__footer"><a class="home-teasers__link" href="${href}">Read more</a></footer>` +
        '</article>'
)

const withLists = (popularContent) => ({ app: { popularContent } })

describe('popular-content.pug', () => {
    it('renders a titled list with a link per page, in the order given', () => {
        const locals = withLists({
            is_popular: [
                { title: 'A & <b>', href: '/a.html' },
                { title: 'B', href: '/b.html' },
            ],
        })

        expect(renderTemplate('popular-content', locals)).toBe(list(
            item('<a class="popular-content__link" href="/a.html">A &amp; &lt;b&gt;</a>') +
                item('<a class="popular-content__link" href="/b.html">B</a>'),
        ))
    })

    it('adds the description and the date of a page that has them', () => {
        const locals = withLists({
            is_popular: [{ title: 'A', href: '/a.html', description: 'About <a>', createdAt: '2024-01-01' }],
        })

        expect(renderTemplate('popular-content', locals)).toBe(list(item(
            '<a class="popular-content__link" href="/a.html">A</a>' +
                '<p class="popular-content__description">About &lt;a&gt;</p>' +
                '<span class="popular-content__date">2024-01-01</span>',
        )))
    })

    it('renders nothing for an empty or a missing list', () => {
        expect(renderTemplate('popular-content', withLists({ is_popular: [] }))).toBe('')
        expect(renderTemplate('popular-content', withLists({}))).toBe('')
        expect(renderTemplate('popular-content', withLists({ is_home_teaser: [{ title: 'T' }] }))).toBe('')
    })

    it('renders nothing rather than throwing without app.popularContent', () => {
        expect(renderTemplate('popular-content', { app: {} })).toBe('')
    })

    it('renders the list named by popularContentKey', () => {
        const locals = { ...withLists({ featured: [{ title: 'F', href: '/f.html' }] }), popularContentKey: 'featured' }

        expect(renderTemplate('popular-content', locals)).toBe(list(
            item('<a class="popular-content__link" href="/f.html">F</a>'),
        ))
    })
})

describe('teaser.pug', () => {
    it('renders a titled grid with a card per page, in the order given', () => {
        const locals = withLists({
            is_home_teaser: [
                { title: 'T & <b>', href: '/t.html', description: 'About <a>' },
                { title: 'U', href: '/u.html' },
            ],
        })

        expect(renderTemplate('teaser', locals)).toBe(grid(
            card('T &amp; &lt;b&gt;', '<p class="home-teasers__description">About &lt;a&gt;</p>', '/t.html') +
                card('U', '', '/u.html'),
        ))
    })

    it('renders nothing for an empty or a missing list', () => {
        expect(renderTemplate('teaser', withLists({ is_home_teaser: [] }))).toBe('')
        expect(renderTemplate('teaser', withLists({}))).toBe('')
        expect(renderTemplate('teaser', withLists({ is_popular: [{ title: 'A' }] }))).toBe('')
    })

    it('renders nothing rather than throwing without app.popularContent', () => {
        expect(renderTemplate('teaser', { app: {} })).toBe('')
    })

    it('renders the list named by homeTeaserKey', () => {
        const locals = { ...withLists({ featured: [{ title: 'F', href: '/f.html' }] }), homeTeaserKey: 'featured' }

        expect(renderTemplate('teaser', locals)).toBe(grid(card('F', '', '/f.html')))
    })
})
