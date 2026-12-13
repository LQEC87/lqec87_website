// src/worker.ts
interface Env {
  ASSETS: { fetch: (request: Request) => Promise<Response> }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    const decodedPath = decodeURIComponent(url.pathname)

    // 例: /blog/__next.blog.__PAGE__.txt -> /blog/__next.blog/__PAGE__.txt
    // 例: /blog/slug/__next.blog.$d$slug.__PAGE__.txt -> /blog/slug/__next.blog/$d$slug/__PAGE__.txt
    const match = decodedPath.match(/^(.*\/__next)\.([^/]+)\.(__PAGE__\.txt)$/)
    if (match) {
      const segments = match[2].split('.').join('/')
      url.pathname = `${match[1]}.${segments}/${match[3]}`
      return env.ASSETS.fetch(new Request(url.toString(), request))
    }

    return env.ASSETS.fetch(request)
  },
}