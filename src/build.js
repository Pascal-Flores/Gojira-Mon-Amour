import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { parse } from 'node:path'
import { assemble, numberPassages } from './livre.js'

const name = 'gojira-mon-amour'
const source = 'livre/fr'

function run(program, args) {
  try {
    execFileSync(program, args, { stdio: 'inherit' })
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error(`${program} introuvable. Voir les prérequis du README.`)
    throw error
  }
}

function report(stage) {
  // Le serveur peut suivre les étapes sans analyser le texte des outils.
  process.send?.({ stage })
}

function compile(file) {
  const force = process.argv.includes('--force') ? ['-g'] : []
  run('latexmk', [...force, '-xelatex', '-silent', '-interaction=nonstopmode', '-halt-on-error', '-file-line-error',
    '-outdir=dist', file])
  const log = readFileSync(`dist/${parse(file).name}.log`, 'utf8')
  if (/undefined references|multiply defined|Missing character:/.test(log))
    throw new Error(`${file} — référence non résolue, étiquette en double ou caractère manquant`)
}

function build(target) {
  report('check')
  const { graph, markdown } = assemble(source)
  console.log(`${graph.nodes.length} paragraphes, ${graph.edges.length} liens entre paragraphes.`)
  if (graph.unreachable.length) console.warn('Paragraphes inaccessibles :', graph.unreachable.join(', '))
  if (target === 'check') return

  mkdirSync('dist', { recursive: true })
  const writeGraph = () => writeFileSync('dist/graph.json', JSON.stringify(graph, null, 2) + '\n')
  writeGraph()
  if (target === 'graph') return

  const base = `dist/${name}`
  writeFileSync(base + '.md', markdown)
  if (target === 'md') return

  report('pandoc')
  // Pandoc distingue les retours du texte des séparateurs de blocs, des
  // listes et du code. Seul le fichier LaTeX reçoit les commandes de saut.
  const reader = 'markdown+raw_attribute+hard_line_breaks+lists_without_preceding_blankline'
  run('pandoc', [base + '.md', '--from=' + reader, '--to=latex', '--standalone',
    '--include-in-header=latex/livre.tex', '-o', base + '.tex'])
  if (target === 'tex') return

  report('pocket')
  compile(base + '.tex')
  numberPassages(graph, readFileSync(base + '.aux', 'utf8'))
  writeGraph()
  console.log(`Livre de poche (110 × 180 mm) → ${base}.pdf`)
  if (target === 'booklet') {
    report('booklet')
    compile(`latex/${name}-livret.tex`)
    console.log(`Livret A4 → ${base}-livret.pdf`)
  }
}

try {
  build(process.argv[2] ?? 'pdf')
} catch (error) {
  process.send?.({ error: error.message, passage: error.passage })
  console.error(error.message)
  process.exitCode = 1
}
