import { references } from '../src/renvois.js'
import { choiceBlocks, choiceMarkdown } from '../src/choix.js'

// Encadrer la sélection, ou insérer un choix vide avec le curseur à l'intérieur.
// Depuis un choix, le même bouton permet d'enchaîner avec le suivant.
function insertChoice(value, from, to) {
  const inside = choiceBlocks(value).blocks.find(b => b.from <= from && from < b.to)
  if (inside && from === to) from = to = inside.to
  else if (inside && to <= inside.to) {
    const text = value.slice(inside.start, inside.end).replace(/\n$/, '')
    return { from: inside.from, to: inside.to, text, select: [inside.from, inside.from + text.length] }
  }
  const before = value.slice(0, from), after = value.slice(to)
  const left = !before || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n'
  const right = !after || after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n'
  const opening = left + '::: choix\n'
  const content = value.slice(from, to).replace(/\n$/, '')
  const start = from + opening.length
  return { from, to, text: opening + content + '\n:::' + right, select: [start, start + content.length] }
}

// Calculer la zone à remplacer sans réécrire les lignes voisines.
export function formatting(value, start, end, mark) {
  if (mark === 'choix') return insertChoice(value, start, end)
  if (mark === '*' || mark === '**') {
    const n = mark.length
    // Un double-clic peut inclure le blanc qui suit le mot. Dans les balises
    // Markdown, ce blanc empêcherait la mise en forme.
    const raw = value.slice(start, end)
    const selected = raw.trim()
    if (selected) {
      start += raw.indexOf(selected)
      end = start + selected.length
    }
    const wraps = count => start >= count && value.slice(start - count, start) === '*'.repeat(count)
      && value.slice(end, end + count) === '*'.repeat(count)
    if (selected && (n === 2 ? wraps(2) : wraps(1) && (!wraps(2) || wraps(3))))
      return { from: start - n, to: end + n, text: selected, select: [start - n, end - n] }
    const label = selected || (n === 2 ? 'gras' : 'italique')
    return { from: start, to: end, text: mark + label + mark, select: [start + n, start + n + label.length] }
  }

  const from = value.slice(0, start).lastIndexOf('\n') + 1
  const stop = end > start && value[end - 1] === '\n' ? end - 1 : end
  const next = value.indexOf('\n', stop)
  const to = next < 0 ? value.length : next
  const lines = value.slice(from, to).split('\n')
  const remove = lines.some(Boolean) && lines.every(line => !line || line.startsWith(mark))
  const text = lines.map(line => {
    if (!line && lines.length > 1) return ''
    return remove ? line.slice(mark.length) : mark + line
  }).join('\n')
  return { from, to, text, select: [start === end ? from + text.length : from, from + text.length] }
}

export function referenceQuery(value, cursor) {
  const from = value.lastIndexOf('[[', cursor - 2)
  if (from < 0 || from + 2 > cursor) return
  const query = value.slice(from + 2, cursor)
  if (/[\[\]\n]/.test(query)) return
  const suffix = value.slice(cursor).match(/^[^\[\]\n]*\]\]/)?.[0] ?? ''
  return { from, to: cursor + suffix.length, query }
}

// Lecture locale, sans requête externe ni interprétation du HTML du manuscrit.
// Seuls des identifiants validés sont injectés dans les boutons de navigation.
export function createRenderer(markdownit) {
  const md = markdownit({ html: false, breaks: true }).disable(['link', 'image', 'autolink', 'reference'])
  md.renderer.rules.text = (tokens, index) => {
    const safe = md.utils.escapeHtml(tokens[index].content)
    return references(safe, id => '<button class="destination" data-id="' + id + '">' + id + '</button>').text
  }
  return value => md.render(choiceMarkdown(value))
}
