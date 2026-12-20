// Les positions restent celles du texte saisi, y compris pour un brouillon.
// Les deux rendus utilisent la même conversion en liste Markdown.
export function choiceBlocks(source) {
  const blocks = []
  let open, fence, error
  for (const match of source.matchAll(/^ {0,3}(:::|~{3,}|\x60{3,})(.*)$/gm)) {
    const [line, marker, rest] = match
    if (fence) {
      if (marker.startsWith(fence) && !rest.trim()) fence = undefined
    } else if (marker !== ':::') {
      fence = marker
    } else if (/^[ \t]+choix[ \t]*$/.test(rest)) {
      if (open) {
        error = { index: open.from, message: 'ferme ce choix avec ::: avant le suivant' }
        break
      }
      open = { from: match.index, start: match.index + line.length + 1 }
    } else if (open && !rest.trim()) {
      const end = match.index
      if (!source.slice(open.start, end).trim())
        error ??= { index: open.from, message: 'choix vide' }
      blocks.push({ ...open, end, to: end + line.length })
      open = undefined
    }
  }
  if (open) error ??= { index: open.from, message: 'choix non fermé, ajoute ::: sur une ligne' }
  return { blocks, error }
}

function item(content) {
  const lines = content.replace(/^\s*\n/, '').replace(/\n\s*$/, '').split('\n')
  let fence
  return lines.map((line, i) => {
    const next = lines[i + 1]
    // Dans le choix, une entrée simple donne un saut de ligne Markdown.
    // Garder les lignes vides, les blocs de code et les sous-listes intacts.
    const marker = line.match(/^ {0,3}(~{3,}|\x60{3,})/)?.[1]
    if (fence) {
      if (marker?.startsWith(fence) && line.trim() === marker) fence = undefined
    } else if (marker) fence = marker
    else if (line.trim() && next?.trim() && !/^(?:\s*(?:[-+*]|\d+[.)])\s| {0,3}(?:~{3,}|\x60{3,}))/.test(next)
      && !/(?:\\|  )$/.test(line)) line += '  '
    return (i === 0 ? '- ' : line ? '  ' : '') + line
  }).join('\n')
}

export function choiceMarkdown(source, { blocks } = choiceBlocks(source)) {
  if (!blocks.length) return source
  let result = '', offset = 0
  for (const { from, start, end, to } of blocks) {
    result += source.slice(offset, from)
    if (result && !result.endsWith('\n\n')) result += '\n'
    result += item(source.slice(start, end))
    if (to < source.length && !source.startsWith('\n\n', to)) result += '\n'
    offset = to
  }
  return result + source.slice(offset)
}
