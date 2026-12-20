// Même syntaxe dans le manuscrit, le graphe, l’aperçu local et le PDF.
export const validId = /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/

// Un brouillon doit rester lisible même si un renvoi est en cours de saisie.
// Seule la compilation impose de corriger les erreurs.
export function references(body, render) {
  const targets = new Set()
  let error
  const text = body.replace(/\[\[([^\[\]\n]*)(\]\])?/g, (source, id, close, index) => {
    if (!close || !validId.test(id)) {
      error ??= { index, message: close ? 'renvoi invalide ' + source : 'renvoi non fermé' }
      return source
    }
    targets.add(id)
    return render ? render(id) : source
  })
  return { targets: [...targets], text, error }
}
