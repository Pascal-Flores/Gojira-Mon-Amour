import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { assemble, numberPassages } from '../src/livre.js'

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'livre-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  function write(path, text) {
    const file = join(dir, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, text)
  }
  write('livre.yaml', 'title: Essai\nacts: [un, deux]\nstart: debut\nseed: essai')
  write('introduction.md', 'Commencez au [[debut]].')
  write('un/02.md', '---\nid: debut\n---\nVoir [[milieu]] ou [[fin]].')
  write('un/01.md', '---\nid: milieu\n---\nRetour au [[debut]].')
  write('deux/fins/Été.md', '---\r\nid: fin\r\n---\r\nFin.')
  return { write, build: () => assemble(dir) }
}

test('mélange reproductible, départ en tête, sous-dossiers, cycles et liens entre actes', t => {
  const { build } = fixture(t)
  const { graph, markdown } = build()
  assert.equal(markdown, build().markdown)
  assert.deepEqual(graph.nodes.map(p => p.id), ['debut', 'milieu', 'fin'])
  assert.deepEqual(graph.edges, [['debut', 'milieu'], ['debut', 'fin'], ['milieu', 'debut']])
  assert.deepEqual(graph.unreachable, [])
  assert.ok(markdown.includes('\\renvoi{fin}'))
  assert.ok(!markdown.includes('[['))
  assert.equal(markdown.match(/\\begin\{blocpassage\}/g).length, graph.nodes.length)
  assert.equal(markdown.match(/\\end\{blocpassage\}/g).length, graph.nodes.length)
})

test('les paragraphes isolés sont signalés sans bloquer la rédaction', t => {
  const { write, build } = fixture(t)
  write('deux/03.md', '---\nid: secret\n---\nVoir [[secret]].')
  assert.deepEqual(build().graph.unreachable, ['secret'])
})

for (const [label, path, text, error] of [
  ['doublon', 'deux/01.md', '---\nid: milieu\n---\nTexte.', /en double/],
  ['mauvais départ', 'livre.yaml', 'start: fin\nacts: [un, deux]', /départ/],
  ['lien cassé', 'un/01.md', '---\nid: milieu\n---\n[[absent]]', /renvoi inconnu.*absent/],
  ['lien cassé en introduction', 'introduction.md', '[[absent]]', /renvoi inconnu/],
  ['lien non terminé', 'introduction.md', '[[debut]', /non fermé/],
  ['identifiant invalide', 'deux/01.md', '---\nid: un deux\n---\nTexte.', /id absent ou invalide/],
  ['paragraphe vide', 'deux/01.md', '---\nid: vide\n---\n', /texte vide/],
]) {
  test(label, t => {
    const { write, build } = fixture(t)
    write(path, text)
    assert.throws(build, error)
  })
}

test('les numéros imprimés suivent les pages après recomposition', t => {
  const { graph } = fixture(t).build()
  assert.ok(graph.nodes.every(node => node.number === null))
  numberPassages(graph, String.raw`
\newlabel{p:debut}{{p003-§01}{3}{Titre}{passage.debut}{}}
\newlabel{p:milieu}{{p003-§02}{3}{Titre}{passage.milieu}{}}
\newlabel{p:fin}{{p014-§01}{14}{Titre}{passage.fin}{}}`)
  assert.deepEqual(graph.nodes.map(node => node.number), ['p003-§01', 'p003-§02', 'p014-§01'])
  numberPassages(graph, String.raw`
\newlabel{p:debut}{{p003-§01}{3}{}{}{}}
\newlabel{p:milieu}{{p004-§01}{4}{}{}{}}
\newlabel{p:fin}{{p105-§01}{105}{}{}{}}`)
  assert.deepEqual(graph.nodes.map(node => node.number), ['p003-§01', 'p004-§01', 'p105-§01'])
})

test('la compilation rejette les étiquettes absentes ou décalées', t => {
  const { graph } = fixture(t).build()
  assert.throws(() => numberPassages(graph, ''), /absent du PDF/)
  for (const text of ['3', '3-1', '003-01', 'p003-01', '003-§01', 'p003-§02', 'p002-§01']) {
    assert.throws(() => numberPassages(graph, `\\newlabel{p:debut}{{${text}}{3}{}{}{}}`), /numéro incorrect/)
  }
})
