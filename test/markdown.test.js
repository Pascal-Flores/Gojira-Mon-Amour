import test from 'node:test'
import assert from 'node:assert/strict'
import markdownit from 'markdown-it'
import { createRenderer, formatting, referenceQuery } from '../editeur/markdown.js'
import { references } from '../src/renvois.js'
import { choiceBlocks, choiceMarkdown } from '../src/choix.js'

test('encadrer plusieurs paragraphes, retirer le bloc et enchaîner un autre choix', () => {
  const content = 'Une ligne.\nUne autre.\n\nPuis [[suite]].'
  const block = '::: choix\n' + content + '\n:::'
  const value = 'Avant.\n\n' + content + '\n\nAprès.'
  function choose(value, from, to = from) {
    const change = formatting(value, from, to, 'choix')
    return [value.slice(0, change.from) + change.text + value.slice(change.to), ...change.select]
  }
  const first = choose(value, 8, 8 + content.length)
  assert.equal(first[0], 'Avant.\n\n' + block + '\n\nAprès.')
  assert.equal(first[0].slice(first[1], first[2]), content)
  assert.equal(choose(...first)[0], value)
  const [second, start, end] = choose(first[0], first[1])
  assert.equal(second, 'Avant.\n\n' + block + '\n\n::: choix\n\n:::\n\nAprès.')
  assert.equal(start, end)
  assert.equal(second.slice(start, start + 4), '\n:::')
  assert.deepEqual(choose('', 0), ['::: choix\n\n:::', 10, 10])
})

test('afficher les retours du récit et les listes sans exiger une ligne vide avant les choix', () => {
  const render = createRenderer(markdownit)
  const html = render('Début.\n— Une réponse.\n— La suite.\n\nAprès.\n- [[a]]\n- [[b]]')
  assert.match(html, /<p>Début\.<br>\n— Une réponse\.<br>\n— La suite\.<\/p>/)
  assert.match(html, /<p>Après\.<\/p>\n<ul>/)
  assert.equal(html.match(/<li>/g).length, 2)
  assert.equal(html.match(/<br>/g).length, 2)
})

test('une puce par bloc, avec sauts de ligne et paragraphes, puis retour au récit', () => {
  const render = createRenderer(markdownit)
  const first = '::: choix\n**Option A**\nUne précision.\n\nPuis [[a]].\n:::'
  const second = '::: choix\n*Option B*\n[[b]] ou [[c]].\n:::'
  const body = 'Récit.\n' + first + '\n' + second + '\nSuite du récit.'
  const html = render(body)
  assert.equal(html.match(/<li>/g).length, 2)
  assert.equal(html.match(/<br>/g).length, 2)
  assert.match(html, /<strong>Option A<\/strong><br>\nUne précision\.<\/p>\n<p>Puis /)
  assert.match(html, /<\/ul>\n<p>Suite du récit\.<\/p>/)
  assert.doesNotMatch(html, /:::/)
  assert.deepEqual(references(choiceMarkdown(body)).targets, ['a', 'b', 'c'])
  assert.equal(html.match(/data-id=/g).length, 3)
})

test('préserver les puces courtes et les marqueurs cités dans du code', () => {
  const value = '- **Lire** [[a]].\n- [[b]].\n\n~~~\n::: choix\nune ligne\n:::\n~~~'
  assert.equal(choiceMarkdown(value), value)
  assert.equal(choiceBlocks(value).error, undefined)
  const block = '::: choix\n\n> *Précision*\n\n- [[a]]\n- [[b]]\n\n:::'
  const html = createRenderer(markdownit)(block)
  assert.match(html, /<blockquote>/)
  assert.equal(html.match(/<ul>/g).length, 2)
  assert.equal(html.match(/data-id=/g).length, 2)
})

test('signaler les blocs incomplets à leur position dans le texte d’origine', () => {
  const start = 'Récit.\n\n::: choix\n'
  for (const [body, problem] of [[start, /non fermé/], [start + ':::', /vide/],
    [start + 'A\n::: choix\nB\n:::', /avant le suivant/]]) {
    const { error } = choiceBlocks(body)
    assert.equal(error.index, 8)
    assert.match(error.message, problem)
  }
})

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
