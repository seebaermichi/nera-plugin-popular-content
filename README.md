# @nera-static/plugin-popular-content

[![Test](https://github.com/seebaermichi/nera-plugin-popular-content/actions/workflows/test.yml/badge.svg)](https://github.com/seebaermichi/nera-plugin-popular-content/actions/workflows/test.yml)
[![npm version](https://img.shields.io/npm/v/@nera-static/plugin-popular-content)](https://www.npmjs.com/package/@nera-static/plugin-popular-content)

A plugin for the [Nera](https://github.com/seebaermichi/nera) static site generator that collects the pages you mark with a frontmatter key into ordered lists. It ships two Pug templates, a list of popular pages and a grid of teasers. Made for featured sections, homepage teasers and "most read" lists.

📖 **Documentation:** [nera.js.org](https://nera.js.org)

## ✨ Features

-   A list of pages per frontmatter key, such as `is_popular` or `is_home_teaser`
-   Each list ordered by the value the pages give that key, ascending or descending
-   Any number of lists from one config file
-   The lists in every template as `app.popularContent`
-   The same order on every machine: it depends neither on the time zone nor on the language of the machine that builds, nor on the order files are read from disk (as long as a key does not mix numbers and text)
-   Two ready-made Pug templates with BEM class names
-   A config entry or a date that cannot be read prints a warning; the build goes on
-   Static output, no script in the browser

## 🚀 Installation

```bash
nera add popular-content
```

`nera add` installs the package, copies `config/popular-content.yaml` into your site when it has none, and publishes the templates (see [Template Publishing](#️-template-publishing)). By hand:

```bash
npm install @nera-static/plugin-popular-content
npx nera-popular-content
```

Nera detects the plugin and applies it during `nera build`. Without a `config/popular-content.yaml` the plugin collects nothing: copy the file from [Configuration](#️-configuration) when you install by hand.

## 🧩 Usage

Mark pages in their frontmatter. The value orders the list:

```yaml
---
title: Amazing Article
description: This article is really amazing
is_popular: 3
is_home_teaser: 1
---
```

Include the published templates where the lists should appear:

```pug
include /vendor/plugin-popular-content/popular-content
include /vendor/plugin-popular-content/teaser
```

With the shipped config the first renders every page with an `is_popular`, the second every page with an `is_home_teaser`, each with the highest value first (see [Generated Output](#-generated-output)).

The path with a leading `/` works from every template (Nera v4.3.0 or later). A relative path is relative to the **including file**: from `theme/views/layouts/layout.pug` it is `include ../vendor/plugin-popular-content/popular-content`.

Or write the markup yourself from `app.popularContent`:

```pug
- var popular = (app.popularContent && app.popularContent.is_popular) || []

if popular.length
    ul
        each item in popular
            li
                a(href=item.href) #{ item.title }
```

`app.popularContent` is always there, `{}` when nothing is configured. A list exists only for a key that `config/popular-content.yaml` names, so guard the list as above instead of assuming it.

## ⚙️ Configuration

`config/popular-content.yaml` in your site. The file is optional; without it there are no lists.

| Key | Default | Meaning |
|---|---|---|
| `properties` | `[]` | The lists to build, one entry each. |
| `properties[].meta_property_name` | (required) | The frontmatter key that puts a page into the list and orders it there. Also the name of the list: `app.popularContent.<meta_property_name>`. |
| `properties[].order` | `asc` | `asc`: the lowest value first. `desc`: the highest value first. |

An entry without a `meta_property_name`, an entry that is no mapping and a name that is listed a second time are left out with a [warning](#️-warnings). An `order` that is neither `asc` nor `desc` (also `DESC`) warns and counts as `asc`; a key the plugin does not know warns and is ignored. The file is looked up in the config folder as Nera passes it to the plugin (`app.folders.config`), `config/` by default, and only there: when a build uses another config folder, a `popular-content.yaml` in `config/` is not read.

The file the package ships, and `nera add` copies:

```yaml
# Default configuration for @nera-static/plugin-popular-content.
#
# This file is documentation and a starting point. The plugin reads
# config/popular-content.yaml from YOUR project root, not from this package:
# copy this file there and edit it. Without the file the plugin collects
# nothing.

# One entry per list. `meta_property_name` is the frontmatter key that puts a
# page into the list and orders it there by its value; the list is
# app.popularContent.<meta_property_name>. `order` is asc (the default,
# lowest value first) or desc (highest value first).
properties:
    - meta_property_name: is_popular
      order: desc
    - meta_property_name: is_home_teaser
      order: desc
```

It names the two keys the shipped templates render. With another name, tell the template (see [Renamed keys](#renamed-keys)).

## Which pages are in a list

Every page whose frontmatter **sets the key** is in the list, whatever the value: `is_popular: false` and an empty `is_popular:` count too, and sort like `0`. To keep a page out, remove the key.

A page without a `layout` is listed as well, although Nera writes no file for it: its `content` is there for your own markup, but the shipped templates link to its `href`, which leads nowhere. Do not mark such pages for a list you render with the shipped templates.

A page that another plugin creates after this one ran (the tag pages of `@nera-static/plugin-tags`) is not seen. To include those, run this plugin last, in your site's `config/plugin-order.yaml`:

```yaml
plugin-order:
    - end:
          - plugin-popular-content
```

## Order of a list

1.  By the **value** of the key: lowest first with `order: asc`, highest first with `order: desc`.
2.  Pages with the same value: the **oldest first** (see [Dates](#dates)), in both directions. Pages without a date the plugin can read come after the dated ones.
3.  What is still equal is ordered by `href`, so by file name.

The order depends neither on the time zone nor on the language setting of the machine that builds. It is also the same for every order in which the files are read from disk, with one exception: a key that mixes numbers and text (see below).

The value is normally a number. Numbers and numeric text such as `'10'` compare as numbers, so `2` sorts before `10`; `true` counts as `1`, `false` and an empty value as `0`. When one of two values is no number (`is_popular: high`), the two compare as text, which sorts `10` before `2`. **Do not mix the two styles under one key.** Together they can contradict each other: `9` comes before `10` as numbers, but `10` before `1a` and `1a` before `9` as text. With such values there is no single order, and the list then depends on the order in which the files are read from disk, which can differ between machines. A key whose values are all numbers, or all text, does not have this problem.

Text values and the `href` compare character by character by their code: digits before capitals, capitals before lowercase letters, `-` before `_`, and letters such as `ü` after `z`. Lowercase letters, digits and hyphens sort as you expect.

## Dates

The date that orders pages with the same value is the first of these frontmatter keys that holds a date: `date`, `datePublished`, `published`. A page with none of them is ordered by `createdAt`, which Nera sets itself: from `createdAt` in the frontmatter, else from the time the file was created. That time is the same for every file in a fresh checkout, such as a CI build, so give pages a `date`, or distinct values, when their order matters.

Write a date as `2026-10-01`, or with a time as `2026-10-01 09:30` or `2026-10-01T09:30:00+02:00`. A time without an offset is read as UTC. Any other form (`1.10.2026`, `October 1, 2026`, `2026/10/01`), a number and a day that does not exist (`2026-02-30` in quotes) are no date: the page is ordered as one without a date, and the build prints a [warning](#️-warnings) when that date would have decided the order. The same goes for an offset without a colon (`+0200`, write `+02:00`), a lowercase `t` or `z`, and a year alone.

`published` is read as a date. If your site uses it as a flag (`published: true`), see [Warnings](#️-warnings).

## Renamed keys

The shipped templates render `is_popular` and `is_home_teaser`. For a list with another `meta_property_name`, set the key before the include:

```pug
- var popularContentKey = 'my_popular_name'
include /vendor/plugin-popular-content/popular-content

- var homeTeaserKey = 'my_teaser_name'
include /vendor/plugin-popular-content/teaser
```

`app.popularContentProperties` lists the configured names in the order of the config file.

## 🛠️ Template Publishing

```bash
npx nera-popular-content
```

copies two files:

```
theme/views/vendor/plugin-popular-content/
├── popular-content.pug
└── teaser.pug
```

The destination is **theme-aware**: with a `theme/` folder (what `nera new` scaffolds) it is under `theme/views/`, and on an older site without one it is the root `views/vendor/plugin-popular-content/`.

Publishing **skips** when `…/vendor/plugin-popular-content/` already exists, so your edits are never overwritten, and so **upgrading the plugin never updates your published templates**. The check is on the folder, not on each file: a template you deleted is not restored, and the command still exits 0. To pull in the current ones, discarding your changes to them:

```bash
npx nera-popular-content --force
```

## 🎨 Styling

The class names follow BEM:

```css
/* popular-content.pug */
.popular-content { }
.popular-content__title { }
.popular-content__list { }
.popular-content__item { }
.popular-content__link { }
.popular-content__description { }
.popular-content__date { }

/* teaser.pug */
.home-teasers { }
.home-teasers__title { }
.home-teasers__grid { }
.home-teasers__card { }
.home-teasers__header { }
.home-teasers__card-title { }
.home-teasers__content { }
.home-teasers__description { }
.home-teasers__footer { }
.home-teasers__link { }
```

These class names are a **public contract**. You style them from your own stylesheet, so renaming one is a breaking change and ships as a major version.

## 📊 Generated Output

The plugin adds two keys to `app`:

```js
app.popularContent = {
    is_popular: [
        {
            title: 'Amazing Article',
            description: 'This article is really amazing',
            href: '/blog/amazing-article.html',
            is_popular: 3,
            // …every other key of the page's meta, then:
            content: '<h1>Amazing Article</h1><p>…</p>',
        },
    ],
    is_home_teaser: [],
}
app.popularContentProperties = ['is_popular', 'is_home_teaser']
```

Every configured name has a list, empty when no page sets the key. Each entry is the page's `meta` with its rendered `content` added. Without a config both keys are there and empty: `{}` and `[]`.

`popular-content.pug` renders (line breaks added for reading):

```html
<section class="popular-content">
    <h2 class="popular-content__title">Popular Content</h2>
    <ul class="popular-content__list">
        <li class="popular-content__item">
            <a class="popular-content__link" href="/getting-started.html">Getting Started with Nera</a>
            <p class="popular-content__description">A gentle introduction.</p>
            <span class="popular-content__date">…</span>
        </li>
    </ul>
</section>
```

and `teaser.pug`:

```html
<section class="home-teasers">
    <h2 class="home-teasers__title">Featured Content</h2>
    <div class="home-teasers__grid">
        <article class="home-teasers__card">
            <header class="home-teasers__header">
                <h3 class="home-teasers__card-title">Why Static Sites</h3>
            </header>
            <div class="home-teasers__content">
                <p class="home-teasers__description">Speed, security, simplicity.</p>
            </div>
            <footer class="home-teasers__footer">
                <a class="home-teasers__link" href="/why-static.html">Read more</a>
            </footer>
        </article>
    </div>
</section>
```

The description appears only for a page that has one. The `popular-content__date` span holds the page's `createdAt`, which Nera gives every page: the text as written when the frontmatter quotes it, else the date in the format and time zone of the machine that builds. An empty list renders nothing at all, no `<section>`.

## ⚠️ Warnings

Each problem prints one line and the build goes on:

```text
⚠️ plugin-popular-content: config/popular-content.yaml: ignoring properties[0], expected a meta_property_name, the name of a frontmatter key
⚠️ plugin-popular-content: config/popular-content.yaml: ignoring properties[0], expected a mapping with meta_property_name
⚠️ plugin-popular-content: config/popular-content.yaml: ignoring properties[2], meta_property_name "is_popular" is already listed
⚠️ plugin-popular-content: config/popular-content.yaml: invalid properties[0].order "DESC", using "asc"
⚠️ plugin-popular-content: config/popular-content.yaml: invalid properties "is_popular", using []
⚠️ plugin-popular-content: config/popular-content.yaml: ignoring unknown key properties[0]."direction"
⚠️ plugin-popular-content: config/popular-content.yaml: expected a mapping at the top level, using defaults
⚠️ plugin-popular-content: /blog/post.html: ignoring date "1.10.2026", expected a date like 2026-10-01 or 2026-10-01T09:30:00Z
```

`properties[0]` is the first entry of the list, `properties[1]` the second. The last line names the page whose frontmatter holds the date. It appears once per page and build, and only when the plugin needs that page's date: when another page of the same list has the same value. The page is then ordered after the dated ones, unless another of its keys holds a date. A `createdAt` that is no date prints nothing; the page counts as one without a date.

**`published` as a flag.** The plugin reads `published` as a date, like the feed, sitemap and structured-data plugins. A page with `published: true` or `published: false` and neither a `date` nor a `datePublished` therefore warns, under the same condition as above:

```text
⚠️ plugin-popular-content: /blog/post.html: ignoring published true, expected a date like 2026-10-01 or 2026-10-01T09:30:00Z
```

The order is not affected: the page is ordered by `createdAt`. The plugin has no switch for this warning. It does not appear for a page with a `date`, when the pages of a list all have different values, or when the flag has another name, such as `draft`.

A `config/popular-content.yaml` that is no valid YAML stops the build with the parser's message.

## 🧩 Compatibility

-   **Nera**: v4.1.0 or later (the engine is `@nera-static/core` since 4.9; before that it was the cloned generator). The plugin uses nothing above the 4.x line. `config/plugin-order.yaml`, for [running the plugin last](#which-pages-are-in-a-list), is read from v4.2.0; the root-absolute `include /vendor/…` needs v4.3.0 or later; the `theme/` folder layout of the examples, what `nera new` scaffolds, needs v4.6.0 or later.
-   **Node.js**: 22.12.0 or later is what the package declares (`engines`) and is tested on, the same floor as `@nera-static/core` since 4.17.0. The code still runs on Node 20 (20.19 and 20.20 were run; the publish command needs 20.11 or later), so a site on an older core and Node 20 keeps building; `npm install` prints an `EBADENGINE` warning there. Node 20 is past its end of life and not tested any more, so do not count on it for later releases.
-   **`@nera-static/plugin-utils`**: `^1.10.0`, which brings the shared config reader, logger, dates and sort order.
-   **Plugin API**: `getAppData()` writes `app.popularContent` and `app.popularContentProperties`.

## 🧪 Development

```bash
npm install
npm test
npm run lint
```

`npm test` runs the suite once, `npm run test:watch` in watch mode. `npm run lint` runs [`nera-stan`](https://www.npmjs.com/package/@nera-static/stan), the Nera style check. The tests cover the config, the order of the lists for every order of the input and in several time zones, the dates, the hook, the templates (rendered with Pug), the publish command and a throwaway site built with the real `@nera-static/core` in a temp directory.

## 🤝 Contributing

See the [Nera contributing guide](https://github.com/seebaermichi/nera/blob/main/CONTRIBUTING.md) and the [style guide](https://nera.js.org/docs/style-guide/). For this repo: bump the version and update `CHANGELOG.md` in the same commit as the change, and treat the config keys, `app.popularContent`, `app.popularContentProperties`, the template markup and its BEM class names as public contract, so changing any of them is a major release. Releases publish from CI on a pushed `v*` tag.

## 📦 License

MIT, see [LICENSE](LICENSE).
