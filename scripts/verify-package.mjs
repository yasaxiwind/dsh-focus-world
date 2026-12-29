/**
 * Verify that this folder is a publishable DSH bundle before `npm pack` or
 * `npm publish`. Dependency-free on purpose: it runs in CI and in a fresh
 * checkout without installing anything.
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const errors = []
const passed = []

function check(name, condition, detail = '') {
  if (condition) passed.push(name)
  else errors.push(detail === '' ? name : `${name} — ${detail}`)
}

function read(relative) {
  return readFileSync(join(root, relative), 'utf8')
}

function exists(relative) {
  return existsSync(join(root, relative))
}

const pkg = JSON.parse(read('package.json'))
const patch = read('cordis.patch.yml')
const client = read('client.js')
const host = read('index.js')
const hostVersion = host.match(/^const APP_VERSION = '([^']+)'/mu)?.[1]
const clientVersion = client.match(/^    const VERSION = '([^']+)'/mu)?.[1]

const NAME = /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/u
const SEMVER = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*)?(?:\+[0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*)?$/u

// Manifest and release identity
check('package name is a valid npm name', NAME.test(pkg.name), pkg.name)
check('package name is dsh-focus-world', pkg.name === 'dsh-focus-world', pkg.name)
check('package name is not a local development alias', !pkg.name.startsWith('@local/'), pkg.name)
check('version is exact SemVer', SEMVER.test(pkg.version), pkg.version)
check('host APP_VERSION matches package version', hostVersion === pkg.version, `${hostVersion} != ${pkg.version}`)
check('client VERSION matches package version', clientVersion === pkg.version, `${clientVersion} != ${pkg.version}`)
const changelogVersion = read('CHANGELOG.md').match(/^##\s+([0-9]+\.[0-9]+\.[0-9]+)/mu)?.[1]
check('CHANGELOG starts at the package version', changelogVersion === pkg.version, `${changelogVersion} != ${pkg.version}`)
const marketVersion = JSON.parse(read('market/index.json')).plugins?.[0]?.versions?.[0]?.version
check('market index matches the package version', marketVersion === pkg.version, `${marketVersion} != ${pkg.version}`)
check('package is not private', pkg.private !== true)
check('license is MIT', pkg.license === 'MIT', String(pkg.license))
check('description is present', typeof pkg.description === 'string' && pkg.description.length >= 40)
check('author is present', typeof pkg.author === 'string' && pkg.author.length > 0, String(pkg.author))
check('repository is declared', typeof pkg.repository?.url === 'string' && pkg.repository.url.length > 0)
check('homepage is declared', typeof pkg.homepage === 'string' && pkg.homepage.length > 0)
check('bugs URL is declared', typeof pkg.bugs?.url === 'string' && pkg.bugs.url.length > 0)
check('engine range for DSH is declared', typeof pkg.engines?.dsh === 'string' && pkg.engines.dsh.length > 0, String(pkg.engines?.dsh))
check('engine range for Node is declared', typeof pkg.engines?.node === 'string' && pkg.engines.node.length > 0, String(pkg.engines?.node))
check('publish access is public', pkg.publishConfig?.access === 'public')
for (const script of ['test', 'verify:package', 'release:check', 'prepack', 'market:build']) {
  check(`package has a ${script} script`, typeof pkg.scripts?.[script] === 'string' && pkg.scripts[script].length > 0)
}

// Files that must exist and ship
const requiredFiles = [
  'index.js',
  'client.js',
  'cordis.patch.yml',
  'lib/engine.js',
  'lib/rules.js',
  'lib/letters.js',
  'assets/island.svg',
  'assets/whale-idle.svg',
  'assets/whale-away.svg',
  'assets/whale-back.svg',
  'assets/whale-icon.svg',
  'assets/whale-hail.svg',
  'assets/whale-rain.svg',
  'assets/whale-snow.svg',
  'assets/whale-hush.svg',
  'assets/whale-ember.svg',
  'assets/whale-saltmirror.svg',
  'assets/whale-highmoor.svg',
  'assets/region-wickholm-cape.svg',
  'assets/region-ember-spring.svg',
  'assets/region-saltmirror-flats.svg',
  'assets/region-highmoor.svg',
  'assets/discovery-wickholm-01.svg',
  'assets/discovery-wickholm-02.svg',
  'assets/discovery-wickholm-03.svg',
  'assets/discovery-wickholm-04.svg',
  'assets/discovery-wickholm-05.svg',
  'assets/discovery-wickholm-06.svg',
  'assets/discovery-wickholm-07.svg',
  'assets/discovery-wickholm-08.svg',
  'assets/mail-postmark.svg',
  'assets/mail-seal.svg',
  'assets/portrait-axi.svg',
  'assets/letter-keepsake-band.svg',
  'assets/discovery-near-forest-01.svg',
  'assets/discovery-near-forest-02.svg',
  'assets/discovery-near-forest-03.svg',
  'assets/discovery-near-forest-04.svg',
  'assets/discovery-near-forest-05.svg',
  'assets/discovery-near-forest-06.svg',
  'assets/discovery-near-forest-07.svg',
  'assets/discovery-near-forest-08.svg',
  'assets/discovery-windbell-valley-01.svg',
  'assets/discovery-windbell-valley-02.svg',
  'assets/discovery-windbell-valley-03.svg',
  'assets/discovery-windbell-valley-04.svg',
  'assets/discovery-windbell-valley-05.svg',
  'assets/discovery-windbell-valley-06.svg',
  'assets/discovery-windbell-valley-07.svg',
  'assets/discovery-windbell-valley-08.svg',
  'assets/discovery-firefly-marsh-01.svg',
  'assets/discovery-firefly-marsh-02.svg',
  'assets/discovery-firefly-marsh-03.svg',
  'assets/discovery-firefly-marsh-04.svg',
  'assets/discovery-firefly-marsh-05.svg',
  'assets/discovery-firefly-marsh-06.svg',
  'assets/discovery-firefly-marsh-07.svg',
  'assets/discovery-firefly-marsh-08.svg',
  'assets/discovery-ember-01.svg',
  'assets/discovery-ember-02.svg',
  'assets/discovery-ember-03.svg',
  'assets/discovery-ember-04.svg',
  'assets/discovery-ember-05.svg',
  'assets/discovery-ember-06.svg',
  'assets/discovery-ember-07.svg',
  'assets/discovery-ember-08.svg',
  'assets/discovery-saltmirror-01.svg',
  'assets/discovery-saltmirror-02.svg',
  'assets/discovery-saltmirror-03.svg',
  'assets/discovery-saltmirror-04.svg',
  'assets/discovery-saltmirror-05.svg',
  'assets/discovery-saltmirror-06.svg',
  'assets/discovery-saltmirror-07.svg',
  'assets/discovery-saltmirror-08.svg',
  'assets/discovery-saltmirror-09.svg',
  'assets/discovery-saltmirror-10.svg',
  'assets/discovery-saltmirror-11.svg',
  'assets/discovery-saltmirror-12.svg',
  'assets/discovery-highmoor-01.svg',
  'assets/discovery-highmoor-02.svg',
  'assets/discovery-highmoor-03.svg',
  'assets/discovery-highmoor-04.svg',
  'assets/discovery-highmoor-05.svg',
  'assets/discovery-highmoor-06.svg',
  'assets/discovery-highmoor-07.svg',
  'assets/discovery-highmoor-08.svg',
  'assets/discovery-highmoor-09.svg',
  'assets/discovery-highmoor-10.svg',
  'assets/discovery-highmoor-11.svg',
  'assets/discovery-highmoor-12.svg',
  'assets/island-base-spring.svg',
  'assets/island-base-summer.svg',
  'assets/island-base-autumn.svg',
  'assets/island-base-winter.svg',
  'assets/island-feature-spring.svg',
  'assets/island-feature-summer.svg',
  'assets/island-feature-autumn.svg',
  'assets/island-feature-winter.svg',
  'assets/island-light-morning.svg',
  'assets/island-light-afternoon.svg',
  'assets/island-light-dusk.svg',
  'assets/island-light-night.svg',
  'assets/island-glow-lantern.svg',
  'assets/island-glow-lights.svg',
  'assets/island-weather-rain.svg',
  'assets/island-weather-snow.svg',
  'assets/plot-season-spring.svg',
  'assets/plot-season-summer.svg',
  'assets/plot-season-autumn.svg',
  'assets/plot-season-winter.svg',
  'assets/crop-rainbud-seed.svg',
  'assets/crop-rainbud-young.svg',
  'assets/crop-rainbud-ripe.svg',
  'assets/ambient-rain.wav',
  'assets/music-saltmirror.ogg',
  'assets/music-highmoor.ogg',
  'assets/music-between-pages.ogg',
  'assets/music-evening-lamp.ogg',
  'locale/en.json',
  'locale/zh.json',
  'docs/DETAIL.md',
  'docs/DETAIL.zh.md',
  'docs/preview.svg',
  'docs/screenshots/panel.png',
  'docs/screenshots/journal.png',
  'docs/screenshots/region.png',
  'docs/screenshots/mail.png',
  'docs/screenshots/keepsake.png',
  'docs/screenshots/stats.png',
  'icon.svg',
  'README.md',
  'README.zh.md',
  'LICENSE',
  'CHANGELOG.md',
  'SECURITY.md',
  'RELEASE.md',
  'VERIFICATION.md',
  'UPGRADING.md',
  'market/index.json',
]
for (const file of requiredFiles) check(`${file} exists`, exists(file))

const shipped = pkg.files ?? []
const requiredShipped = [
  'index.js',
  'client.js',
  'cordis.patch.yml',
  'lib',
  'assets/*.svg',
  'assets/*.wav',
  'assets/*.ogg',
  'locale/*.json',
  'docs',
  'market',
  'icon.svg',
  'README.md',
  'README.zh.md',
  'LICENSE',
  'CHANGELOG.md',
  'SECURITY.md',
  'RELEASE.md',
  'VERIFICATION.md',
  'UPGRADING.md',
]
for (const entry of requiredShipped) {
  check(`files includes ${entry}`, shipped.includes(entry), shipped.join(', '))
}
const forbiddenEntries = ['tests', 'test', 'scripts', '.github', 'browser-screenshots', 'dist-release', 'scratch', 'coverage', 'node_modules']
check('files does not ship tests, scripts, screenshots or release artifacts',
  !shipped.some(entry => forbiddenEntries.some(forbidden => entry === forbidden || entry.startsWith(`${forbidden}/`))) &&
  !shipped.some(entry => entry.endsWith('.tgz')),
  shipped.join(', '))

// Exports and bundle patch
for (const [subpath, target] of Object.entries(pkg.exports ?? {})) {
  if (target.includes('*')) continue
  const path = target.replace(/^\.\//u, '')
  check(`export ${subpath} points at ${path}`, exists(path))
}
check('dsh.bundle.patch is declared', pkg.dsh?.bundle?.patch === './cordis.patch.yml')
check('bundle patch file exists', exists('cordis.patch.yml'))
check('patch references the package name', patch.includes(pkg.name), pkg.name)
check('patch does not use the local alias', !patch.includes('@local/'))
const hostName = host.match(/export const name = '([^']+)'/u)?.[1]
check('Host export const name is present', typeof hostName === 'string' && hostName.length > 0)
check('patch id matches the Host plugin name', typeof hostName === 'string' && patch.includes(`id: ${hostName}`), String(hostName))
check('client module id matches the package name', client.includes(`id: '${pkg.name}'`) || client.includes(`id: "${pkg.name}"`))
check('client module id is not a local alias', !client.includes('@local/'))

// Client manifest
check('client platform is web', pkg.dsh?.client?.platform === 'web', String(pkg.dsh?.client?.platform))
check('client injects packages', Array.isArray(pkg.dsh?.client?.inject) && pkg.dsh.client.inject.length > 0)
check('client starts immediately', pkg.dsh?.client?.immediately === true)

// Locales and detail documents
const localeFiles = readdirSync(join(root, 'locale')).filter(name => name.endsWith('.json')).sort()
check('an English locale exists', localeFiles.includes('en.json'), localeFiles.join(', '))
check('a Chinese locale exists', localeFiles.includes('zh.json'), localeFiles.join(', '))
for (const file of localeFiles) {
  const locale = JSON.parse(read(join('locale', file)))
  check(`${file} has meta.title`, typeof locale.meta?.title === 'string' && locale.meta.title.length > 0)
  check(`${file} has meta.description`, typeof locale.meta?.description === 'string' && locale.meta.description.length >= 40)
  const detail = locale.meta?.detail
  check(`${file} names a detail document`, typeof detail === 'string' && detail.length > 0, String(detail))
  if (typeof detail === 'string' && detail.length > 0) {
    check(`${file} detail document exists`, exists(detail), detail)
    if (exists(detail)) {
      const text = read(detail)
      check(`${file} detail document renders a preview image`, text.includes('preview.svg'))
      check(`${file} detail document is substantive`, text.length >= 600, `${text.length} bytes`)
    }
  }
}

// Icon and artwork
const icon = read('icon.svg')
check('icon.svg is an SVG', icon.trimStart().startsWith('<svg'))
check('icon.svg is under 256 KiB', statSync(join(root, 'icon.svg')).size <= 256 * 1024)
check('preview image is present', exists('docs/preview.svg'))

// READMEs: public install copy, early-test notice, no limitations/roadmap, local images exist
const readmes = ['README.md', 'README.zh.md']
for (const file of readmes) {
  const text = read(file)
  check(`${file} explains the npm install`, text.includes(`add ${pkg.name}`))
  check(`${file} links the license`, text.includes('LICENSE'))
  check(`${file} states this is an early test build`, /early test/i.test(text) || /早期测试/.test(text))
  check(`${file} states the engines.dsh range`, text.includes(pkg.engines.dsh), `${pkg.engines.dsh}`)
  check(`${file} links the current GitHub Release`, text.includes(`releases/tag/v${pkg.version}`), `v${pkg.version}`)
  check(`${file} names the current release tarball`, text.includes(`dsh-focus-world-${pkg.version}.tgz`), pkg.version)
  check(`${file} does not carry known limitations`, !/known limitations|已知限制/i.test(text))
  check(`${file} does not carry a roadmap or development plan`, !/roadmap|路线图|development plan|开发计划/i.test(text))
  for (const image of text.matchAll(/!\[[^\]]*\]\(([^)]+)\)/gu)) {
    const target = image[1].trim().replace(/^<|>$/gu, '')
    if (/^https?:/iu.test(target)) continue
    check(`${file} image ${target} exists`, exists(target), target)
  }
}
for (const file of ['docs/DETAIL.md', 'docs/DETAIL.zh.md', 'RELEASE.md', 'UPGRADING.md', 'VERIFICATION.md', 'CHANGELOG.md']) {
  check(`${file} states the engines.dsh range`, read(file).includes(pkg.engines.dsh), pkg.engines.dsh)
}

// Market index
const market = JSON.parse(read('market/index.json'))
const plugin = market.plugins?.[0]
check('market format is 1', market.format === 1, String(market.format))
check('market has one named plugin', plugin?.name === pkg.name, String(plugin?.name))
check('market plugin points at npm', plugin?.versions?.[0]?.source?.type === 'npm', String(plugin?.versions?.[0]?.source?.type))
check('market engines match the package', plugin?.versions?.[0]?.engines?.dsh === pkg.engines?.dsh, String(plugin?.versions?.[0]?.engines?.dsh))
check('market icon is an SVG data URL', typeof plugin?.icon === 'string' && plugin.icon.startsWith('data:image/svg+xml;base64,'))
if (typeof plugin?.icon === 'string' && plugin.icon.startsWith('data:image/svg+xml;base64,')) {
  const bytes = Buffer.from(plugin.icon.split(',')[1], 'base64').length
  check('market icon is under 32 KiB', bytes <= 32 * 1024, `${bytes} bytes`)
}
check('market title has English and Chinese', typeof plugin?.title?.en === 'string' && typeof plugin?.title?.zh === 'string')
check('market description has English and Chinese', typeof plugin?.description?.en === 'string' && typeof plugin?.description?.zh === 'string')

if (errors.length > 0) {
  console.error(`package verification failed (${errors.length}):`)
  for (const error of errors) console.error(`  x ${error}`)
  process.exit(1)
}

console.log(`package verification passed (${passed.length} checks)`)
for (const name of passed) console.log(`  + ${name}`)
