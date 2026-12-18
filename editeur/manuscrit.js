import { createHash, randomUUID } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import yaml from 'js-yaml'
import { files, sourceParagraph, validId } from '../src/livre.js'
import { displayTitle, joinText, links, splitText, statuses } from './modele.js'

function check(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), { status })
}

function directory(root, name) {
  check(typeof name === 'string' && validId.test(name), 'Nom d’acte invalide.')
  const dir = join(root, name)
  if (existsSync(dir)) check(lstatSync(dir).isDirectory(), 'Dossier non valide.')
  return dir
}

function scan(root) {
  const config = readFileSync(join(root, 'livre.yaml'), 'utf8')
  const intro = readFileSync(join(root, 'introduction.md'), 'utf8')
  const { acts, start, title } = yaml.load(config)
  const hash = createHash('sha256').update(config).update(intro)
  const records = new Map()
  for (const act of acts) {
    const dir = directory(root, act)
    if (!existsSync(dir)) continue
    for (const path of files(dir)) {
      const raw = readFileSync(path, 'utf8')
      hash.update(JSON.stringify([path, raw]))
      const { meta, content } = sourceParagraph(raw, path)
      const id = meta.id
      check(!records.has(id), 'Identifiant en double « ' + id + ' ».')
      const data = {
        id, act, title: String(meta.title || displayTitle(id)),
        summary: String(meta.summary ?? ''),
        status: Object.hasOwn(statuses, meta.status) ? meta.status : (content ? 'draft' : 'idea'),
        ...splitText(content)
      }
      records.set(id, { path, raw, meta, content, data })
    }
  }
  check(records.has(start), 'Le paragraphe de départ est absent.')
  const book = { title, start, acts, version: hash.digest('hex'), nodes: [...records.values()].map(r => r.data) }
  return { records, book, intro }
}

export function readBook(root) {
  return scan(root).book
}

function validate(p, book) {
  const id = p?.id
  check(typeof id === 'string' && validId.test(id) && id.length <= 180, 'Identifiant non valide.')
  check(book.acts.includes(p.act), 'Acte inconnu.')
  check(id !== book.start || p.act === book.acts[0], 'Le départ doit rester dans le premier acte.')
  check(typeof p.title === 'string' && p.title.trim() && !/[\r\n]/.test(p.title), 'Ajoute un titre.')
  check(typeof p.summary === 'string' && typeof p.body === 'string', 'Texte invalide.')
  check(typeof p.status === 'string' && Object.hasOwn(statuses, p.status), 'État inconnu.')
  check(Array.isArray(p.choices), 'Liste de choix invalide.')
  for (const c of p.choices) {
    check(typeof c?.label === 'string' && !/[\r\n]|\[\[/.test(c.label), 'Libellé de choix invalide.')
    check(typeof c.to === 'string' && validId.test(c.to), 'Choisis une destination.')
    check(/^[.!?…]?$/.test(c.suffix ?? ''), 'Ponctuation invalide.')
  }
}

function serialize(previous, p) {
  const { id, title, status, summary } = p
  const meta = { ...previous?.meta, id, title: title.trim(), status, summary: summary.trim() }
  const content = previous && joinText(previous.data) === joinText(p) ? previous.content : joinText(p)
  const result = '---\n' + yaml.dump(meta, { lineWidth: -1 }) + '---\n' + (content ? '\n' + content + '\n' : '')
  return previous?.raw.includes('\r\n') ? result.replaceAll('\n', '\r\n') : result
}

// Une écriture prépare toutes ses destinations avant de modifier le manuscrit.
// Le navigateur ne fournit jamais un chemin de fichier.
function commit(changes) {
  const temps = [], undo = []
  try {
    for (const c of changes) {
      mkdirSync(dirname(c.path), { recursive: true })
      const tmp = join(dirname(c.path), '.' + randomUUID() + '.tmp')
      writeFileSync(tmp, c.raw, { flag: 'wx' })
      temps.push(tmp)
    }
    for (const [i, c] of changes.entries()) {
      if (c.old) check(readFileSync(c.old.path, 'utf8') === c.old.raw, 'Le texte a changé sur le disque.', 409)
      if (c.old?.path !== c.path) check(!existsSync(c.path), 'Ce nom est déjà pris.', 409)
      renameSync(temps[i], c.path)
      undo.push(() => c.old?.path === c.path ? writeFileSync(c.path, c.old.raw) : unlinkSync(c.path))
      if (c.old && c.old.path !== c.path) {
        unlinkSync(c.old.path)
        undo.push(() => writeFileSync(c.old.path, c.old.raw, { flag: 'wx' }))
      }
    }
  } catch (error) {
    for (const revert of undo.reverse()) revert()
    throw error
  } finally {
    for (const tmp of temps) if (existsSync(tmp)) unlinkSync(tmp)
  }
}

export function updateBook(root, request) {
  const { records, book, intro } = scan(root)
  check(request?.version === book.version, 'Le manuscrit a changé ailleurs. Copie tes modifications puis recharge la page.', 409)
  if (request.archive) {
    const id = request.archive, record = records.get(id)
    check(record && id !== book.start, 'Impossible de retirer ce paragraphe.')
    check(!intro.includes('[[' + id + ']]') && !book.nodes.some(p => p.id !== id && links(p).includes(id)),
      'Retire d’abord les choix qui mènent à ce paragraphe.')
    const trash = directory(root, 'archives')
    check(!book.acts.includes('archives'), 'Dossier d’archives indisponible.')
    mkdirSync(trash, { recursive: true })
    renameSync(record.path, join(trash, randomUUID() + '-' + basename(record.path)))
  } else {
    const { node, create = [] } = request
    validate(node, book)
    check(Array.isArray(create), 'Création invalide.')
    const changes = []
    const ids = new Set()
    for (const p of [...create, node]) {
      validate(p, book)
      const old = records.get(p.id)
      check(!ids.has(p.id) && (!old || (p === node && !request.isNew)), 'Ce paragraphe existe déjà.', 409)
      ids.add(p.id)
      const path = old?.data.act === p.act ? old.path : join(directory(root, p.act), p.id + '.md')
      changes.push({ old, path, raw: serialize(old, p) })
    }
    commit(changes)
  }
  return readBook(root)
}
