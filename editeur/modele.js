// Ce module est partagé entre le serveur et le navigateur.
export const statuses = { idea: 'Idée', draft: 'Brouillon', review: 'À relire', done: 'Terminé' }

export function newId(title, taken) {
  const stem = title.toLowerCase().replaceAll('œ', 'oe').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-')
    .slice(0, 60).replace(/^-|-$/g, '') || 'passage'
  let id = stem
  for (let i = 2; taken.has(id); i++) id = stem + '-' + i
  return id
}

export function displayTitle(id) {
  return id.replace(/[-_]+/g, ' ').replace(/^./, c => c.toUpperCase())
}

export function links(p) {
  const inline = Array.from(p.body.matchAll(/\[\[([a-zA-Z0-9_-]+)\]\]/g), m => m[1])
  return [...new Set([...inline, ...p.choices.map(c => c.to)])]
}

// Seule la liste finale de choix est structurée. Les listes ordinaires et
// renvois dans la prose restent exactement à leur place dans le texte.
export function splitText(content) {
  const lines = content.split('\n'), choices = []
  while (lines.length) {
    const m = lines.at(-1).match(/^[-*+]\s+([^\n]*?)\s*\[\[([a-zA-Z0-9_-]+)\]\]([.!?…]?)\s*$/)
    if (!m || m[1].includes('[[')) break
    choices.unshift({ label: m[1].trim(), to: m[2], suffix: m[3] })
    lines.pop()
  }
  if (choices.length && !lines.at(-1)?.trim()) {
    return { body: lines.join('\n').trimEnd(), choices }
  }
  // Transition finale sans puce. Isoler la dernière phrase si elle
  // prolonge le récit sur la même ligne, y compris avec des retours souples.
  const last = content.split('\n\n').at(-1)
  const split = [...last.matchAll(/[.?!…]\s+(?=[A-ZÀ-Þ])/g)].at(-1)
  const offset = split ? split.index + split[0].length : 0
  const one = last.slice(offset).match(/^([^\[\]]*?)\s*\[\[([a-zA-Z0-9_-]+)\]\]([.!?…]?)$/)
  if (one && !/^[-*+]\s/m.test(last)) {
    const body = content.slice(0, content.length - last.length + offset).trimEnd()
    const label = one[1].replace(/\s+/g, ' ').trim()
    return { body, choices: [{ label, to: one[2], suffix: one[3], plain: true }] }
  }
  return { body: content, choices: [] }
}

export function joinText({ body, choices }) {
  const list = choices.map(c => {
    const prefix = c.plain && choices.length === 1 ? '' : '- '
    return prefix + (c.label.trim() ? c.label.trim() + ' ' : '') + '[[' + c.to + ']]' + (c.suffix || '')
  })
  return [body.trim(), list.join('\n')].filter(Boolean).join('\n\n')
}
