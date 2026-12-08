import { useState, useEffect } from 'react'
import { Card, Table, Button, Drawer, Input, Space, Typography, Tag } from 'antd'
import { ReloadOutlined, FileSearchOutlined, FilterOutlined } from '@ant-design/icons'
import { getEvidence, getEvidenceLog } from '../api'
import LogView from './LogView'

const { Text } = Typography

export default function EvidenceLog() {
  const [runs, setRuns] = useState([])
  const [dir, setDir] = useState('')
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState(null)
  const [logLines, setLogLines] = useState([])
  const [filter, setFilter] = useState('')
  const [loading, setLoading] = useState(false)

  const refresh = async () => {
    setLoading(true)
    try { const d = await getEvidence(); setRuns(d.runs || []); setDir(d.dir || '') } catch { /* backend down */ }
    setLoading(false)
  }
  useEffect(() => { refresh() }, [])

  const view = async (name) => {
    setCurrent(name); setOpen(true); setLogLines(['[console] loading...'])
    try { const d = await getEvidenceLog(name); setLogLines(d.log.split('\n')) }
    catch { setLogLines(['[console] could not load run.log']) }
  }

  const columns = [
    { title: 'Run', dataIndex: 'name', render: (n) => <Text code>{n}</Text> },
    { title: 'Size', dataIndex: 'size', width: 120, render: (s) => <Tag>{s} B</Tag> },
    {
      title: '', width: 100, render: (_, r) => (
        <Button size="small" icon={<FileSearchOutlined />} onClick={() => view(r.name)}>View</Button>
      ),
    },
  ]

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Card
        title="Evidence runs"
        size="small"
        extra={<Button size="small" icon={<ReloadOutlined />} loading={loading} onClick={refresh}>Refresh</Button>}
      >
        <Text type="secondary" style={{ fontSize: 12 }}>
          Every run is teed to {dir || 'evidence/'} with argv, timestamp and full output. Screenshot or attach these to your report.
        </Text>
        <div style={{ marginTop: 12 }}>
          <Table size="small" rowKey="name" dataSource={runs} columns={columns} pagination={{ pageSize: 10 }} />
        </div>
      </Card>

      <Drawer
        title={<Space><FileSearchOutlined />{current}</Space>}
        width={760}
        open={open}
        onClose={() => setOpen(false)}
      >
        <Input
          prefix={<FilterOutlined />}
          placeholder="Filter lines (e.g. HTTP, PASS, 200, session)"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          allowClear
          style={{ marginBottom: 12 }}
        />
        <LogView lines={logLines} height={560} filter={filter} />
      </Drawer>
    </Space>
  )
}
