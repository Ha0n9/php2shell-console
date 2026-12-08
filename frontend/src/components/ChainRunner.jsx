import { useState } from 'react'
import { Card, Select, Button, Space, Alert, Typography, Descriptions, Tag } from 'antd'
import { ThunderboltOutlined } from '@ant-design/icons'
import { runStream } from '../api'
import LogView from './LogView'

const { Text } = Typography

export default function ChainRunner({ status }) {
  const [chain, setChain] = useState(status?.chains?.[0] || 'chain_a')
  const [command, setCommand] = useState(status?.allowed_commands?.[0] || 'id')
  const [lines, setLines] = useState([])
  const [running, setRunning] = useState(false)
  const [outcome, setOutcome] = useState(null) // { code }

  const run = () => {
    setRunning(true)
    setOutcome(null)
    setLines([])
    runStream(`/api/chain/${chain}?command=${encodeURIComponent(command)}`, {
      onStart: (ev) => setLines([`[console] ${ev.argv.join(' ')}`]),
      onLine: (ev) => setLines((l) => [...l, ev.text]),
      onEnd: (ev) => { setRunning(false); setOutcome({ code: ev.code }) },
      onError: () => { setRunning(false); setLines((l) => [...l, '[console] stream error']) },
    })
  }

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Alert
        type="warning"
        showIcon
        message="Memory-corruption chains are non-deterministic."
        description="A clean shell may or may not land on any given run (heap / allocator / build dependent). That is expected and is itself a finding. An unclean run goes in your Limitations section, not in the bin."
      />
      <Card title="Exploit chain runner (public PoC)" size="small">
        <Space wrap size="large" align="end">
          <div>
            <div style={{ marginBottom: 4 }}><Text type="secondary">Chain</Text></div>
            <Select
              value={chain}
              onChange={setChain}
              style={{ width: 160 }}
              options={(status?.chains || []).map((c) => ({ value: c, label: c }))}
            />
          </div>
          <div>
            <div style={{ marginBottom: 4 }}><Text type="secondary">Proof command (allowlist)</Text></div>
            <Select
              value={command}
              onChange={setCommand}
              style={{ width: 180 }}
              options={(status?.allowed_commands || []).map((c) => ({ value: c, label: c }))}
            />
          </div>
          <Button type="primary" icon={<ThunderboltOutlined />} loading={running} onClick={run}>
            Run chain
          </Button>
        </Space>
        <div style={{ marginTop: 10 }}>
          <Text type="secondary" style={{ fontSize: 12 }}>
            The command list is fixed to harmless proof-of-RCE commands. This is a teaching console, not an attack tool.
          </Text>
        </div>
      </Card>

      {outcome && (
        <Card size="small">
          <Descriptions column={2} size="small">
            <Descriptions.Item label="Exit code">
              {outcome.code === 0 ? <Tag color="success">0</Tag> : <Tag color="error">{outcome.code}</Tag>}
            </Descriptions.Item>
            <Descriptions.Item label="Interpretation">
              {outcome.code === 0
                ? 'Script completed. Check output for the command result to confirm execution.'
                : 'Non-zero exit. Often the chain did not land cleanly, record it as a Limitations data point.'}
            </Descriptions.Item>
          </Descriptions>
        </Card>
      )}

      <Card title={`Output: ${chain}`} size="small">
        <LogView lines={lines} height={360} />
      </Card>
    </Space>
  )
}
