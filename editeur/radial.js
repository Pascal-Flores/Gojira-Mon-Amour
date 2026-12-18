import { displayTitle, links } from './modele.js'

const turn = Math.PI * 2
export const width = 228, height = 130

// La première rencontre fixe la couronne du passage. Les raccourcis vers
// une couronne déjà franchie ouvrent toujours le paragraphe d'origine.
export function layout(book) {
  const originals = new Map(book.nodes.map(node => [node.id, node]))
  const cards = new Map(), edges = []
  function add(node, depth, extra = {}) {
    const card = { node, depth, children: [], ...extra }
    cards.set(node.id, card)
    return card
  }
  const start = add(originals.get(book.start), 0)
  const queue = [start]
  const shortcuts = []
  function walk() {
    while (queue.length) {
      const parent = queue.shift()
      for (const id of links(parent.node)) {
        let target = cards.get(id)
        if (!target) {
          const missing = !originals.has(id)
          const node = originals.get(id) || { id, title: displayTitle(id), act: parent.node.act }
          target = add(node, parent.depth + 1, { missing, detached: parent.detached })
          parent.children.push(target)
          if (!missing) queue.push(target)
        } else if (target.depth <= parent.depth) {
          target = { node: target.node, depth: parent.depth + 1, alias: true, children: [], missing: target.missing }
          shortcuts.push(target)
          parent.children.push(target)
        }
        edges.push([parent, target])
      }
    }
  }
  walk()
  // Les scènes préparées en amont restent accessibles sans inventer de lien.
  const inbound = new Set(book.nodes.flatMap(links))
  const rest = book.nodes.filter(n => !cards.has(n.id)).sort((a,b) => Number(inbound.has(a.id)) - Number(inbound.has(b.id)))
  for (const node of rest) {
    if (cards.has(node.id)) continue
    const independent = add(node, 1, { detached: true })
    start.children.push(independent)
    queue.push(independent)
    walk()
  }
  const all = [...cards.values(), ...shortcuts]
  const levels = []
  function count(card) {
    const row = levels[card.depth] ??= []
    row.push(card)
    card.weight = Math.max(1, card.children.reduce((sum, child) => sum + count(child), 0))
    return card.weight
  }
  count(start)
  function distribute(card, from, arc) {
    card.angle = from + arc / 2
    for (const child of card.children) {
      const part = arc * child.weight / card.weight
      distribute(child, from, part)
      from += part
    }
  }
  distribute(start, -Math.PI / 2, turn)
  const radii = [0]
  for (const [depth, row] of levels.entries()) {
    if (depth) {
      let r = radii.at(-1) + Math.hypot(width, height) + 32
      // Les diagonales des cartes ne doivent pas se recouvrir, même
      // lorsque toute une branche se concentre dans un secteur étroit.
      if (row.length > 1) {
        for (let i = 0; i < row.length; ++i) {
          const next = row[(i + 1) % row.length]
          const delta = Math.abs(next.angle - row[i].angle)
          r = Math.max(r, (Math.hypot(width, height) + 26) / (2 * Math.sin(delta / 2)))
        }
      }
      radii.push(r)
    }
    for (const card of row) {
      // Décaler les deux axes d'un petit graphe pour en distinguer les branches.
      if (start.weight === 2) card.angle += depth === 1 ? -0.84 : 0.16
      card.radius = radii[depth]
      card.x = Math.cos(card.angle) * card.radius
      card.y = Math.sin(card.angle) * card.radius
    }
  }
  return { cards: all, edges, radii }
}

export function linkPath(a, b) {
  if (a.depth === 0) return `M0 0 L${b.x} ${b.y}`
  const mid = (a.radius + b.radius) / 2
  const x1 = Math.cos(a.angle) * mid, y1 = Math.sin(a.angle) * mid
  const x2 = Math.cos(b.angle) * mid, y2 = Math.sin(b.angle) * mid
  const delta = b.angle - a.angle
  if (Math.abs(delta) < 1.4 && (a.radius + b.radius) * (1 - Math.cos(delta / 2)) < 140) {
    return `M${a.x} ${a.y} C${x1} ${y1} ${x2} ${y2} ${b.x} ${b.y}`
  }
  return `M${a.x} ${a.y} L${x1} ${y1} A${mid} ${mid} 0 0 ${Math.sin(delta) > 0 ? 1 : 0} ${x2} ${y2} L${b.x} ${b.y}`
}
