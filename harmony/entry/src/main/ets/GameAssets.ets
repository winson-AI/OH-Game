import { gameFiles } from './GameFiles'

// A stable, non-routable origin lets ES modules, fonts and DOM storage share
// the same origin. Only files listed by the packaging step can be served.
export function serveAsset(url: string, site: string): WebResourceResponse {
  const response = new WebResourceResponse()
  const path = site && url.startsWith(site) ? url.substring(site.length) : ''
  const mime = gameFiles.get(path)
  if (mime !== undefined) {
    response.setResponseCode(200)
    response.setReasonMessage('OK')
    response.setResponseMimeType(mime)
    response.setResponseData($rawfile('game/' + path))
  } else {
    response.setResponseCode(404)
    response.setReasonMessage('Not Found')
    response.setResponseMimeType('text/plain')
    response.setResponseData('Not Found')
  }
  response.setResponseEncoding('utf-8')
  response.setResponseIsReady(true)
  return response
}
