import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { extname, resolve } from 'node:path'
import { previewService } from './compilation.js'
import { readBook, updateBook } from './manuscrit.js'

const here = import.meta.url
const assets = new Map(['index.html', 'style.css', 'app.js', 'apercu.js', 'modele.js', 'radial.js', 'markdown.js', 'redaction.js']
  .map(name => ['/' + name, new URL(name, here)]))
assets.set('/src/renvois.js', new URL('../src/renvois.js', here))
assets.set('/src/choix.js', new URL('../src/choix.js', here))
assets.set('/markdown-it.js', new URL('../node_modules/markdown-it/dist/markdown-it.min.js', here))
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' }

export function editorServer(root = fileURLToPath(new URL('../livre/fr/', here))) {
  const preview = previewService(root)
  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    const fail = (status, error) => res.writeHead(status).end(JSON.stringify({ error }))
    const host = '127.0.0.1:' + server.address().port
    if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== 'http://' + host))
      return fail(403, 'Accès local uniquement.')
    try {
      const path = req.url === '/' ? '/index.html' : req.url
      if (req.method === 'GET' && assets.has(path)) {
        res.setHeader('Content-Type', types[extname(path)] + '; charset=utf-8')
        return res.end(readFileSync(assets.get(path)))
      }
      if (req.method === 'GET' && path.startsWith('/pdf/')) return await preview.serve(path, res)
      if (path !== '/livre' && path !== '/compilation') return fail(404, 'Page inconnue.')
      if (req.method === 'GET') return res.end(JSON.stringify(path === '/livre' ? readBook(root) : preview.state()))
      if (req.method !== 'POST') return fail(405, 'Méthode refusée.')
      if (req.headers.origin !== 'http://' + host || req.headers['content-type'] !== 'application/json')
        return fail(403, 'Écriture refusée.')
      let size = 0
      const chunks = []
      for await (const chunk of req) {
        size += chunk.length
        if (size > 2_000_000) return fail(413, 'Paragraphe trop long.')
        chunks.push(chunk)
      }
      let body
      try { body = JSON.parse(Buffer.concat(chunks).toString()) }
      catch { return fail(400, 'Requête invalide.') }
      const result = path === '/livre' ? updateBook(root, body) : preview.start(body?.force === true)
      res.end(JSON.stringify(result))
    } catch (error) {
      if (!error.status) console.error(error)
      fail(error.status || 500, error.status ? error.message : 'Erreur de lecture ou d’écriture. Consulte le terminal.')
    }
  })
  return server
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(here)) {
  const server = editorServer()
  server.on('error', err => {
    console.error(err.code === 'EADDRINUSE' ? 'Port occupé. Essaie PORT=4318 npm run editor.' : err.message)
    process.exitCode = 1
  })
  server.listen(Number(process.env.PORT ?? 4317), '127.0.0.1', () => {
    console.log('Atelier ouvert sur http://127.0.0.1:' + server.address().port + '  (Ctrl+C pour quitter)')
  })
}
