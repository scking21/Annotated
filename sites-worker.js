const worker = {
  async fetch(request, env) {
    const url = new URL(request.url)
    const paths = url.pathname === '/'
      ? ['/index.html', '/dist/index.html']
      : [url.pathname, `/dist${url.pathname}`]
    let lastResponse
    for (const pathname of paths) {
      const assetUrl = new URL(pathname, request.url)
      const response = await env.ASSETS.fetch(new Request(assetUrl, request))
      lastResponse = response
      if (response.status !== 404) return response
    }
    return lastResponse
  },
}

export default worker
