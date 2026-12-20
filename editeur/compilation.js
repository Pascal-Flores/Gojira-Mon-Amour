import { execFile, fork } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { readBook } from './manuscrit.js'

const run = promisify(execFile)
const files = { poche: 'gojira-mon-amour', livret: 'gojira-mon-amour-livret' }
const stages = ['check', 'pandoc', 'pocket', 'booklet']
const buildInputs = [
  'src/build.js', 'src/livre.js', 'src/renvois.js', 'src/choix.js', 'latex/livre.tex', 'latex/gojira-mon-amour-livret.tex',
  'latex/fonts/EBGaramond12-Regular.otf', 'latex/fonts/EBGaramond12-Italic.otf',
  'latex/fonts/EBGaramond08-Regular.otf'
]

function fingerprint(root, project) {
  const hash = createHash('sha256').update(readBook(root).version)
  for (const name of buildInputs) hash.update(readFileSync(join(project, name)))
  return hash.digest('hex')
}

// LaTeX peut tronquer les PDF de dist avant d'échouer. Ne publier la nouvelle
// paire qu'une fois les deux PDF et leurs renvois vérifiés.
function snapshots(dist) {
  const cache = join(dist, 'apercu')
  const manifest = join(cache, 'derniere.json')
  const path = (id, format) => join(cache, id + '-' + format + '.pdf')
  let last
  try {
    const meta = JSON.parse(readFileSync(manifest, 'utf8'))
    if (/^[0-9a-f-]{36}$/.test(meta.id) && Object.keys(files).every(k => existsSync(path(meta.id, k)))) last = meta
  } catch { /* Premier lancement ou cache à reconstruire. */ }

  function publish(version, log) {
    const graph = JSON.parse(readFileSync(join(dist, 'graph.json'), 'utf8'))
    const passages = Object.fromEntries(graph.nodes.map(n => [n.id, n.number]))
    const id = randomUUID(), pages = {}
    mkdirSync(cache, { recursive: true })
    const tmp = join(cache, id + '.tmp')
    try {
      for (const [format, name] of Object.entries(files)) {
        const pdf = readFileSync(join(dist, name + '.pdf'))
        const aux = readFileSync(join(dist, name + '.aux'), 'utf8')
        pages[format] = Number(aux.match(/@abspage@last\{(\d+)\}/)?.[1])
        if (pdf.toString('ascii', 0, 5) !== '%PDF-' || !pdf.subarray(-1024).includes('%%EOF') || !pages[format])
          throw new Error('Document incomplet après la compilation.')
        writeFileSync(path(id, format), pdf)
      }
      const meta = { id, version, date: Date.now(), pages, passages, log }
      writeFileSync(tmp, JSON.stringify(meta))
      renameSync(tmp, manifest)
      const previous = last
      last = meta
      if (previous) for (const k of Object.keys(files)) {
        try { rmSync(path(previous.id, k), { force: true }) } catch { /* PDF ouvert sous Windows */ }
      }
    } catch (error) {
      for (const k of Object.keys(files)) rmSync(path(id, k), { force: true })
      rmSync(tmp, { force: true })
      throw error
    }
  }
  return {
    get last() {
      if (last && !Object.keys(files).every(k => existsSync(path(last.id, k)))) last = undefined
      return last
    },
    publish, path
  }
}

export function previewService(root) {
  const project = resolve(root, '../..')
  const dist = join(project, 'dist')
  const cache = snapshots(dist)
  let job = { status: 'idle', log: '' }

  function state() {
    const { log, ...last } = cache.last ?? {}
    return { ...job, last: last.id ? last : null }
  }

  function fail(error) {
    job.status = 'failed'
    job.error = error.message || 'Échec de la compilation.'
  }

  function start(force = false) {
    if (job.status === 'running') return state()
    job = { status: 'running', stage: 'check', log: '' }
    try {
      const version = fingerprint(root, project)
      if (!force && version === cache.last?.version) {
        job = { status: 'success', log: cache.last.log }
        return state()
      }
      const child = fork(join(project, 'src/build.js'), ['booklet', ...(force ? ['--force'] : [])], {
        cwd: project, execArgv: [], stdio: ['ignore', 'pipe', 'pipe', 'ipc']
      })
      let errorMessage
      const append = chunk => { job.log = (job.log + chunk).slice(-32000) }
      for (const output of [child.stdout, child.stderr]) {
        output.setEncoding('utf8')
        output.on('data', append)
      }
      child.on('message', msg => {
        if (stages.includes(msg.stage)) job.stage = msg.stage
        if (msg.error) errorMessage = msg.error
        if (msg.passage) job.passage = msg.passage
      })
      child.on('error', err => { errorMessage = err.message })
      child.once('close', code => {
        try {
          if (code !== 0) {
            if (job.stage === 'pocket' || job.stage === 'booklet') {
              const name = job.stage === 'pocket' ? files.poche : files.livret
              const log = join(dist, name + '.log')
              if (existsSync(log)) append('\n' + readFileSync(log, 'utf8').slice(-4000))
            }
            if (errorMessage?.startsWith('Command failed:')) errorMessage = 'Consulte le journal pour le détail de l’erreur.'
            throw new Error(errorMessage || 'Le processus de compilation a été interrompu.')
          }
          if (fingerprint(root, project) !== version)
            throw new Error('Le manuscrit a changé pendant la compilation. Relance-la pour voir la dernière version.')
          cache.publish(version, job.log)
          job.status = 'success'
        } catch (error) { fail(error) }
      })
    } catch (error) { fail(error) }
    return state()
  }

  // Seuls les deux formats publiés sont accessibles. Les navigateurs sans
  // lecteur PDF intégré peuvent demander une page à la fois à Poppler.
  async function serve(url, res) {
    const match = url.match(/^\/pdf\/(poche|livret)(?:\.pdf|\/(\d{1,5})\.png)$/)
    if (!match || !cache.last) return res.writeHead(404).end()
    const [, format, page] = match
    const path = cache.path(cache.last.id, format)
    if (page) {
      if (+page < 1 || +page > cache.last.pages[format]) return res.writeHead(404).end()
      const { stdout } = await run('pdftocairo', ['-png', '-singlefile', '-scale-to', '1650',
        '-f', page, '-l', page, path, '-'], { encoding: 'buffer', timeout: 15000, maxBuffer: 12000000 })
      return res.writeHead(200, { 'Content-Type': 'image/png' }).end(stdout)
    }
    const pdf = readFileSync(path)
    res.writeHead(200, {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'inline; filename="' + files[format] + '.pdf"',
      'Content-Length': pdf.length,
      'Content-Security-Policy': "frame-ancestors 'self'"
    }).end(pdf)
  }
  return { state, start, serve }
}
