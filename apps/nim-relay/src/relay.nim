import std/[asyncdispatch, asynchttpserver, json, os, strutils, uri]
import ws

proc healthJson(port: string, upstream: string): string =
  result = $(%*{
    "ok": true,
    "transport": "nim-relay",
    "port": port,
    "upstream": upstream
  })

proc forwardBrowserToUpstream(browser: WebSocket, upstream: WebSocket) {.async.} =
  while browser.readyState == Open and upstream.readyState == Open:
    let packet = await browser.receiveStrPacket()
    if packet.len == 0:
      continue
    await upstream.send(packet)

proc forwardUpstreamToBrowser(browser: WebSocket, upstream: WebSocket) {.async.} =
  while browser.readyState == Open and upstream.readyState == Open:
    let packet = await upstream.receiveStrPacket()
    if packet.len == 0:
      continue
    await browser.send(packet)

proc buildUpstreamUrl(request: Request): string =
  let baseUrl = getEnv("NODE_UPSTREAM_WS", "ws://127.0.0.1:8787/?transport=nim-relay")
  let requestUrl = parseUri($request.url)

  if requestUrl.query.len == 0:
    return baseUrl

  if baseUrl.contains("?"):
    return baseUrl & "&" & requestUrl.query

  return baseUrl & "?" & requestUrl.query

proc handleRelay(request: Request) {.async.} =
  if request.url.path == "/health":
    await request.respond(
      Http200,
      healthJson(
        getEnv("NIM_RELAY_PORT", "8791"),
        getEnv("NODE_UPSTREAM_WS", "ws://127.0.0.1:8787/?transport=nim-relay")
      )
    )
    return

  if request.url.path != "/ws":
    await request.respond(Http404, "not found")
    return

  var browser = await newWebSocket(request)
  let upstreamUrl = buildUpstreamUrl(request)
  var upstream = await newWebSocket(upstreamUrl)

  asyncCheck forwardBrowserToUpstream(browser, upstream)
  await forwardUpstreamToBrowser(browser, upstream)

proc main() {.async.} =
  let host = getEnv("NIM_RELAY_HOST", "127.0.0.1")
  let port = Port(parseInt(getEnv("NIM_RELAY_PORT", "8791")))
  var server = newAsyncHttpServer()

  echo "DecentDraw Nim relay listening on ws://" & host & ":" & $port.int & "/ws"
  await server.serve(port, handleRelay, address = host)

waitFor main()
