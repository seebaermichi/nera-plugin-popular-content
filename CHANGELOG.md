# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [3.3.0] - 2026-12-02

For a site whose `config/popular-content.yaml` names its keys as text with `order: asc`, `order: desc` or no order, and whose pages give those keys numbers (not an empty value), no action is needed on upgrade when the pages of a list all have different values: the lists are the same as in 3.2.3. The same holds when pages share a value and their dates differ and are written as `2026-10-01` or as a full timestamp with `Z` or an offset. On every site `app.popularContent` and `app.popularContentProperties` keep their shape, the markup the templates render is the same, and templates published before keep working unchanged. The plugin still runs on Node.js 20 (see Changed). These cases need a look, each described below:

-   pages of one list with the same value and a date in another form (`1.10.2026`, `October 1, 2026`, `2026/10/01`, a number), or a time without an offset on a build machine that does not run in UTC (under Changed),
-   pages of one list with the same value that carry `createdAt` next to `date`, or a `datePublished` or `published` (under Changed),
-   pages of one list with the same value and the same date, such as undated pages in a CI build (under Changed),
-   text as the value of a key, with capitals, underscores or non-ASCII letters, or built on a machine set to a language with alphabet rules of its own, such as Danish (under Changed),
-   pages with a `published` that is neither a date nor `true` / `false`, and pages with a `createdAt` or `date: true` that is no date (under Added and Changed),
-   a key that mixes numbers and text, or that a page leaves empty (`is_popular:`) (under Changed and Fixed),
-   a build whose config folder is not `config/` (under Added),
-   a `meta_property_name` that is no text, has spaces around it or is listed twice, and an `order` in another spelling than `asc` and `desc` (under Added and Changed).

### Added

-   `config/popular-content.yaml` is read from the config folder as Nera passes it to the plugin (`app.folders.config`), `config/` by default. The plugin used to read `config/` only. In a build whose config folder is another one, a `popular-content.yaml` left in `config/` is no longer found: there are no lists, without a warning, as for a site that has no such file. Move the file into the config folder the build uses.
-   Config checks, each with a warning that names `config/popular-content.yaml` and the entry (`properties[0]` is the first): an unknown key at the top level or in an entry (`direction:`, also a name every JavaScript object inherits such as `constructor:`), an `order` that is neither `asc` nor `desc`, a name that is listed a second time, `properties` that is no list, and a file whose top level is no mapping. An `order` such as `DESC` or `descending` was read as ascending without a word and still is, now with the warning: write `desc`.
-   Pages with the same value are ordered by `date`, `datePublished` or `published` from the frontmatter, the first of them that holds a date, before `createdAt`. These are the keys the feed, sitemap and structured-data plugins read. See Changed for what that moves.
-   A `date`, `datePublished` or `published` the plugin cannot read prints a warning that names the page, the key and the value, once per page and build, and only when the date is needed to order that page. So does a `createdAt` it cannot read when no other key of the page holds a date (3.2.3 skipped it silently); a `createdAt: null` and the copy Nera makes of an unreadable `date` do not warn again:

    ```text
    ⚠️ plugin-popular-content: /blog/post.html: ignoring date "1.10.2026", expected a date like 2026-10-01 or 2026-10-01T09:30:00Z
    ⚠️ plugin-popular-content: /blog/post.html: ignoring createdAt "soon", expected a date like 2026-10-01 or 2026-10-01T09:30:00Z
    ```

### Changed

All of the following concerns only the order **among pages of one list that have the same value**, unless it says otherwise. The order by value itself is the one of 3.2.3, except for text values, keys that mix numbers and text, and empty values.

-   **Dates are read the same way on every machine.** A date is `YYYY-MM-DD`, optionally with a time (`2026-10-01 09:30`, `2026-10-01T09:30:00+02:00`), or a date Nera has already parsed from unquoted YAML. A time without an offset is UTC; it used to be the local time of the build machine, so two machines could order the same pages differently. On a machine that runs in UTC nothing moves; elsewhere a page with an offset-less time can change places with a page whose date names an offset or comes from the file's creation time.
-   **Other date forms are no date any more.** 3.2.3 read dates with JavaScript's `Date`, which also takes `October 1, 2026`, `2026/10/01`, `2026-1-5`, a number of milliseconds, reads `1.10.2026` as January 10, and rolls a day that does not exist over (`"2026-02-30"` became March 2). It also took an offset without a colon (`2026-10-01T09:30:00+0200`), a lowercase `t` or `z` and a bare year or year and month (`"2026"`, `"2026-10"`). Such a value is now skipped, with the warning above. When no other key of the page holds a date, the page comes after all dated pages with the same value, by file name; before, it stood at the place its date gave it. Write the date as `2026-10-01` to get the old place back.
-   **`date`, `datePublished` and `published` come before `createdAt`.** 3.2.3 ordered by `createdAt` alone, which Nera fills from `createdAt` in the frontmatter, else from `date`, else from the file's creation time. For a page with only `date`, or with neither, nothing changes. A page with both `createdAt` and `date` in its frontmatter was ordered by `createdAt` and is now ordered by `date`. A page with `datePublished` or `published` and no `date` was ordered by `createdAt` (the file's creation time unless the frontmatter sets it) and is now ordered by that key.
-   **`published` as a flag is fine; any other `published` that is no date warns.** `published` is one of the keys read as a date. `published: true` and `published: false` are skipped without a warning, like an empty key, and the page is ordered by `createdAt`, as in 3.2.3. The same holds for `datePublished: true` or `false` and for `date: false`. `date: true` is different: Nera copies it into `createdAt`, so it reaches the plugin as `createdAt: true`, prints the warning above under that name (`ignoring createdAt true`), and the page has no date and comes after the dated pages with the same value; 3.2.3 read it as 1970 and put the page first. A `published` with another value that is no date (`published: soon`) prints the warning above when that page's date is needed to order it, and the page is ordered by `createdAt` too.
-   A `createdAt: null` that another plugin writes (Nera never does) is no date: the page comes after the dated ones. 3.2.3 read it as 1970 and put the page first.
-   **Pages with the same value and the same date are ordered by `href`**, so by file name, and pages without a readable date too. 3.2.3 left them in the order Nera read the files from disk, which the file system decides. This can happen in a CI build for pages without a `date`, where a fresh checkout creates the files at the same moment. Where the files are read in alphabetical order, one thing still moves: a page whose file name is the name of a folder next to it (`docs.md` next to `docs/`), or that name continued with a hyphen, a dot or a space (`blog-archive.md` next to `blog/`), now comes before the pages of that folder, because `-`, `.` and the space sort before `/`. 3.2.3 listed the pages of the folder first: `/docs/intro.html` before `/docs.html`, `/blog/post.html` before `/blog-archive.html`. A name continued with a letter, a digit or an underscore (`blogs.md`, `blog_old.md`) keeps its place after the folder.
-   **Numbers come before text.** This concerns the order by value itself. Under a key whose values are all numbers or numeric text (`'10'`), or all text, nothing changes. Under a key that mixes the two, every number, and whatever JavaScript's `Number()` reads as one, now comes first, by size, and the text follows by character code (with `order: desc` the text first, then the numbers from the highest); 3.2.3 compared a number and a text as text. A number next to text that starts with a letter keeps its place (`1` before `high`, as before). These pairs change places: text that starts with anything but a letter next to a number, so with a punctuation mark, a symbol or a space (`#one`, `9` is now `9`, `#one`; `_draft`, `2` is now `2`, `_draft`; likewise `-x`, `@x`, `~x`) or with a digit (`1a`, `9` is now `9`, `1a`); and `true`, `false`, a date Nera has already parsed or `.inf` next to text (`apple`, `go`, `true` is now `true`, `apple`, `go`: `true` counts as 1, `false` as 0, where they sorted as the words before). Where pages change places, other pages can reach the comparison by date, so a date warning can appear or go with it. If the new order is not the one you want, use numbers only.
-   **An empty value comes last.** A page whose key is set but empty (`is_popular:`, also `null`) is still in the list, and now comes after every other page of it, in both directions. 3.2.3 counted it as `0`, next to `is_popular: 0` or `false`. Write `0` to keep the old place.
-   **Text values are compared by character code**, the same on every machine. This concerns a key whose values are text (`rank: high`), and there the order by value itself. 3.2.3 compared by the rules of the language the build machine was set to (its locale), so the order could differ between two machines; it no longer depends on that. For lowercase ASCII letters, digits and hyphens the order is the same as before on a machine set to English or German. It differs where the language has rules of its own for these letters: on a Danish machine 3.2.3 put `aa` after `b` (`aa` counts as `å`). On every machine it differs for capitals (`Zed` now sorts before `alpha`), underscores (`a-b` now before `a_b`) and non-ASCII letters (`ärger` now after `zebra`). If the new order is not the one you want, use numbers.
-   The `meta_property_name` is trimmed: `" is_popular "` reads the key `is_popular` (it read a key with the spaces, which no page has, and named the list with them).
-   A `meta_property_name` that is no text is left out with a warning. A number was used as it stood (`meta_property_name: 5` built the list `app.popularContent[5]` and put the number `5` into `app.popularContentProperties`); write it in quotes, `"5"`, to keep that list.
-   A name that is listed twice counts once, with the `order` of its first entry, and appears once in `app.popularContentProperties`. 3.2.3 took the `order` of the last entry and listed the name twice.
-   A key that every JavaScript object inherits (`meta_property_name: constructor`, `toString`) collects only the pages whose frontmatter sets it. 3.2.3 put every page into that list.
-   The warning about an entry without a `meta_property_name` reads `⚠️ plugin-popular-content: config/popular-content.yaml: ignoring properties[0], expected a meta_property_name, the name of a frontmatter key` (was `[Popular Content Plugin] meta_property_name is required for each property`). Every warning goes through the shared Nera logger and starts with `⚠️ plugin-popular-content:`.
-   `engines` declares Node.js 22.12.0 or later (was `>=20.0.0`), like every Nera package: `@nera-static/core`, which the plugin runs in, requires it since 4.17.0, and it is what the plugin is tested on (Node 22 and 24). The code itself still runs on Node 20 (run on 20.19.6 and 20.20.0; the publish command needs 20.11). So a site on Node 20 with a core before 4.17.0 that receives this version through `^3.2.3` builds as before; `npm install` prints an `EBADENGINE` warning for it, and refuses only with `engine-strict` set. Node 20 is past its end of life and no longer tested here, so a later release may stop running on it. `@nera-static/plugin-utils` is `^1.11.0` (was `^1.2.0`).
-   The shipped `config/popular-content.yaml` has the comment header every Nera plugin's config file has and is indented with 4 spaces; its two entries are the same. `nera add` copies it into a site that has none.
-   The rule the pages of a list are ordered by (value, then date, then `href`) is the one `@nera-static/plugin-utils` 1.11.0 exports (`byValue`, `byOrderDate`), shared with the other Nera plugins that order pages; the plugin keeps no copy of it.
-   The package entry exports only the hook `getAppData`; the logic lives in `src/`. The hook takes its argument as `{ app, pagesData }` like every Nera plugin: called without pages, or with `pagesData` that is no list, it returns the configured lists empty (it threw a `TypeError`). Nera always passes both.
-   README follows the outline every Nera plugin README uses: installation with `nera add popular-content`, a key table under Configuration, sections on which pages are in a list, on the order and on dates, a Warnings section, no Author and Links sections. It no longer says that a page without a `layout` never appears in a list: such a page is listed, in 3.2.3 as now.
-   `package.json`: the generic keywords `plugin` and `static-site` are gone, `popular content` is `popular-content`; the description is reworded.
-   This file: the entries of 2.1.0 to 3.2.1 use the Keep a Changelog groups only (their wording is kept), and 2.0.0 carries the date npm published it on.
-   Internal: the tests use `@nera-static/test-utils` and build a site through `@nera-static/core`, the publish command is tested in a temporary Nera project with `--force` instead of a folder inside the repo, and `npm run lint` runs `nera-stan`. `npm test` now runs the suite once; `npm run test:watch` watches.

### Fixed

-   The order of pages with the same value no longer depends on the time zone of the machine that builds or on the order files are read from disk, and the order of text values no longer on its language setting (see Changed).
-   A key that mixes numbers and text has one order, whatever order the files are read in from disk. In 3.2.3 three values such as `9`, `10` and `1a` contradicted each other (`9` before `10` as numbers, `10` before `1a` and `1a` before `9` as text), so the list depended on the file system and could differ between machines. They are now `9`, `10`, `1a` everywhere (see Changed).
-   `properties` that is no list (`properties: is_popular`) and an empty entry of the list (a lone `-`) no longer end the build with a `TypeError`: each prints a warning and is left out.
-   A page object without `meta` (which only another plugin can produce) is left out instead of ending the build with a `TypeError`.
-   A `meta_property_name` of `__proto__` builds a list like any other name instead of replacing the prototype of `app.popularContent`.

## [3.2.3] - 2026-10-08

### Fixed

-   README: template paths now describe the `theme/` site layout that
    `nera new` scaffolds — templates publish to
    `theme/views/vendor/plugin-popular-content/`, and the include examples are explained
    from `theme/views/layouts/layout.pug` and `theme/views/pages/`. A short note
    covers older sites that render from root `views/`, and Compatibility notes
    the `theme/` layout's Nera v4.6.0+ floor.

## [3.2.2] - 2026-10-08

### Fixed

-   README: documents the location-independent `include /vendor/plugin-popular-
    content/…` form alongside the relative one, with its Nera v4.3.0+ floor; the
    Node line now states `>= 20.0.0`, matching `engines.node`.

## [3.2.1] - 2026-07-23

### Fixed

-   **sorting is now deterministic for non-numeric values.** The comparator was
    `valueA - valueB`, which returns `NaN` for any non-numeric
    `meta_property_name` value; a `NaN`-returning comparator makes
    `Array.prototype.sort` undefined behaviour, so a string-valued property came
    out in a different order for every input permutation. Values are now compared
    numerically when both are numbers, with a locale string fallback otherwise,
    and equal values break the tie on `createdAt` (oldest first). Numeric-ranked
    sites with **distinct** values are unaffected; sites that relied on the
    incidental order of items sharing the **same** value now get a stable,
    date-based order instead

### Changed

-   corrected the Node line (`>= 18` → `>= 20`, matching `engines.node`) and
    added the `@nera-static/plugin-utils` range to the Compatibility block
-   documented the numeric/string comparison rule and the `createdAt` tie-break
-   added a `## 🤝 Contributing` section linking the Nera contributing guide
-   Development section now shows `npx vitest run` and notes `npm test` is watch
    mode
-   noted that the published BEM class names are a public contract, so renaming
    one is a major change
-   replaced the placeholder Generated Output section with the actual rendered
    markup of both shipped templates
-   framed `--force` as what delivers a template update to a site that has
    already published, and stated the skip is directory-level
-   restored the Author hard break so the name and URL render on separate lines

## [3.2.0] - 2026-07-21

### Changed

-   raised minimum Node from 18 to 20; Node 18 reached end-of-life on
    2025-04-30 and the dev toolchain requires Node 20+


## [3.1.0] - 2026-07-20

### Added

-   `--force` flag on `nera-popular-content`, to re-publish templates over an
    existing `views/vendor/plugin-popular-content/` and overwrite local edits.
    Without it, publishing still skips, as before
-   `app.popularContentProperties` — the configured `meta_property_name`
    values, in order. Useful when you have renamed them and need to resolve
    the right key in a template
-   the shipped templates accept an overriding key: set `popularContentKey`
    (or `homeTeaserKey` for the teaser) before the include to render a
    renamed property

### Fixed

-   **the build no longer dies when `config/popular-content.yaml` is absent.**
    `getAppData` returned `null`, which the generator rejects with
    *"getAppData returned invalid format, skipping replace"*, leaving
    `app.popularContent` undefined — and the shipped templates then threw
    `Cannot read properties of undefined (reading 'is_popular')`. `getAppData`
    now returns the app object with an empty `popularContent`, so templates
    and the README's examples render nothing instead of crashing
-   the shipped templates guard against a missing `app.popularContent`, so
    they are safe even if another plugin displaces the value
-   the shipped templates no longer hardcode `is_popular` / `is_home_teaser`
    with no way to change them, which silently rendered nothing for anyone
    who had renamed `meta_property_name`

### Changed

-   configuration is read inside `getAppData` rather than at module load, so
    edits to `config/popular-content.yaml` take effect without a restart
-   `@nera-static/plugin-utils` range raised to `^1.2.0`, where `force` lands
-   corrected the include paths. They are relative to the including file, so
    from a layout it is `include ../vendor/plugin-popular-content/…`; the
    documented `views/vendor/…` resolved to `views/layouts/views/vendor/…`
    and could never work
-   the template examples now guard the individual key before reading
    `.length`
-   fixed an invalid `npx` invocation; the command is `npx nera-popular-content`

Rendered markup is unchanged: for any site that was already working, these
templates produce byte-identical output. The difference is only in what
happens when a key is missing — previously a crash, now an empty render.

## [3.0.0] - 2025-07-20

### Changed

-   **BREAKING**: Configuration loading now uses project directory (`process.cwd()`) instead of plugin directory (`__dirname`)
-   Configuration file must now be located at `config/popular-content.yaml` in the user's project root
-   Removed unnecessary `fileURLToPath` import for cleaner ES module implementation
-   Aligns configuration loading with other modernized Nera plugins
-   Configuration path changed from `path.resolve(__dirname, 'config/popular-content.yaml')` to `path.resolve(process.cwd(), 'config/popular-content.yaml')`
-   All tests continue to pass with the new configuration loading mechanism
-   Maintains full backward compatibility with configuration file format and options

### Migration from v2.x

If you have a custom configuration file, move it from the plugin directory to your project's `config/` directory:

```bash
# Move configuration to project root
mkdir -p config/
# Copy your existing configuration if you had one
# The plugin will now look for config/popular-content.yaml in your project
```

## [2.1.0] - 2025-07-19

### Added

-   Professional CHANGELOG.md for release tracking
-   Enhanced template publishing system via `@nera-static/plugin-utils@^1.1.0`
-   Support for Nera v4.1.0 static site generator
-   BEM CSS keyword in package.json for improved discoverability

### Changed

-   Updated @nera-static/plugin-utils to v1.1.0 for improved compatibility
-   Modernized bin/publish-template.js to use publishAllTemplates utility
-   Enhanced package.json with CHANGELOG.md in files array
-   Improved code documentation and consistency
-   Uses `getAppData()` function to provide global app-level popular content data
-   Popular content lists are available in `app.popularContent` for global template access
-   Full compatibility with Nera v4.1.0 plugin system
-   Template publishing to `views/vendor/plugin-popular-content/`
-   Support for multiple meta properties with configurable sorting (asc/desc)

### Fixed

-   **Critical Fix**: getAppData() now properly spreads `...data.app` to preserve all app data
-   Template publishing system now uses standardized plugin utilities

## [2.0.0] - 2025-07-19

### Added

-   Initial stable release with popular content functionality
-   Configuration-driven meta property sorting
-   Template publishing capabilities
-   Comprehensive test suite
