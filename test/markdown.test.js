import test from 'node:test'
import assert from 'node:assert/strict'
import markdownit from 'markdown-it'
import { createRenderer, formatting, referenceQuery } from '../editeur/markdown.js'
import { references } from '../src/renvois.js'

test('formater et défaire le gras, la liste et la citation sans toucher au reste', () => {
  const text = 'Avant\nLire\nChoisir\nAprès'
  function apply(value, start, end, mark) {
    const { from, to, text, select } = formatting(value, start, end, mark)
    return [value.slice(0, from) + text + value.slice(to), ...select]
  }
  const bold = apply(text, 6, 10, '**')
  assert.equal(bold[0], 'Avant\n**Lire**\nChoisir\nAprès')
  assert.deepEqual(apply(...bold, '**'), [text, 6, 10])
  assert.equal(apply('Lire la suite', 0, 5, '**')[0], '**Lire** la suite')
  const both = apply(...bold, '*')
  assert.equal(both[0], 'Avant\n***Lire***\nChoisir\nAprès')
  assert.deepEqual(apply(...both, '*'), bold)
  for (const mark of ['- ', '> ']) {
    const list = apply(text, 6, 19, mark)
    assert.equal(list[0], 'Avant\n' + mark + 'Lire\n' + mark + 'Choisir\nAprès')
    assert.equal(apply(...list, mark)[0], text)
  }
  assert.deepEqual(apply('', 0, 0, '*'), ['*italique*', 1, 9])
})

test('proposer une destination au curseur sans écraser la suite de la phrase', () => {
  assert.deepEqual(referenceQuery('Au [[', 5), { from: 3, to: 5, query: '' })
  assert.deepEqual(referenceQuery('Au [[port]].', 7), { from: 3, to: 11, query: 'po' })
  assert.deepEqual(referenceQuery('[[a]] [[Le port', 15), { from: 6, to: 15, query: 'Le port' })
  assert.equal(referenceQuery('[[a]]', 5), undefined)
  assert.equal(referenceQuery('[[a\nb', 5), undefined)
  assert.equal(referenceQuery('[[a]]', 0), undefined)
})

test('rendre chaque occurrence et conserver les destinations valides après une erreur', () => {
  const body = '[[abc]] [[a b]] [[abc]] [[0_5-a]]'
  const result = references(body, id => '(' + id + ')')
  assert.deepEqual(result.targets, ['abc', '0_5-a'])
  assert.equal(result.text, '(abc) [[a b]] (abc) (0_5-a)')
  assert.equal(result.error.index, 8)
  assert.deepEqual(references('[[\n[[suite]]').targets, ['suite'])
})

test('afficher les choix, les citations et les renvois sans activer de HTML ni de contenu distant', () => {
  const render = createRenderer(markdownit)
  const html = render('> *Lire* [[ici]]\n\n- **Voir** [[ici]]\n- ou [[autre_1]].')
  assert.match(html, /<blockquote>/)
  assert.match(html, /<em>Lire<\/em>/)
  assert.match(html, /<li><strong>Voir<\/strong>/)
  assert.equal(html.match(/data-id="ici"/g).length, 2)
  assert.match(html, /data-id="autre_1"/)
  const escaped = render('<script>test</script> ![photo](https://example.org/a) [[" onclick="a]]')
  assert.doesNotMatch(escaped, /<(?:script|img|button|a)\b/)
  assert.match(escaped, /&lt;script&gt;/)
})
