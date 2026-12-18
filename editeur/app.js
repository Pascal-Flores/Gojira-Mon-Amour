import { preview } from './apercu.js'
import { statuses, links, newId, displayTitle } from './modele.js'
import { layout, width, height, linkPath } from './radial.js'

const $ = id => document.getElementById(id)
const text = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const icon = name => `<svg aria-hidden="true"><use href="#${name}"/></svg>`
const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const actName = act => 'Acte ' + (['I', 'II', 'III'][book.acts.indexOf(act)] ?? book.acts.indexOf(act) + 1)
const shorten = str => str.replace(/\[\[.*?\]\]|[*_]/g, '').replace(/\s+/g,' ').trim()
const options = (pairs, selected) => pairs.map(([key, title]) =>
  `<option value="${text(key)}" ${key === selected ? 'selected' : ''}>${text(title)}</option>`).join('')
const actOptions = act => options(book.acts.map(a => [a, actName(a)]), act)
const area = $('viewport')
let book, nodes, drawing, statusFilter, selectedId, drag, noticeTimer
let zoom = 1, cx = 0, cy = 0

function notice(message) {
  $('notice').textContent = message
  $('notice').hidden = false
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => { $('notice').hidden = true }, 5000)
}

function ask(title, html, yes = 'Confirmer', allowCancel = true) {
  $('modalTitle').textContent = title
  $('modalBody').innerHTML = html
  $('yes').textContent = yes
  $('no').hidden = !allowCancel
  const dialog = $('dialog')
  dialog.returnValue = ''
  dialog.showModal()
  return new Promise(resolve => {
    dialog.onclose = () => resolve(dialog.returnValue === 'yes')
  })
}

async function request(payload) {
  const response = await fetch('/livre', payload ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...payload, version: book.version })
  } : {})
  const result = await response.json()
  if (!response.ok) throw new Error(result.error)
  book = result
  nodes = new Map(book.nodes.map(node => [node.id, node]))
}
function errorText(err) {
  console.error(err)
  return err instanceof TypeError ? 'Serveur indisponible. Vérifie le terminal puis réessaie.' : err.message
}

function transform() {
  $('world').style.transform = `translate(${cx}px,${cy}px) scale(${zoom})`
  $('scale').textContent = Math.round(100 * zoom) + ' %'
}

function fit() {
  if (!drawing) return
  const xs = drawing.cards.map(c => c.x), ys = drawing.cards.map(c => c.y)
  let minX = Math.min(...xs) - width / 2, maxX = Math.max(...xs) + width / 2
  let minY = Math.min(...ys) - height / 2, maxY = Math.max(...ys) + height / 2
  for (const path of $('edges').querySelectorAll('path')) {
    const box = path.getBBox()
    minX = Math.min(minX, box.x)
    maxX = Math.max(maxX, box.x + box.width)
    minY = Math.min(minY, box.y)
    maxY = Math.max(maxY, box.y + box.height)
  }
  zoom = Math.min(1.15, (area.clientWidth - 36) / (maxX - minX),
    (area.clientHeight - 38) / (maxY - minY))
  cx = (area.clientWidth - (minX + maxX) * zoom) / 2
  cy = (area.clientHeight - (minY + maxY) * zoom) / 2
  transform()
}

function zoomTo(value, x = area.clientWidth / 2, y = area.clientHeight / 2) {
  const next = Math.min(3, Math.max(.005, value))
  cx = x + (cx - x) * next / zoom
  cy = y + (cy - y) * next / zoom
  zoom = next
  transform()
}

function draw(reframe = false) {
  $('brand').querySelector('h1').textContent = book.title
  $('count').textContent = book.nodes.length + (book.nodes.length > 1 ? ' paragraphes' : ' paragraphe')
  const layoutNext = layout(book)
  // Lors d'une modification, garder sous les yeux le passage qu'on vient de quitter.
  if (!reframe && selectedId && drawing) {
    const find = g => g.cards.find(c => !c.alias && c.node.id === selectedId)
    const prev = find(drawing), next = find(layoutNext)
    if (prev && next) { cx += (prev.x - next.x) * zoom; cy += (prev.y - next.y) * zoom }
  }
  drawing = layoutNext
  const edgeLayer = $('edges')
  edgeLayer.innerHTML = drawing.radii.slice(1).map(r => `<circle r="${r}"/>`).join('')
    + drawing.edges.map(([a,b]) => `<path d="${linkPath(a,b)}"/>`).join('')
  for (const path of edgeLayer.querySelectorAll('path')) {
    const length = path.getTotalLength(), pos = length * .5
    const a = path.getPointAtLength(pos - 1), b = path.getPointAtLength(pos + 1)
    const angle = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI
    path.insertAdjacentHTML('afterend', `<polygon points="-5,-5 6,0 -5,5" transform="translate(${b.x} ${b.y}) rotate(${angle})"/>`)
  }
  $('cards').replaceChildren()
  for (const card of drawing.cards) {
    const n = card.node, el = document.createElement('button')
    const root = card.depth === 0
    const label = card.missing ? 'À créer' : card.alias ? 'Rejoint' : card.detached ? 'Isolé' : root ? 'Départ' : ''
    const excerpt = n.summary || shorten(n.body || '') || (card.missing ? 'Cliquer pour créer le passage' : 'À rédiger')
    el.className = 'card' + (root ? ' root' : '') + (card.alias ? ' alias' : '') +
      (card.missing ? ' missing' : '') + (card.detached ? ' detached' : '')
    el.dataset.id = n.id
    el.dataset.status = n.status || 'idea'
    el.classList.toggle('dim', !!statusFilter && n.status !== statusFilter)
    el.title = [n.title, statuses[n.status], excerpt].filter(Boolean).join(' · ')
    Object.assign(el.style, { left: card.x + 'px', top: card.y + 'px', width: width + 'px', height: height + 'px' })
    el.innerHTML = `<span class="eyebrow">${card.alias ? icon('ref') : ''}${label ? label + ' · ' : ''}${actName(n.act)}<span class="dot"></span></span>
      <span class="title">${text(n.title)}</span>${card.alias ? '' : '<span class="excerpt">' + text(excerpt) + '</span>'}`
    el.onclick = () => edit(n.id, n.act)
    el.onfocus = () => {
      if (!el.matches(':focus-visible')) return
      const x = card.x * zoom + cx, y = card.y * zoom + cy
      if (x < 100 || x > area.clientWidth - 100 || y < 70 || y > area.clientHeight - 70) {
        cx = area.clientWidth / 2 - card.x * zoom
        cy = area.clientHeight / 2 - card.y * zoom
        transform()
      }
    }
    $('cards').append(el)
  }
  if (reframe) fit()
  const focus = drawing.cards.find(c => !c.alias && c.node.id === selectedId) ?? drawing.cards[0]
  const closeUp = reframe && zoom < .55
  if (closeUp) zoom = .72
  const x = cx + focus.x * zoom, y = cy + focus.y * zoom
  if (closeUp || x < 0 || y < 0 || x > area.clientWidth || y > area.clientHeight) {
    cx = area.clientWidth / 2 - focus.x * zoom
    cy = area.clientHeight / 2 - focus.y * zoom
  }
  transform()
}

for (const [status, label] of Object.entries(statuses)) {
  const button = document.createElement('button')
  button.dataset.status = status
  button.setAttribute('aria-pressed', false)
  button.innerHTML = '<span class="dot"></span>' + label
  button.onclick = () => {
    statusFilter = status === statusFilter ? null : status
    for (const btn of $('legend').children) btn.setAttribute('aria-pressed', btn.dataset.status === statusFilter)
    draw()
  }
  $('legend').append(button)
}
$('less').onclick = () => zoomTo(zoom / 1.25)
$('bigger').onclick = () => zoomTo(zoom * 1.25)
$('scale').onclick = () => zoomTo(1)
$('frame').onclick = fit
area.onwheel = e => {
  e.preventDefault()
  const box = area.getBoundingClientRect()
  zoomTo(zoom * Math.exp(-Math.max(-200, Math.min(200, e.deltaY)) * .002), e.clientX - box.left, e.clientY - box.top)
}
area.onpointerdown = e => {
  if (e.button !== 0 || !e.isPrimary || e.target.closest('button')) return
  area.setPointerCapture(e.pointerId)
  drag = { x: e.clientX - cx, y: e.clientY - cy }
  area.classList.add('drag')
}
area.onpointermove = e => {
  if (!drag || !e.isPrimary) return
  cx = e.clientX - drag.x
  cy = e.clientY - drag.y
  transform()
}
area.onlostpointercapture = () => { drag = null; area.classList.remove('drag') }
window.addEventListener('resize', () => $('map').hidden ? resizeFields() : fit())

function hideMenus() {
  $('results').hidden = $('menu').hidden = true
}
$('more').onclick = () => { $('menu').hidden = !$('menu').hidden }
document.addEventListener('click', e => {
  if (!e.target.closest('.search')) $('results').hidden = true
  if (!e.target.closest('#more')) $('menu').hidden = true
})
$('query').oninput = () => {
  const q = fold($('query').value.trim())
  const results = $('results')
  results.hidden = !q
  results.replaceChildren()
  if (!q) return
  for (const p of book.nodes.filter(n => fold([n.title, n.body, n.summary, ...n.choices.map(c => c.label)].join(' ')).includes(q))) {
    const btn = document.createElement('button')
    btn.innerHTML = text(p.title) + '<small>' + actName(p.act) + '</small>'
    btn.onclick = () => { $('query').value = ''; edit(p.id) }
    results.append(btn)
  }
  if (!results.childElementCount) results.innerHTML = '<p>Aucun paragraphe trouvé</p>'
}
$('query').onfocus = () => $('query').oninput()
$('query').onkeydown = e => { if (e.key === 'Enter') $('results').querySelector('button')?.click() }

let current, pending, isNew, dirty = false, busy = false
function blank(id, title, act) {
  return { id, title, act, body: '', summary: '', status: 'idea', choices: [] }
}
function resizeFields() {
  if (CSS.supports('field-sizing: content')) return
  for (const field of [$('summary'), $('body')]) {
    field.style.height = 'auto'
    field.style.height = field.scrollHeight + 3 + 'px'
  }
}
function markDirty() {
  dirty = true
  $('saveInfo').textContent = 'Modifications en cours'
  $('saveInfo').classList.remove('error')
}
function sync() {
  for (const key of ['title','body','summary','act','status']) current[key] = $(key).value
  $('progress').dataset.status = current.status
  const count = current.body.match(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu)?.length || 0
  $('wordCount').textContent = count + (count > 1 ? ' mots' : ' mot')
}
for (const field of ['title','body','summary','act','status']) {
  $(field).oninput = () => { sync(); markDirty(); resizeFields() }
}

function edit(id = '', act = book.acts[0]) {
  if (busy) return
  hideMenus()
  $('query').value = ''
  pending = new Map()
  selectedId = id
  isNew = !nodes.has(id)
  current = isNew ? blank(id, displayTitle(id), act) : structuredClone(nodes.get(id))
  dirty = false
  $('map').hidden = true
  $('edit').hidden = false
  $('saveInfo').textContent = isNew ? 'Nouveau paragraphe' : 'Enregistré'
  $('saveInfo').classList.remove('error')
  $('act').innerHTML = actOptions(current.act)
  $('act').disabled = id === book.start
  $('status').innerHTML = options(Object.entries(statuses), current.status)
  for (const key of ['title','body','summary']) $(key).value = current[key]
  $('remove').hidden = isNew || id === book.start
  const incoming = $('incoming')
  incoming.replaceChildren()
  if (id === book.start) incoming.textContent = 'Départ du livre'
  else {
    const parents = book.nodes.filter(n => links(n).includes(id))
    incoming.textContent = parents.length ? 'Depuis' : 'Sans lien entrant'
    for (const parent of parents) {
      const btn = document.createElement('button')
      btn.textContent = parent.title
      btn.onclick = () => follow(parent.id)
      incoming.append(btn)
    }
  }
  sync()
  renderChoices()
  resizeFields()
  window.scrollTo(0,0)
  const field = $(isNew && !id ? 'title' : 'body')
  field.focus({ preventScroll: true })
  field.setSelectionRange(0,0)
}

function availableId(title) {
  return newId(title, new Set([...nodes.keys(), ...pending.keys(), ...book.nodes.flatMap(links), current.id]))
}
async function addTarget(c) {
  const ok = await ask('Nouveau paragraphe',
    `<label>Titre de travail<input id="nameTarget" required autofocus maxlength="95" autocomplete="off"></label>
    <label>Acte<select id="actTarget">${actOptions(current.act)}</select></label>`, 'Relier')
  const name = $('nameTarget').value.trim()
  if (ok && name) {
    const id = availableId(name)
    pending.set(id, blank(id, name, $('actTarget').value))
    c.to = id
    markDirty()
  }
  renderChoices()
}

function renderChoices() {
  const targets = [...book.nodes, ...[...pending.values()].filter(p => current.choices.some(c => c.to === p.id))].sort((a,b) => a.title.localeCompare(b.title,'fr'))
  const container = $('choices')
  container.replaceChildren()
  for (const [index, c] of current.choices.entries()) {
    const row = document.createElement('div')
    row.className = 'choice'
    const choices = [['','Choisir la suite…'], ['+','＋ Nouveau paragraphe…'],
      ...targets.map(n => [n.id, (n.id === current.id ? current.title : n.title) + ' · ' + actName(n.act)])]
    if (c.to && !targets.some(n => n.id === c.to)) choices.push([c.to, displayTitle(c.to) + ' · À créer'])
    row.innerHTML = `<input aria-label="Choix ${index+1}" placeholder="Texte du choix" value="${text(c.label)}">
      <select aria-label="Destination ${index+1}">${options(choices,c.to)}</select>
      <button class="icon follow" title="Ouvrir la destination" aria-label="Ouvrir la destination" ${!c.to?'disabled':''}>${icon('next')}</button>
      <button class="icon detach" title="Retirer ce choix" aria-label="Retirer ce choix">${icon('cross')}</button>`
    row.querySelector('input').oninput = e => { c.label = e.target.value; markDirty() }
    row.querySelector('select').onchange = e => {
      if (e.target.value === '+') return addTarget(c)
      c.to = e.target.value
      markDirty()
      renderChoices()
    }
    row.querySelector('.follow').onclick = () => follow(c.to)
    row.querySelector('.detach').onclick = () => {
      current.choices.splice(index, 1)
      markDirty()
      renderChoices()
    }
    container.append(row)
  }
}

$('add').onclick = () => {
  current.choices.push({ label: '', to: '' })
  markDirty()
  renderChoices()
  $('choices').lastElementChild.querySelector('input').focus()
}
function lock(value) {
  busy = value
  $('edit').inert = value
}
async function save() {
  if (busy) return false
  sync()
  if (!dirty && !isNew) return true
  const fail = msg => {
    $('saveInfo').textContent = 'Non enregistré'
    $('saveInfo').classList.add('error')
    notice(msg)
    return false
  }
  if (!current.title.trim()) { $('title').focus(); return fail('Donne un titre au paragraphe.') }
  if (current.choices.some(c => !c.to)) return fail('Choisis la destination de chaque choix.')
  const create = [...pending.values()].filter(n => current.choices.some(c => c.to === n.id))
  const id = current.id || availableId(current.title)
  const active = document.activeElement
  lock(true)
  try {
    await request({ node: { ...current, id }, create, isNew })
    selectedId = id
    isNew = dirty = false
    pending.clear()
    current = structuredClone(nodes.get(id))
    $('remove').hidden = id === book.start
    $('title').value = current.title
    $('saveInfo').textContent = 'Enregistré'
    $('saveInfo').classList.remove('error')
    renderChoices()
    return true
  } catch (error) {
    return fail(errorText(error))
  } finally {
    lock(false)
    active?.focus({ preventScroll: true })
  }
}
async function follow(id) {
  if (await save()) edit(id, current.act)
}
function back(reframe) {
  $('edit').hidden = true
  $('map').hidden = false
  window.scrollTo(0,0)
  draw(reframe)
  area.focus({ preventScroll: true })
}
async function leave() {
  const reframe = isNew || !drawing.cards.some(c => c.node.id === current.id)
  if ((!dirty && isNew) || await save()) back(reframe)
}
$('return').onclick = leave
$('cancel').onclick = async () => {
  if (dirty && !await ask('Abandonner les modifications ?', 'La dernière version enregistrée sera conservée.', 'Abandonner')) return
  dirty = false
  back(false)
}
$('save').onclick = save
$('remove').onclick = async () => {
  if (!await ask('Archiver ce paragraphe ?', 'Le texte enregistré sera conservé hors du livre. Les modifications en cours seront perdues.', 'Archiver')) return
  lock(true)
  try {
    await request({ archive: current.id })
    dirty = false
    back(true)
  } catch (error) { notice(errorText(error)) }
  finally { lock(false) }
}
for (const button of document.querySelectorAll('.openPdf')) {
  button.onclick = async () => {
    if (busy) return
    const writing = !$('edit').hidden
    if (writing && dirty && !await save()) return
    preview(writing && !isNew ? current.id : null, nodes, edit)
  }
}
$('new').onclick = () => edit()
$('help').onclick = () => ask('Écrire depuis le graphe',
  '<p>Clique sur une carte pour écrire. Les pointillés indiquent un raccourci vers un passage déjà visible ou un passage à relier.</p>' +
  '<p>Dans les choix, sélectionne une destination ou crée un passage. La flèche ouvre la suite. Le titre et le résumé servent à la rédaction et ne sont pas imprimés.</p>' +
  '<p>Ctrl ou ⌘ + S enregistre sur cet ordinateur. Échap ou Graphe enregistre et revient à la carte. Pour quitter sans enregistrer, utilise Annuler les modifications.</p>' +
  '<p>Livre PDF affiche le livre complet. Depuis une fiche, la lecture démarre à la page du paragraphe.</p>' +
  '<p>Déplace le fond pour naviguer, utilise la molette pour zoomer et clique sur un état pour repérer les passages correspondants.</p>', 'Compris', false)
window.addEventListener('beforeunload', e => { if (dirty || busy) { e.preventDefault(); e.returnValue = '' } })
document.addEventListener('keydown', e => {
  if ($('dialog').open || $('preview').open || busy) return
  if (e.key === 'Escape') {
    if (!$('edit').hidden) leave()
    else { hideMenus(); $('query').blur() }
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && !$('edit').hidden) { e.preventDefault(); save() }
})
async function load() {
  $('new').disabled = true
  try { await request(); draw(true); $('new').disabled = false }
  catch (err) { notice(errorText(err)) }
}
$('refresh').onclick = load
load()
