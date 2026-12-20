import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { editorServer } from '../editeur/serveur.js'

// Le serveur est testé aussi sur les machines d’écriture sans TeX.
// Le petit processus reproduit les sorties consommées par l’aperçu.
const compiler = String.raw`
const fs = require('node:fs')
fs.mkdirSync('dist', { recursive: true })
const pdf = 'dist/gojira-mon-amour'
const file = fs.readFileSync('livre/fr/un/debut.md', 'utf8')
process.send({ stage: 'check' })
setTimeout(() => {
  fs.writeFileSync(pdf + '.pdf', '%PDF-1.6\n' + file + '\n%%EOF')
  if (file.includes('invalide')) {
    process.send({ error: 'texte vide', passage: 'debut' })
    process.exitCode = 1
    return
  }
  process.send({ stage: 'booklet' })
  fs.writeFileSync(pdf + '-livret.pdf', '%PDF-1.6\nlivret\n%%EOF')
  fs.writeFileSync(pdf + '.aux', '@abspage@last{3}')
  fs.writeFileSync(pdf + '-livret.aux', '@abspage@last{2}')
  fs.writeFileSync('dist/graph.json', JSON.stringify({ nodes: [{ id: 'debut', number: 'p003-§01' }] }))
  console.log('Terminé')
}, 80)
`

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'apercu-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  for (const folder of ['src', 'latex/fonts', 'livre/fr/un']) mkdirSync(join(dir, folder), { recursive: true })
  const write = (file, raw) => writeFileSync(join(dir, file), raw)
  write('src/build.js', compiler)
  write('src/livre.js', '')
  write('src/renvois.js', '')
  write('src/choix.js', '')
  write('latex/livre.tex', '')
  write('latex/gojira-mon-amour-livret.tex', '')
  write('latex/fonts/EBGaramond12-Regular.otf', '')
  write('latex/fonts/EBGaramond12-Italic.otf', '')
  write('latex/fonts/EBGaramond08-Regular.otf', '')
  write('livre/fr/livre.yaml', 'start: debut\nacts: [un]')
  write('livre/fr/introduction.md', 'Voir [[debut]].')
  const change = text => write('livre/fr/un/debut.md', '---\nid: debut\n---\n\n' + text)
  change('Premier texte')
  return { root: join(dir, 'livre/fr'), change, write }
}

async function start(t, root) {
  const server = editorServer(root).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => { server.close(); server.closeAllConnections() })
  const base = 'http://127.0.0.1:' + server.address().port
  const get = path => fetch(base + path)
  const post = (force = false, origin = base) => fetch(base + '/compilation', {
    method: 'POST', headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({ force })
  })
  async function finished() {
    for (let i = 0; i < 100; i++) {
      const job = await (await get('/compilation')).json()
      if (job.status !== 'running') return job
      await delay(30)
    }
    assert.fail('La compilation ne se termine pas.')
  }
  return { get, post, finished }
}

test('la compilation reste locale et les seuls PDF servis sont ceux publiés', async t => {
  const { root } = fixture(t)
  const { get, post, finished } = await start(t, root)
  assert.equal((await post(true, 'https://example.org')).status, 403)
  assert.equal((await get('/pdf/poche.pdf')).status, 404)
  assert.equal((await finished()).status, 'idle')
  assert.equal((await (await post()).json()).status, 'running')
  const job = await finished()
  assert.equal(job.status, 'success')
  assert.match(job.log, /Terminé/)
  assert.equal(job.last.passages.debut, 'p003-§01')
  assert.deepEqual(job.last.pages, { poche: 3, livret: 2 })
  const pdf = await get('/pdf/poche.pdf')
  assert.equal(pdf.headers.get('content-type'), 'application/pdf')
  assert.match(pdf.headers.get('content-disposition'), /^inline;/)
  assert.match(await pdf.text(), /Premier texte/)
  assert.match(await (await get('/pdf/livret.pdf')).text(), /livret/)
  for (const path of ['/pdf/poche/4.png', '/pdf/livret/0.png', '/pdf/secret.pdf', '/pdf/poche.pdf?path=secret'])
    assert.equal((await get(path)).status, 404)
})

test('cache persistant, actualisation forcée et invalidation après une modification', async t => {
  const { root, write } = fixture(t)
  const initial = await start(t, root)
  await initial.post()
  const id = (await initial.finished()).last.id
  const { post, finished } = await start(t, root)
  const cached = await (await post()).json()
  assert.equal(cached.status, 'success')
  assert.equal(cached.last.id, id)
  await post(true)
  const again = await finished()
  assert.notEqual(again.last.id, id)
  write('latex/livre.tex', '% Nouvelle mise en page')
  await post()
  const updated = await finished()
  assert.notEqual(updated.last.id, again.last.id)
  write('latex/fonts/EBGaramond12-Italic.otf', 'Nouvelle fonte')
  await post()
  assert.notEqual((await finished()).last.id, updated.last.id)
})

test('un échec ou une édition en cours de compilation préserve le dernier livre vérifié', async t => {
  const { root, change } = fixture(t)
  const { post, finished, get } = await start(t, root)
  await post()
  const first = await finished()
  change('invalide')
  await post()
  const failure = await finished()
  assert.equal(failure.status, 'failed')
  assert.equal(failure.passage, 'debut')
  assert.equal(failure.last.id, first.last.id)
  assert.match(await (await get('/pdf/poche.pdf')).text(), /Premier texte/)
  change('Nouveau texte')
  await post()
  change('Autre version')
  const stale = await finished()
  assert.equal(stale.status, 'failed')
  assert.match(stale.error, /changé pendant/)
  assert.equal(stale.last.id, first.last.id)
  await post()
  assert.equal((await finished()).status, 'success')
  assert.match(await (await get('/pdf/poche.pdf')).text(), /Autre version/)
})
