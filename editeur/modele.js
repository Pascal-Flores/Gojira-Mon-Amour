import { references } from '../src/renvois.js'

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
  return references(p.body).targets
}
