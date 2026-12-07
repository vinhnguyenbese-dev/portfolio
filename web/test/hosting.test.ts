import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

// Settings that static hosts read from the repo. Each host has its own way to pick a Node version
// (Cloudflare reads .node-version, Vercel reads engines.node), so both must name the same one.
const read = (name: string) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8')
const pkg = JSON.parse(read('package.json')) as { engines?: { node?: string }; scripts: Record<string, string> }

test('every host builds with the same Node version', () => {
  assert.equal(pkg.engines?.node, `${read('.node-version').trim()}.x`)
})

test('Vercel builds the static site, not the one meant for the Go server', () => {
  const vercel = JSON.parse(read('vercel.json')) as { buildCommand: string; outputDirectory: string }
  const script = vercel.buildCommand.replace(/^npm run /, '')
  assert.match(pkg.scripts[script] ?? '', /--mode static/, `${vercel.buildCommand} is not the static build`)
  assert.equal(vercel.outputDirectory, 'dist')
})
