import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

test('Pandoc conserve les lignes et les listes sans réécrire les sources', t => {
  if (spawnSync('pandoc', ['--version']).error?.code === 'ENOENT')
    return t.skip('Pandoc absent de cette machine')

  const cwd = mkdtempSync(join(tmpdir(), 'gojira-pandoc-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const dir = join(cwd, 'livre/fr')
  mkdirSync(join(dir, 'un'), { recursive: true })
  mkdirSync(join(cwd, 'latex'))
  copyFileSync(new URL('../latex/livre.tex', import.meta.url), join(cwd, 'latex/livre.tex'))
  const sources = {
    'livre.yaml': 'title: Essai\nacts: [un]\nstart: debut\n',
    'introduction.md': 'Introduction.\nVoir [[debut]].\n',
    'un/debut.md': [
      '---', 'id: debut', '---', '', 'Première ligne.', 'Deuxième ligne.', '',
      'Après le blanc.', '- Choix court [[fin]]', '- Autre choix [[fin]]', '',
      '::: choix', 'Test', 'Pile [[fin]]', 'Face [[debut]]', ':::', '',
      'Suite.', 'Fin du texte.', ''
    ].join('\r\n'),
    'un/fin.md': '---\nid: fin\n---\n\nFin.\n'
  }
  for (const [file, text] of Object.entries(sources)) writeFileSync(join(dir, file), text)
  const build = fileURLToPath(new URL('../src/build.js', import.meta.url))
  execFileSync(process.execPath, [build, 'tex'], { cwd })
  const tex = readFileSync(join(cwd, 'dist/gojira-mon-amour.tex'), 'utf8').replaceAll('\r\n', '\n')
  assert.match(tex, /Introduction\.\\\\\nVoir \\renvoi\{debut\}/)
  assert.match(tex, /Première ligne\.\\\\\nDeuxième ligne\.\n\nAprès le blanc\./)
  assert.equal(tex.match(/\\item\b/g)?.length, 3)
  assert.match(tex, /Test\\\\\n\s*Pile \\renvoi\{fin\}\\\\\n\s*Face \\renvoi\{debut\}/)
  assert.match(tex, /Suite\.\\\\\nFin du texte\./)
  for (const [file, text] of Object.entries(sources))
    assert.equal(readFileSync(join(dir, file), 'utf8'), text, file)
})
