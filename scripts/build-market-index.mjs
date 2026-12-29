/**
 * Generate `market/index.json`, a format-1 DSH plugin market index with one
 * entry for this package. The index can be hosted on any https URL (raw GitHub,
 * jsDelivr, GitHub Pages) and added under Plugins → Discover → Index sources.
 *
 *   node scripts/build-market-index.mjs
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outFile = join(root, 'market', 'index.json')

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const en = JSON.parse(readFileSync(join(root, 'locale', 'en.json'), 'utf8'))
const zh = JSON.parse(readFileSync(join(root, 'locale', 'zh.json'), 'utf8'))
const icon = readFileSync(join(root, 'icon.svg'))
const iconUrl = `data:image/svg+xml;base64,${icon.toString('base64')}`

if (Buffer.from(iconUrl.split(',')[1], 'base64').length > 32 * 1024) {
  throw new Error('icon exceeds the 32 KiB inline limit of the market index format')
}

function plainRepository(value) {
  if (typeof value !== 'string' || value.trim() === '') return undefined
  const url = value.replace(/^git\+/u, '').replace(/\.git$/u, '')
  if (!/^https?:\/\//u.test(url)) return undefined
  return url
}

const repository = plainRepository(pkg.repository?.url)
const epoch = Number(process.env.SOURCE_DATE_EPOCH)
const publishTimestamp = Number.isInteger(epoch) && epoch > 0 ? epoch : Math.floor(Date.now() / 1000)

const index = {
  format: 1,
  title: { en: 'Focus World', zh: '专注小世界' },
  description: {
    en: 'A quiet focus companion for DeepSeek Harness: focus sessions, a growing island, discoveries, statistics, ambient sound and music, and a read-only status tool.',
    zh: 'DeepSeek Harness 的安静专注陪伴插件：专注计时、小岛经营、发现与手记、统计、环境音与音乐，以及只读状态工具。',
  },
  metadata: {
    categories: {
      tools: { title: { en: 'Tools', zh: '工具' } },
    },
    labels: {
      'local-first': { title: { en: 'Local-first', zh: '本地优先' } },
      'agent-tools': { title: { en: 'Agent tools', zh: 'Agent 工具' } },
    },
    sortKeys: {},
  },
  plugins: [{
    name: pkg.name,
    title: { en: en.meta.title, zh: zh.meta.title },
    description: { en: en.meta.description, zh: zh.meta.description },
    icon: iconUrl,
    author: typeof pkg.author === 'string' ? pkg.author : pkg.author?.name,
    homepage: pkg.homepage,
    repository: repository === undefined ? undefined : { url: repository },
    metadata: {
      category: 'tools',
      keywords: Array.isArray(pkg.keywords) ? pkg.keywords : [],
      labels: ['local-first', 'agent-tools'],
    },
    versions: [{
      version: pkg.version,
      publishTimestamp,
      source: { type: 'npm' },
      engines: typeof pkg.engines?.dsh === 'string' ? { dsh: pkg.engines.dsh } : {},
    }],
  }],
}

mkdirSync(dirname(outFile), { recursive: true })
writeFileSync(outFile, `${JSON.stringify(index, null, 2)}\n`, 'utf8')
console.log(`wrote market/index.json for ${pkg.name}@${pkg.version}`)
