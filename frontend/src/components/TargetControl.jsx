import { useState, useEffect } from 'react'
import { Card, Button, Space, Table, Tag, Select, Alert, Typography, Steps } from 'antd'
import {
  PoweroffOutlined, ReloadOutlined, StopOutlined, FileTextOutlined,
} from '@ant-design/icons'
import { runStream, getJSON } from '../api'
import LogView from './LogView'

const { Text } = Typography

function stateTag(s) {
  const v = (s || '').toLowerCase()
  if (v.includes('run') || v.includes('up')) return <Tag color="success">{s}</Tag>
  if (v.includes('exit') || v.includes('dead') || v.includes('stop')) return <Tag color="error">{s}</Tag>
  return <Tag>{s || 'unknown'}</Tag>
}

export default function TargetControl({ status }) {
  const [svc, setSvc] = useState({ ok: false, services: [], dir: '' })
  const [lines, setLines] = useState([])
  const [busy, setBusy] = useState(false)
  const [logSvc, setLogSvc] = useState('')

  const refresh = async () => {
    try { setSvc(await getJSON('/api/target/status')) } catch { setSvc({ ok: false, services: [], error: 'backend down' }) }
  }
  useEffect(() => { refresh(); const t = setInterval(refresh, 5000); return () => clearInterval(t) }, [])

  const act = (action, extra = '') => {
    setBusy(true)
    setLines([`[console] target ${action}...`])
    const q = extra ? `?service=${encodeURIComponent(extra)}` : ''
    runStream(`/api/target/${action}${q}`, {
      onLine: (ev) => setLines((l) => [...l, ev.text]),
      onEnd: () => { setBusy(false); refresh() },
      onError: () => { setBusy(false); setLines((l) => [...l, '[console] stream error']) },
    })
  }

  const columns = [
    { title: 'Service', dataIndex: 'name', render: (n) => <Text code>{n}</Text> },
    { title: 'State', dataIndex: 'state', render: stateTag },
    { title: 'Ports', dataIndex: 'ports', ellipsis: true, render: (p) => <Text type="secondary" style={{ fontSize: 12 }}>{p}</Text> },
  ]

  const anyUp = svc.services?.some((s) => (s.state || '').toLowerCase().match(/run|up/))

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Alert
        type="info"
        showIcon
        message="Emulator loop"
        description="Boot victim, run a verify/chain against it, inspect, then Reset before the next attempt. Reset gives a clean worker state so a previous crash does not poison your next run. The target binds to loopback only."
      />

      <Card size="small">
        <Steps
          size="small"
          items={[
            { title: 'Boot' },
            { title: 'Verify' },
            { title: 'Attack' },
            { title: 'Inspect' },
            { title: 'Reset' },
            { title: 'Defend' },
          ]}
        />
      </Card>

      <Card
        title="Target (the victim)"
        size="small"
        extra={anyUp ? <Tag color="success">online</Tag> : <Tag color="default">offline</Tag>}
      >
        <Space wrap>
          <Button type="primary" icon={<PoweroffOutlined />} loading={busy} onClick={() => act('up')}>
            Boot target
          </Button>
          <Button icon={<ReloadOutlined />} loading={busy} onClick={() => act('reset')}>
            Reset (clean state)
          </Button>
          <Button danger icon={<StopOutlined />} loading={busy} onClick={() => act('down')}>
            Stop
          </Button>
          <Select
            placeholder="service"
            style={{ width: 150 }}
            value={logSvc || undefined}
            onChange={setLogSvc}
            allowClear
            options={(svc.services || []).map((s) => ({ value: s.name, label: s.name }))}
          />
          <Button icon={<FileTextOutlined />} loading={busy} onClick={() => act('logs', logSvc)}>
            Logs
          </Button>
        </Space>

        <div style={{ marginTop: 14 }}>
          {!svc.ok && svc.error && (
            <Alert
              type="warning"
              showIcon
              style={{ marginBottom: 12 }}
              message="Target not readable"
              description={`${svc.error}  (dir: ${svc.dir || 'n/a'}). Boot it, or fix PHP2SHELL_LAB_DIR.`}
            />
          )}
          <Table
            size="small"
            rowKey={(r, i) => r.name || i}
            dataSource={svc.services || []}
            columns={columns}
            pagination={false}
          />
        </div>
      </Card>

      <Card title="Control output" size="small">
        <LogView lines={lines} height={280} />
      </Card>
    </Space>
  )
}
