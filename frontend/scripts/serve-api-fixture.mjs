import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

// Development-only fixture, not a Django replacement or production server.
const host = '127.0.0.1'
const port = 8001
const snapshot = await readFile(
  new URL('../../docs/api/gallery-snapshot.example.json', import.meta.url),
)
const endpoint = '/api/v1/galleries/noora-gallery/snapshot/'

const server = createServer(async (request, response) => {
  response.setHeader('Access-Control-Allow-Origin', '*')
  response.setHeader('Cache-Control', 'no-store')
  if (request.method !== 'GET') {
    response.writeHead(405, { Allow: 'GET' })
    response.end()
    return
  }
  if (request.url === endpoint) {
    response.writeHead(200, { 'Content-Type': 'application/json' })
    response.end(snapshot)
    return
  }
  const image = /^\/media\/artworks\/(met-\d+\.webp)$/.exec(request.url ?? '')
  if (image) {
    try {
      const file = await readFile(new URL(`../public/assets/artworks/${image[1]}`, import.meta.url))
      response.writeHead(200, { 'Content-Type': 'image/webp' })
      response.end(file)
      return
    } catch {
      // Only known fixture assets are served.
    }
  }
  response.writeHead(404, { 'Content-Type': 'application/json' })
  response.end(JSON.stringify({ detail: 'Not found.' }))
})

server.listen(port, host, () => {
  console.log(`Development fixture API: http://${host}:${port}${endpoint}`)
})
