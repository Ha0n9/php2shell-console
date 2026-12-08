import { useState } from 'react'
import { Card, Button, Tag, Space, List, Typography, Alert } from 'antd'
import { PlayCircleOutlined, LoadingOutlined } from '@ant-design/icons'
import { runStream } from '../api'
import LogView from './LogView'

const { Text } = Typography

// Verdict is read from the REAL output on completion, not assumed up front.
function verdictFromLines(lines) {
  const joined = lines.join('\n')
  if (/\bPASS\b|\[\+\]/.test(joined) && !/\bFAIL\b/.test(joined)) return 'pass'
  if (/\bFAIL\b|\[-\]|traceback/i.test(joined)) return 'fail'
  return 'unknown'
}

function statusTag(st, lines) {
  if (st === 'running') return <Tag icon={<LoadingOutlined />} color="processing">running</Tag>
  if (st === 'done') {
    const v = verdictFromLines(lines)
    if (v === 'pass') return <Tag color="success">PASS</Tag>
    if (v === 'fail') return <Tag color="error">FAIL</Tag>
    return <Tag color="warning">finished (inspect output)</Tag>
  }
  return <Tag>idle</Tag>
}

export default function VerifyLadder({ status }) {
  const [state, setState] = useState({}) // key -> { st, lines }
  const [active, setActive] = useState(null)

  const run = (key) => {
    setActive(key)
    setState((s) => ({ ...s, [key]: { st: 'running', lines: [] } }))
    runStream(`/api/verify/${key}`, {
      onLine: (ev) => setState((s) => ({
        ...s, [key]: { st: 'running', lines: [...(s[key]?.lines || []), ev.text] },
      })),
      onEnd: () => setState((s) => ({ ...s, [key]: { st: 'done', lines: s[key]?.lines || [] } })),
      onError: () => setState((s) => ({
        ...s, [key]: { st: 'done', lines: [...(s[key]?.lines || []), '[console] stream error'] },
      })),
    })
  }

  const items = status?.verify || []
  const activeLines = active ? state[active]?.lines || [] : []

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Alert
        type="info"
        showIcon
        message="Verify first, always."
        description="These check whether the fault CONDITION is reproducible. They are the reliable evidence for your report. Re-running gives genuinely different results because the underlying bug is memory-timing dependent."
      />
      <Card title="Verification ladder" size="small">
        <List
          dataSource={items}
          renderItem={(it) => {
            const st = state[it.key]?.st || 'idle'
            return (
              <List.Item
                actions={[
                  <Button
                    key="run"
                    size="small"
                    icon={<PlayCircleOutlined />}
                    loading={st === 'running'}
                    onClick={() => run(it.key)}
                  >
                    Run
                  </Button>,
                ]}
              >
                <List.Item.Meta
                  title={<Space>{it.key} {statusTag(st, state[it.key]?.lines || [])}</Space>}
                  description={<Text type="secondary">{it.label}</Text>}
                />
              </List.Item>
            )
          }}
        />
      </Card>
      <Card title={active ? `Output: verify-${active}` : 'Output'} size="small">
        <LogView lines={activeLines} />
      </Card>
    </Space>
  )
}
