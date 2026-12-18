import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { once } from 'node:events'
import { assemble } from '../src/livre.js'
import { readBook, updateBook } from '../editeur/manuscrit.js'
import { links, joinText, newId, splitText } from '../editeur/modele.js'
import { layout, width, height, linkPath } from '../editeur/radial.js'
import { editorServer } from '../editeur/serveur.js'

function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), 'atelier-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const write = (name, data) => {
    mkdirSync(dirname(join(dir, name)), { recursive: true })
    writeFileSync(join(dir, name), data)
  }
  write('livre.yaml', 'title: Essai\nacts: [un, deux]\nstart: debut')
  write('introduction.md', 'Commencez au [[debut]].')
  write('un/01.md', '---\nid: debut\nextra: 42\n---\n\nLa lettre.\n\n- Lire [[suite]].\n')
  write('deux/rue/02.md', '---\nid: suite\n---\n\n*Fin.*\n')
  return { dir, write, book: readBook(dir) }
}

function idea(id) {
  return { id, title: 'Une idée', status: 'idea', act: 'un', body: '', summary: 'Résumé', choices: [] }
}

test('reconnaître les choix de fin, conserver les listes et les liens dans la prose', () => {
  const body = 'Texte [[a]] en cours.\n\n- pomme\n- poire\n\n- Attendre [[b]].\n- Partir [[c]]'
  const node = splitText(body)
  assert.equal(node.choices.length, 2)
  assert.equal(joinText(node), body)
  assert.deepEqual(links(node), ['a','b','c'])
  assert.deepEqual(splitText('Ici. Allez\nau [[suite]].').choices[0],
    { label: 'Allez au', to: 'suite', suffix: '.', plain: true })
  assert.equal(newId('L’été à Sète', new Set(['l-ete-a-sete'])), 'l-ete-a-sete-2')
})

test('créer depuis un choix, renommer puis changer d’acte sans casser les liens', t => {
  const { dir, book } = setup(t)
  const node = book.nodes[0]
  node.choices.push({ label: 'Courir', to: 'quai' })
  const next = updateBook(dir, { version: book.version, node, create: [idea('quai')] })
  const p = next.nodes.find(n => n.id === 'quai')
  assert.equal(p.summary, 'Résumé')
  assert.equal(p.status, 'idea')
  assert.throws(() => assemble(dir), /texte vide/)
  assert.match(readFileSync(join(dir, 'un/01.md'), 'utf8'), /extra: 42/)
  Object.assign(p, { act: 'deux', title: 'Renommé', status: 'review', body: 'Sur le quai.' })
  const final = updateBook(dir, { version: next.version, node: p })
  assert.ok(!existsSync(join(dir, 'un/quai.md')))
  assert.ok(existsSync(join(dir, 'deux/quai.md')))
  assert.equal(final.nodes.find(n => n.id === 'quai').title,'Renommé')
  const { graph, markdown } = assemble(dir)
  assert.deepEqual(graph.edges, [['debut','suite'],['debut','quai']])
  assert.doesNotMatch(markdown,/Résumé|Renommé|review/)
})

test('détecter les écritures concurrentes, les doublons et les chemins interdits', t => {
  const { dir, book, write } = setup(t)
  const { version } = book
  const node = book.nodes[0]
  assert.throws(() => updateBook(dir, { version, node, isNew: true }), /existe déjà/)
  assert.throws(() => updateBook(dir, { version, node: idea('../hors-projet') }), /Identifiant/)
  assert.throws(() => updateBook(dir, { version, node: { ...node, act: '..' } }), /Acte/)
  assert.throws(() => updateBook(dir, { version, archive: 'suite' }), /choix/)
  assert.throws(() => updateBook(dir, { version, archive: 'debut' }), /Impossible/)
  write('un/01.md', '---\nid: debut\n---\n\nVersion externe.')
  assert.throws(() => updateBook(dir, { version, node }), /changé ailleurs/)
  assert.equal(readBook(dir).nodes[0].body,'Version externe.')
})

test('archiver une idée isolée sans l’effacer', t => {
  const { dir, book } = setup(t)
  const next = updateBook(dir, { version: book.version, node: idea('a') })
  const after = updateBook(dir, { version: next.version, archive: 'a' })
  assert.deepEqual(after.nodes,book.nodes)
  assert.ok(existsSync(join(dir, 'archives')))
})

test('graphe radial avec retour, raccourci, cible absente et paragraphe isolé', () => {
  const book = { start: 'a', nodes: ['a','b','c','d'].map(idea) }
  book.nodes[0].body = '[[b]] [[c]]'
  book.nodes[1].body = '[[c]] [[a]] [[absent]]'
  const { cards, edges } = layout(book)
  assert.equal(cards.filter(c => !c.alias).length, 5)
  assert.deepEqual(cards.filter(c => c.alias).map(c => c.node.id), ['c','a'])
  assert.equal(cards.find(c => c.missing).node.id, 'absent')
  assert.equal(cards.find(c => c.detached).node.id, 'd')
  assert.equal(edges.length, 5)
  assert.ok(edges.every(([a,b]) => a.depth < b.depth && !linkPath(a,b).includes('NaN')))
})

test('les cartes d’un manuscrit de 70 paragraphes ne se chevauchent pas', () => {
  const nodes = Array.from({ length: 70 }, (_, i) => idea(String(i)))
  for (let i=1; i<nodes.length; i++) nodes[Math.floor((i-1)/2)].choices.push({ to: String(i) })
  nodes[47].choices.push({ to: '0' })
  const { cards } = layout({ nodes, start: '0' })
  assert.equal(cards.length, 71)
  for (let i=0; i<cards.length; i++) for (const other of cards.slice(i+1)) {
    assert.ok(Math.abs(cards[i].x-other.x) >= width || Math.abs(cards[i].y-other.y) >= height)
  }
})

test('le serveur local accepte son éditeur et refuse les autres origines', async t => {
  const { dir, book } = setup(t)
  const server = editorServer(dir).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => { server.close(); server.closeAllConnections() })
  const base = 'http://127.0.0.1:' + server.address().port
  assert.equal((await fetch(base + '/')).status, 200)
  assert.equal((await fetch(base + '/manuscrit.js')).status, 404)
  const post = origin => fetch(base + '/livre', { method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({ version: book.version, node: idea('lettre') }) })
  assert.equal((await post('https://example.org')).status, 403)
  assert.equal((await post(base)).status, 200)
  assert.equal((await post(base)).status, 409)
})
