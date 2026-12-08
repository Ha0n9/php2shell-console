import { useState, useEffect } from 'react'
import { Card, Row, Col, Button, Space, Select, Input, Tag, Table, Typography, Alert } from 'antd'
import { PlayCircleOutlined, SafetyOutlined } from '@ant-design/icons'
import { runStream, getDetections } from '../api'
import LogView from './LogView'

const { Text } = Typography

function Side({ title, badge, status, side }) {
  return (
    <Card title={<Space>{title} {badge}</Space>} size="small">
      <Space wrap style={{ marginBottom: 8 }}>
        <Select value={side.chain} onChange={(v) => side.set({ chain: v })} style={{ width: 120 }}
          options={(status?.chains || []).map((c) => ({ value: c, label: c }))} />
        <Select value={side.command} onChange={(v) => side.set({ command: v })} style={{ width: 140 }}
          options={(status?.allowed_commands || []).map((c) => ({ value: c, label: c }))} />
        <Button size="small" icon={<PlayCircleOutlined />} loading={side.running} onClick={side.run}>Run</Button>
      </Space>
      <Input addonBefore="target" size="small" value={side.target}
        onChange={(e) => side.set({ target: e.target.value })} style={{ marginBottom: 10 }} />
      <LogView lines={side.lines} height={280} />
    </Card>
  )
}

export default function DefenseAB({ status }) {
  const [a, setA] = useState({ lines: [], running: false, chain: 'chain_a', command: 'id', target: '' })
  const [b, setB] = useState({ lines: [], running: false, chain: 'chain_a', command: 'id', target: '' })
  const [defLog, setDefLog] = useState([])
  const [defRunning, setDefRunning] = useState(false)
  const [alerts, setAlerts] = useState([])
  const [checked, setChecked] = useState([])

  // Default targets once status arrives: A = vulnerable build, B = patched build.
  useEffect(() => {
    if (!status) return
    setA((p) => (p.target ? p : { ...p, target: status.lab_url || '' }))
    setB((p) => (p.target ? p : { ...p, target: status.patched_url || '' }))
  }, [status])

  const refreshDetections = async () => {
    try { const d = await getDetections(); setAlerts(d.alerts || []); setChecked(d.checked || []) } catch { /* lab may be down */ }
  }
  useEffect(() => { refreshDetections(); const t = setInterval(refreshDetections, 5000); return () => clearInterval(t) }, [])

  const toggleDefense = (action) => {
    setDefRunning(true)
    setDefLog([`[console] defense overlay: ${action}`])
    runStream(`/api/defense/${action}`, {
      onLine: (ev) => setDefLog((l) => [...l, ev.text]),
      onEnd: () => { setDefRunning(false); refreshDetections() },
      onError: () => { setDefRunning(false); setDefLog((l) => [...l, '[console] stream error']) },
    })
  }

  const makeRun = (state, setState) => () => {
    setState((p) => ({ ...p, running: true, lines: [] }))
    const q = `command=${encodeURIComponent(state.command)}&target=${encodeURIComponent(state.target)}`
    runStream(`/api/chain/${state.chain}?${q}`, {
      onStart: (ev) => setState((p) => ({ ...p, lines: [`[console] ${ev.argv.join(' ')}`] })),
      onLine: (ev) => setState((p) => ({ ...p, lines: [...p.lines, ev.text] })),
      onEnd: () => { setState((p) => ({ ...p, running: false })); refreshDetections() },
      onError: () => setState((p) => ({ ...p, running: false, lines: [...p.lines, '[console] stream error'] })),
    })
  }

  const sideA = { ...a, set: (patch) => setA((p) => ({ ...p, ...patch })), run: makeRun(a, setA) }
  const sideB = { ...b, set: (patch) => setB((p) => ({ ...p, ...patch })), run: makeRun(b, setB) }

  const columns = [
    { title: 'Source', dataIndex: 'source', width: 110, render: (s) => <Tag color={s === 'suricata' ? 'geekblue' : 'volcano'}>{s}</Tag> },
    { title: 'Alert', dataIndex: 'line', ellipsis: true },
  ]

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Alert
        type="info"
        showIcon
        message="Two ways to show the defense"
        description="Reliable and out of the box: run the SAME chain and command against the vulnerable build (A, 8.2.34) and the patched build (B, 8.2.35). The patch is the defense, and this always demos. Optional: if you build a ModSecurity / mitigation overlay, toggle it below and watch the detection alerts."
      />

      <Card title="Optional: ModSecurity / mitigation overlay" size="small">
        <Space wrap>
          <Button type="primary" icon={<SafetyOutlined />} loading={defRunning} onClick={() => toggleDefense('enable')}>
            Apply overlay
          </Button>
          <Button loading={defRunning} onClick={() => toggleDefense('disable')}>Remove overlay</Button>
        </Space>
        <div style={{ marginTop: 10 }}><LogView lines={defLog} height={120} /></div>
      </Card>

      <Row gutter={16}>
        <Col span={12}>
          <Side title="A: vulnerable" badge={<Tag color="error">8.2.34</Tag>} status={status} side={sideA} />
        </Col>
        <Col span={12}>
          <Side title="B: patched / defended" badge={<Tag color="success">8.2.35</Tag>} status={status} side={sideB} />
        </Col>
      </Row>

      <Card
        title="Detection alerts (live tail)"
        size="small"
        extra={<Text type="secondary" style={{ fontSize: 12 }}>polling 5s</Text>}
      >
        {alerts.length === 0 && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 12 }}
            message="No alerts yet"
            description={`Checked: ${checked.join(', ') || 'n/a'}. Empty is honest, not a bug. Alerts appear once a ModSecurity / Suricata log receives hits (needs the overlay).`}
          />
        )}
        <Table size="small" rowKey={(r, i) => i} dataSource={alerts} columns={columns} pagination={{ pageSize: 8 }} />
      </Card>
    </Space>
  )
}
