import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import yaml from 'js-yaml'

export const validId = /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/

export function* files(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) yield* files(path)
    else if (entry.isFile() && entry.name.endsWith('.md')) yield path
  }
}

function read(path) {
  return readFileSync(path, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim()
}

function parseBody(body, file) {
  if (!body) throw new Error(`${file} — texte vide`)
  const targets = new Set()
  const text = body.replace(/\[\[([^\[\]\n]*)\]\]/g, (_, target) => {
    if (!validId.test(target)) throw new Error(`${file} — renvoi invalide [[${target}]]`)
    targets.add(target)
    return '`\\renvoi{' + target + '}`{=latex}'
  })
  if (text.includes('[[')) throw new Error(`${file} — renvoi non fermé`)
  return { text, targets: [...targets] }
}

export function sourceParagraph(source, file) {
  const match = source.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim().match(/^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)([\s\S]*)$/)
  if (!match) throw new Error(`${file} — en-tête YAML manquant`)
  const meta = yaml.load(match[1], { filename: file }) ?? {}
  const { id } = meta
  if (typeof id !== 'string' || !validId.test(id)) throw new Error(`${file} — id absent ou invalide`)
  return { meta, content: match[2].trim() }
}

function paragraph(file) {
  const { meta, content } = sourceParagraph(readFileSync(file, 'utf8'), file)
  try {
    return { id: meta.id, file, ...parseBody(content, file) }
  } catch (error) {
    error.passage = meta.id
    throw error
  }
}

function rawLatex(command) {
  return '```{=latex}\n' + command + '\n```'
}

export function assemble(dir) {
  const config = join(dir, 'livre.yaml')
  const { acts, start, seed, ...metadata } = yaml.load(read(config), { filename: config })
  if (!Array.isArray(acts) || !acts.length || !acts.every(a => typeof a === 'string' && validId.test(a)))
    throw new Error(`${config} — liste d’actes invalide`)

  const introFile = join(dir, 'introduction.md')
  const intro = { file: introFile, ...parseBody(read(introFile), introFile) }
  const byId = new Map()
  const parts = acts.map((act, i) => {
    const passages = [...files(join(dir, act))].map(paragraph)
    if (!passages.length) throw new Error(`${act} — aucun paragraphe`)
    // Un tri par empreinte conserve l'ordre relatif lors d'un ajout.
    if (seed != null) {
      const key = p => createHash('sha256').update(`${seed}:${p.id}`).digest('hex')
      passages.sort((a, b) => key(a).localeCompare(key(b)))
    }
    const first = passages.findIndex(p => p.id === start)
    if (i === 0 && first === -1) throw new Error(`${config} — départ "${start}" absent du premier acte`)
    if (first > 0) passages.unshift(...passages.splice(first, 1))
    for (const p of passages) {
      if (byId.has(p.id)) throw new Error(`id en double "${p.id}" dans ${byId.get(p.id).file} et ${p.file}`)
      byId.set(p.id, p)
    }
    return passages
  })

  const edges = []
  for (const p of [intro, ...byId.values()]) {
    for (const target of p.targets) {
      if (!byId.has(target)) {
        const error = new Error(`${p.file} — renvoi inconnu [[${target}]]`)
        error.passage = p.id
        throw error
      }
      if (p.id) edges.push([p.id, target])
    }
  }

  const seen = new Set([start, ...intro.targets])
  for (const id of seen) {
    for (const next of byId.get(id).targets) seen.add(next)
  }
  const unreachable = [...byId.keys()].filter(id => !seen.has(id))
  const nodes = [...byId.values()].map(({ id, file }) => ({ id, file, number: null }))
  const graph = { start, nodes, edges, unreachable }

  const blocks = ['---\n' + yaml.dump(metadata) + '---', intro.text]
  parts.forEach((passages, index) => {
    blocks.push(`\\acte{${index + 1}}`)
    for (const p of passages) {
      // Garder le texte entre les deux blocs LaTeX pour que Pandoc traite le Markdown.
      blocks.push(rawLatex(`\\begin{blocpassage}{${p.id}}`), p.text, rawLatex('\\end{blocpassage}'))
    }
  })
  return { graph, markdown: blocks.join('\n\n') + '\n' }
}

// Les étiquettes de LaTeX associent chaque identifiant au numéro imprimé
// et à la page réelle de son ancre, une fois la pagination stabilisée.
export function numberPassages(graph, aux) {
  const labels = new Map()
  for (const [, id, number, page] of aux.matchAll(/^\\newlabel\{p:([^}]+)\}\{\{([^}]*)\}\{(\d+)\}/gm)) {
    labels.set(id, { number, page })
  }

  let previousPage
  let rank = 0
  for (const node of graph.nodes) {
    const label = labels.get(node.id)
    if (!label) throw new Error(`${node.file} — identifiant absent du PDF`)
    rank = label.page === previousPage ? rank + 1 : 1
    previousPage = label.page
    const expected = 'p' + label.page.padStart(3, '0') + '-§' + String(rank).padStart(2, '0')
    if (expected !== label.number || !/^p\d{3}-§\d{2}$/.test(expected)) {
      throw new Error(`${node.file} — numéro incorrect (${label.number}, attendu ${expected} au format pxxx-§yy)`)
    }
    node.number = label.number
  }
}
