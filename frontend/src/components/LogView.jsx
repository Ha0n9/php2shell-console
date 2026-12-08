import { useEffect, useRef } from 'react'

// Colours lines by what they actually say. No parsing of "expected" results,
// it just reflects the real text streaming in.
function colourFor(t) {
  if (/\bpass\b|\[\+\]|success|\b200\b/i.test(t)) return '#4ade80'
  if (/\bfail\b|\[-\]|error|refused|traceback|exit=[1-9]/i.test(t)) return '#f87171'
  if (/\bwarn|warning|crash|segfault|unstable/i.test(t)) return '#fbbf24'
  if (/^\[console\]/.test(t)) return '#64748b'
  return '#cbd5e1'
}

export default function LogView({ lines, height = 340, filter = '' }) {
  const ref = useRef(null)
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight
  }, [lines])

  const shown = filter
    ? lines.filter((l) => l.toLowerCase().includes(filter.toLowerCase()))
    : lines

  return (
    <div
      ref={ref}
      style={{
        background: '#070a11',
        border: '1px solid #1f2a3a',
        borderRadius: 8,
        padding: 12,
        height,
        overflow: 'auto',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: 12.5,
        lineHeight: 1.55,
      }}
    >
      {shown.length === 0 ? (
        <span style={{ color: '#475569' }}>No output yet.</span>
      ) : (
        shown.map((l, i) => (
          <div key={i} style={{ color: colourFor(l), whiteSpace: 'pre-wrap' }}>
            {l || ' '}
          </div>
        ))
      )}
    </div>
  )
}
