// Thin API layer. Streaming endpoints use Server-Sent Events so the real
// script output lands line by line, live. Nothing here fabricates data.

export async function getJSON(path) {
  const r = await fetch(path)
  if (!r.ok) throw new Error(`${path} -> HTTP ${r.status}`)
  return r.json()
}

export const getStatus = () => getJSON('/api/status')
export const getDetections = () => getJSON('/api/detections')
export const getEvidence = () => getJSON('/api/evidence')
export const getEvidenceLog = (name) => getJSON(`/api/evidence/${encodeURIComponent(name)}`)

// Opens an SSE stream. Returns a cancel() function.
export function runStream(url, { onStart, onLine, onEnd, onError } = {}) {
  const es = new EventSource(url)
  es.onmessage = (e) => {
    let ev
    try { ev = JSON.parse(e.data) } catch { return }
    if (ev.type === 'start') onStart && onStart(ev)
    else if (ev.type === 'line') onLine && onLine(ev)
    else if (ev.type === 'end') { onEnd && onEnd(ev); es.close() }
  }
  es.onerror = () => { onError && onError(); es.close() }
  return () => es.close()
}
