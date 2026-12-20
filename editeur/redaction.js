import { references } from '../src/renvois.js'
import { choiceBlocks } from '../src/choix.js'
import { formatting, referenceQuery, createRenderer } from './markdown.js'

const $ = id => document.getElementById(id)
const body = $('body'), menu = $('suggestions')
const render = window.markdownit && createRenderer(window.markdownit)
const fold = s => s.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

// Conserver la pile d'annulation native lorsque le navigateur le permet.
function replace({ from, to, text, select }) {
  body.focus({ preventScroll: true })
  body.setSelectionRange(from, to)
  if (!document.execCommand?.('insertText', false, text)) {
    body.setRangeText(text, from, to, 'end')
    body.dispatchEvent(new Event('input'))
  }
  if (select) body.setSelectionRange(...select)
}

export function redaction({ targets, actName, create, follow, resize, help }) {
  let selected = 0

  function close() {
    menu.hidden = true
    $('measure').textContent = ''
    body.removeAttribute('aria-activedescendant')
  }

  function position() {
    if (menu.hidden) return
    // Le champ grandit avec le manuscrit. Aligner la liste sur la ligne du curseur.
    const measure = $('measure')
    measure.textContent = body.value.slice(0, body.selectionStart) + '\u200b'
    const line = parseFloat(getComputedStyle(body).lineHeight)
    const y = measure.offsetHeight
    const view = window.visualViewport
    const bottom = body.getBoundingClientRect().top + y - (view?.offsetTop ?? 0)
    const below = (view?.height ?? innerHeight) - bottom - 12
    const above = bottom - line - $('markdownBar').offsetHeight - $('edit').querySelector('.bar').offsetHeight - 12
    const up = below < 175 && above > below
    menu.style.top = (up ? y - line - 4 : y + 4) + 'px'
    menu.style.transform = up ? 'translateY(-100%)' : ''
    menu.style.maxHeight = Math.max(90, Math.min(256, up ? above : below)) + 'px'
  }

  function highlight(index) {
    const rows = menu.children
    selected = (index + rows.length) % rows.length
    for (const row of rows) row.setAttribute('aria-selected', row === rows[selected])
    const row = rows[selected]
    body.setAttribute('aria-activedescendant', row.id)
    if (row.offsetTop < menu.scrollTop) menu.scrollTop = row.offsetTop
    if (row.offsetTop + row.offsetHeight > menu.scrollTop + menu.clientHeight)
      menu.scrollTop = row.offsetTop + row.offsetHeight - menu.clientHeight
  }

  function suggest() {
    const range = referenceQuery(body.value, body.selectionStart)
    if (!range || body.selectionStart !== body.selectionEnd) return close()
    const { from, to, query } = range
    const key = fold(query)
    const matches = targets().filter(p => fold(p.title + ' ' + p.id).includes(key))
    matches.sort((a,b) => Number(fold(b.id) === key) - Number(fold(a.id) === key) || a.title.localeCompare(b.title,'fr'))
    menu.replaceChildren()
    function add(label, detail, id) {
      const row = document.createElement('button')
      row.type = 'button'
      row.tabIndex = -1
      row.id = 'destination-' + menu.childElementCount
      row.setAttribute('role', 'option')
      row.textContent = label
      const small = document.createElement('small')
      small.textContent = detail
      row.append(small)
      row.onclick = async () => {
        close()
        const target = id || await create(query.trim())
        if (target) replace({ from, to, text: '[[' + target + ']]' })
        else body.focus()
      }
      menu.append(row)
    }
    if (!key) add('Nouveau paragraphe…', '+')
    for (const p of matches) add(p.title, p.id + ' · ' + actName(p.act), p.id)
    if (key && !matches.some(p => fold(p.id) === key || fold(p.title) === key))
      add('Créer « ' + query.trim() + ' »', '+')
    menu.hidden = false
    position()
    highlight(0)
  }

  menu.onmousedown = e => e.preventDefault()
  body.addEventListener('input', e => { if (!e.isComposing) suggest() })
  body.addEventListener('compositionend', suggest)
  body.onclick = suggest
  body.onblur = close
  window.addEventListener('resize', position)
  window.visualViewport?.addEventListener('resize', position)
  function format(mark) {
    replace(formatting(body.value, body.selectionStart, body.selectionEnd, mark))
    close()
  }
  body.onkeydown = e => {
    if (e.isComposing) return
    if (!menu.hidden && ['Escape', 'ArrowDown', 'ArrowUp', 'Enter'].includes(e.key)) {
      e.preventDefault()
      e.stopPropagation()
      if (e.key === 'Escape') close()
      else if (e.key === 'Enter') menu.children[selected].click()
      else highlight(selected + (e.key === 'ArrowDown' ? 1 : -1))
    } else if ((e.ctrlKey || e.metaKey) && ['b', 'i'].includes(e.key.toLowerCase())) {
      e.preventDefault()
      format(e.key.toLowerCase() === 'b' ? '**' : '*')
    } else if (['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Tab'].includes(e.key)) close()
  }
  for (const btn of $('markdownBar').querySelectorAll('[data-mark]')) btn.onclick = () => format(btn.dataset.mark)
  $('insertRef').onclick = () => {
    body.focus()
    const from = body.selectionEnd
    body.setSelectionRange(from, from)
    if (referenceQuery(body.value, from)) suggest()
    else replace({ from, to: from, text: '[[' })
  }
  $('syntax').onclick = help

  function refresh() {
    const { targets: ids, error: linkError } = references(body.value)
    const error = choiceBlocks(body.value).error ?? linkError
    const warning = $('syntaxError')
    warning.hidden = !error
    if (error) {
      warning.textContent = 'Ligne ' + body.value.slice(0, error.index).split('\n').length + ' · ' + error.message
      warning.onclick = () => {
        mode(false)
        body.focus()
        body.setSelectionRange(error.index, error.index + (error === linkError ? 2 : 3))
      }
    }
    const nav = $('outgoing')
    nav.hidden = !ids.length || !$('reading').hidden
    nav.replaceChildren()
    if (!ids.length) return
    const index = new Map(targets().map(p => [p.id, p]))
    function label(btn, id) {
      const node = index.get(id)
      btn.textContent = node ? node.title : id + ' · À créer'
      btn.title = (node ? 'Ouvrir ' : 'Créer ') + '[[' + id + ']]'
      btn.classList.toggle('unknown', !node)
      btn.onclick = () => follow(id)
    }
    if (!nav.hidden) {
      nav.append('Vers')
      for (const id of ids) {
        const btn = document.createElement('button')
        btn.className = 'destination'
        label(btn, id)
        nav.append(btn)
      }
    } else {
      for (const btn of $('reading').querySelectorAll('button[data-id]')) label(btn, btn.dataset.id)
    }
  }

  function mode(reading) {
    close()
    $('writer').hidden = $('hint').hidden = reading
    $('reading').hidden = !reading
    $('readMode').setAttribute('aria-pressed', reading)
    $('readMode').querySelector('span').textContent = reading ? 'Écrire' : 'Aperçu'
    for (const btn of $('markdownBar').querySelectorAll('[data-mark],#insertRef')) btn.disabled = reading
    if (reading) $('reading').innerHTML = render(body.value) || '<p>Ce passage est encore vide.</p>'
    else resize()
    refresh()
  }
  $('readMode').hidden = !render
  $('readMode').onclick = () => {
    mode($('reading').hidden)
    if ($('reading').hidden) body.focus({ preventScroll: true })
  }
  return { refresh, reset: () => mode(false) }
}
