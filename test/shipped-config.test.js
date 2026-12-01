import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadYaml } from '@nera-static/test-utils'
import { defaults, normalizeConfig } from '../src/config.js'
import { ROOT } from './helpers.js'

// `nera add popular-content` copies this file into a site that has none. It
// carries the two sample lists the shipped templates render, so they show
// up at once; the plugin's own default is no list.
const shipped = path.join(ROOT, 'config/popular-content.yaml')

/** The shipped file read as a build reads it, plus the warnings it gave. */
function read() {
    const warnings = []
    return { config: normalizeConfig(loadYaml(shipped), { warn: (message) => warnings.push(message) }), warnings }
}

describe('config/popular-content.yaml', () => {
    it('reads without a warning', () => {
        expect(read().warnings).toEqual([])
    })

    it('sets every key but the sample lists to its default', () => {
        expect({ ...read().config, properties: [] }).toEqual(defaults())
    })

    it('ships the two lists the templates render, highest value first', () => {
        expect(read().config.properties).toEqual([
            { meta_property_name: 'is_popular', order: 'desc' },
            { meta_property_name: 'is_home_teaser', order: 'desc' },
        ])
    })

    it('names the keys the two templates read by default', () => {
        const names = read().config.properties.map((entry) => entry.meta_property_name)

        expect(fs.readFileSync(path.join(ROOT, 'views/popular-content.pug'), 'utf-8')).toContain(`: '${names[0]}'`)
        expect(fs.readFileSync(path.join(ROOT, 'views/teaser.pug'), 'utf-8')).toContain(`: '${names[1]}'`)
    })
})

describe('README.md', () => {
    it('shows the shipped config file as it is', () => {
        const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf-8')

        expect(readme).toContain(`\`\`\`yaml\n${fs.readFileSync(shipped, 'utf-8')}\`\`\``)
    })
})

describe('package.json files', () => {
    // index.js imports src/, so a tarball without it fails on import.
    it('ships the config, the entry point, src/ and the views with their bin', () => {
        const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf-8'))

        expect(pkg.files).toEqual(expect.arrayContaining(['bin', 'config', 'index.js', 'src', 'views']))
    })
})
