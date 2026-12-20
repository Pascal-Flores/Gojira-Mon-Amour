import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { once } from 'node:events'
import { assemble } from '../src/livre.js'
import { readBook, updateBook } from '../editeur/manuscrit.js'
import { links, newId } from '../editeur/modele.js'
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
  return { id, title: 'Une idée', status: 'idea', act: 'un', body: '', summary: 'Résumé' }
}

test('repérer chaque destination une fois, dans l’ordre du texte', () => {
  const body = 'Texte [[a]] en cours.\n\n- pomme\n- poire\n\n- **Attendre**\n  au [[b]].\n- [[c]] ou [[a]] ?'
  assert.deepEqual(links({ body }), ['a','b','c'])
  assert.equal(newId('L’été à Sète', new Set(['l-ete-a-sete'])), 'l-ete-a-sete-2')
})

test('conserver les choix Markdown à la lecture, à l’écriture et à la compilation', t => {
  const { dir, write } = setup(t)
  const body = '  > *Test* [[suite]] !\n\n- **Lire**  \n  au [[suite]], puis attendre.\n- [[debut]] ou [[suite]] ?'
  write('un/01.md', ('---\nid: debut\nextra: 42\n---\n\n' + body + '\n').replaceAll('\n', '\r\n'))
  const { version, nodes: [node] } = readBook(dir)
  assert.equal(node.body, body)
  assert.ok(!('choices' in node))
  const saved = updateBook(dir, { version, node: { ...node, title: 'Départ' } })
  assert.equal(saved.nodes[0].body, body)
  const file = readFileSync(join(dir, 'un/01.md'), 'utf8')
  assert.ok(file.endsWith(body.replaceAll('\n', '\r\n') + '\r\n'))
  assert.match(file, /extra: 42/)
  const { graph, markdown } = assemble(dir)
  assert.deepEqual(graph.edges, links(node).map(id => ['debut', id]))
  assert.equal(markdown.match(/\\renvoi\{suite\}/g).length, 3)
  assert.ok(markdown.includes('- **Lire**  \n  au '))
  assert.throws(() => updateBook(dir, { version: saved.version, archive: 'suite' }), /choix/)
})

test('un choix sur plusieurs paragraphes reste un seul choix après sauvegarde et compilation', t => {
  const { dir, book } = setup(t)
  const body = 'Récit.\n\n::: choix\n**Première ligne**\nDeuxième ligne\n\nPuis [[suite]].\n:::'
  const saved = updateBook(dir, { version: book.version, node: { ...book.nodes[0], body } })
  assert.equal(saved.nodes[0].body, body)
  assert.deepEqual(links(saved.nodes[0]), ['suite'])
  const { graph, markdown } = assemble(dir)
  assert.deepEqual(graph.edges, [['debut', 'suite']])
  assert.doesNotMatch(markdown, /:::/)
  assert.ok(markdown.includes('- **Première ligne**  \n  Deuxième ligne\n\n  Puis '))
  assert.ok(markdown.includes('\\renvoi{suite}'))
})

test('accepter un brouillon incomplet et bloquer la compilation au bon passage', t => {
  const { dir, book } = setup(t)
  let version = book.version
  for (const [body, problem] of [['[[absent]]', /inconnu/], ['[[deux mots]]', /invalide/], ['[[', /non fermé/],
    ['::: choix\nTexte [[suite]]', /choix non fermé/], ['::: choix\n\n:::', /choix vide/]]) {
    const saved = updateBook(dir, { version, node: { ...book.nodes[0], body } })
    version = saved.version
    assert.equal(saved.nodes[0].body, body)
    if (body === '[[absent]]') assert.ok(layout(saved).cards.some(c => c.missing && c.node.id === 'absent'))
    assert.throws(() => assemble(dir), { message: problem, passage: 'debut' })
  }
})

test('créer depuis un choix, renommer puis changer d’acte sans casser les liens', t => {
  const { dir, book } = setup(t)
  const node = book.nodes[0]
  node.body += '\n- **Courir** [[quai]]'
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
  assert.throws(() => updateBook(dir, { version, node: { ...node, choices: [{ to: 'suite' }] } }), /recharge/)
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
  for (let i=1; i<nodes.length; i++) nodes[Math.floor((i-1)/2)].body += '\n- [[' + i + ']]'
  nodes[47].body += '\n- [[0]]'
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
  for (const url of ['/', '/markdown-it.js', '/markdown.js', '/redaction.js', '/src/renvois.js', '/src/choix.js']) {
    assert.equal((await fetch(base + url)).status, 200, url)
  }
  assert.equal((await fetch(base + '/src/livre.js')).status, 404)
  assert.equal((await fetch(base + '/manuscrit.js')).status, 404)
  const post = origin => fetch(base + '/livre', { method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({ version: book.version, node: idea('lettre') }) })
  assert.equal((await post('https://example.org')).status, 403)
  assert.equal((await post(base)).status, 200)
  assert.equal((await post(base)).status, 409)
})
