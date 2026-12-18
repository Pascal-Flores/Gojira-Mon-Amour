const $ = id => document.getElementById(id)
const dialog = $('preview')
const labels = { check: 'Vérification du manuscrit', pandoc: 'Conversion avec Pandoc',
  pocket: 'Mise en page du livre', booklet: 'Imposition du livret A4' }
let format, passage, last, page, job, timer, generation = 0
let nodes, edit

function logPanel(open) {
  $('buildLog').hidden = !open
  $('toggleLog').setAttribute('aria-expanded', open)
}

function message(title, details) {
  $('document').hidden = $('pageNav').hidden = true
  $('pdfEmpty').hidden = false
  $('pdfEmpty').querySelector('h2').textContent = title
  $('pdfEmpty').querySelector('p').textContent = details
}

function showPage(n) {
  const count = last.pages[format]
  page = Math.max(1, Math.min(count, Math.trunc(n) || 1))
  const path = '/pdf/' + format
  const destination = path + '.pdf#page=' + page + '&view=Fit'
  $('openPdf').href = destination
  $('downloadPdf').href = path + '.pdf'
  $('pdfEmpty').hidden = true
  const viewer = $('document')
  viewer.hidden = false
  if (navigator.pdfViewerEnabled) {
    // Laisser au navigateur la sélection du texte, les liens et l'impression.
    const frame = document.createElement('iframe')
    frame.title = format === 'poche' ? 'Livre de poche' : 'Livret A4'
    frame.src = destination
    viewer.replaceChildren(frame)
    return
  }
  $('pageNav').hidden = false
  $('pageNumber').value = page
  $('pageNumber').max = $('pageTotal').textContent = count
  $('previousPage').disabled = page <= 1
  $('nextPage').disabled = page >= count
  const image = new Image()
  image.alt = 'Page ' + page + ' sur ' + count
  image.onerror = () => {
    if (viewer.contains(image)) message('Aperçu indisponible', 'Ouvre le PDF dans un nouvel onglet ou télécharge-le. Le mode page par page nécessite pdftocairo.')
  }
  image.src = path + '/' + page + '.png'
  image.onclick = () => image.classList.toggle('enlarged')
  viewer.replaceChildren(image)
  viewer.scrollTop = viewer.scrollLeft = 0
}

function showDocument() {
  const ref = last?.passages[passage]
  const number = ref?.match(/^p(\d+)/)?.[1]
  showPage(format === 'poche' && number ? Number(number) : 1)
}

function display() {
  const running = job.status === 'running', failed = job.status === 'failed'
  const changed = last?.id !== job.last?.id
  last = job.last
  $('rebuild').disabled = running
  $('buildBar').dataset.state = job.status
  const problem = failed && nodes?.get(job.passage)
  $('fixText').hidden = !problem
  const error = problem ? '« ' + problem.title + ' » — ' + job.error.split(' — ').at(-1) : job.error
  $('buildMessage').textContent = running
    ? labels[job.stage] + '…' + (last ? ' · Version précédente affichée' : '')
    : failed ? 'Échec · ' + error + (last ? ' · Dernier PDF réussi affiché' : '')
    : 'PDF à jour · ' + last.pages[format] + (format === 'poche' ? ' pages' : ' faces A4') +
      ' · ' + new Date(last.date).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
  const current = Object.keys(labels).indexOf(job.stage)
  $('buildLog').querySelectorAll('li').forEach((el, i) => {
    el.dataset.step = job.status === 'success' || i < current ? 'ok' : i === current ? job.status : 'waiting'
  })
  const output = $('output')
  const follow = output.scrollHeight - output.clientHeight - output.scrollTop < 25
  output.textContent = job.log || job.error || 'Démarrage…'
  if (follow || failed) output.scrollTop = output.scrollHeight
  for (const id of ['downloadPdf', 'openPdf']) {
    if (!last) $(id).removeAttribute('href')
  }
  if (last && changed) showDocument()
  if (!last) {
    if (failed) message('Compilation interrompue', 'Corrige le problème indiqué puis relance la compilation.')
    else message('Préparation du livre', 'Tu peux retourner écrire pendant la compilation.')
  }
  if (failed) logPanel(true)
}

// Une seule compilation côté serveur. Fermer puis rouvrir l’aperçu permet
// de la rejoindre sans laisser deux boucles de suivi dans le navigateur.
async function update(token, options) {
  try {
    const response = await fetch('/compilation', options)
    const result = await response.json()
    if (!response.ok) throw new Error(result.error)
    if (token !== generation) return
    job = result
    display()
    if (job.status === 'running') timer = setTimeout(() => update(token), 450)
  } catch (error) {
    if (token !== generation) return
    console.error(error)
    $('rebuild').disabled = false
    $('buildBar').dataset.state = 'failed'
    $('buildMessage').textContent = 'Suivi interrompu. Vérifie le serveur local puis réessaie.'
    if (!last) message('Connexion interrompue', 'Le serveur de l’éditeur doit rester ouvert.')
  }
}

function compile(force) {
  clearTimeout(timer)
  $('rebuild').disabled = true
  $('buildBar').dataset.state = 'running'
  $('buildMessage').textContent = 'Vérification du manuscrit…'
  update(++generation, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ force }) })
}

function selectFormat(next) {
  format = next
  for (const button of $('formats').children) button.setAttribute('aria-pressed', button.dataset.format === format)
  if (last) {
    showDocument()
    display()
  }
}

export function preview(id, index, openEditor) {
  nodes = index
  edit = openEditor
  passage = id
  last = job = null
  selectFormat('poche')
  logPanel(false)
  $('openPdf').removeAttribute('href')
  $('downloadPdf').removeAttribute('href')
  message('Préparation du livre', 'Vérification de la dernière compilation…')
  dialog.showModal()
  compile(false)
}

$('fixText').onclick = () => {
  dialog.close()
  edit(job.passage)
}
$('closePdf').onclick = () => dialog.close()
dialog.onclose = () => {
  if (dialog.open) return
  ++generation
  clearTimeout(timer)
  $('document').replaceChildren()
}
$('toggleLog').onclick = () => logPanel($('buildLog').hidden)
$('closeLog').onclick = () => logPanel(false)
$('rebuild').onclick = () => compile(true)
for (const button of $('formats').children) button.onclick = () => selectFormat(button.dataset.format)
$('pageNumber').onchange = e => showPage(+e.target.value)
$('pageNumber').onkeydown = e => { if (e.key === 'Enter') e.target.blur() }
$('previousPage').onclick = () => showPage(page - 1)
$('nextPage').onclick = () => showPage(page + 1)
dialog.onkeydown = e => {
  if ($('pageNav').hidden || e.target === $('pageNumber')) return
  if (e.key === 'ArrowRight') showPage(page + 1)
  if (e.key === 'ArrowLeft') showPage(page - 1)
}
