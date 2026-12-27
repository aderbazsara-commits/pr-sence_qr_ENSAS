// Shim léger EventSource basé sur fetch() pour tester les abonnements SSE PocketBase sous Node.js
export function installEventSourceShim() {
  if (typeof globalThis.EventSource !== 'undefined') return

  globalThis.EventSource = class NodeEventSource {
    constructor(url) {
      this.url = url
      this.listeners = new Map()
      this.controller = new AbortController()
      this._connect()
    }

    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, new Set())
      this.listeners.get(type).add(fn)
    }

    removeEventListener(type, fn) {
      this.listeners.get(type)?.delete(fn)
    }

    _emit(type, evt) {
      const set = this.listeners.get(type)
      if (!set) return
      for (const fn of set) fn(evt)
    }

    async _connect() {
      try {
        const res = await fetch(this.url, {
          headers: { Accept: 'text/event-stream' },
          signal: this.controller.signal,
        })
        if (!res.ok || !res.body) return
        const reader = res.body.getReader()
        const decoder = new TextDecoder()
        let buf = ''
        while (true) {
          const { value, done } = await reader.read()
          if (done) break
          buf += decoder.decode(value, { stream: true })
          let idx
          while ((idx = buf.indexOf('\n\n')) !== -1) {
            const raw = buf.slice(0, idx)
            buf = buf.slice(idx + 2)
            this._dispatchBlock(raw)
          }
        }
      } catch {
        // Fermeture attendue via AbortController
      }
    }

    _dispatchBlock(block) {
      let eventType = 'message'
      let id = ''
      const dataLines = []
      for (const line of block.split(/\r?\n/)) {
        if (!line || line.startsWith(':')) continue
        const colon = line.indexOf(':')
        const field = colon === -1 ? line : line.slice(0, colon)
        const val = colon === -1 ? '' : line.slice(colon + 1).replace(/^ /, '')
        if (field === 'event') eventType = val
        else if (field === 'data') dataLines.push(val)
        else if (field === 'id') id = val
      }
      if (dataLines.length > 0) {
        this._emit(eventType, { id, data: dataLines.join('\n') })
      }
    }

    close() {
      this.controller.abort()
    }
  }
}
