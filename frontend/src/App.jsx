import { useState, useEffect } from 'react'
import { Layout, Menu, Typography, Tag, Space, Spin, Result } from 'antd'
import {
  DashboardOutlined, CheckSquareOutlined, ThunderboltOutlined,
  SafetyOutlined, FileSearchOutlined, SafetyCertificateOutlined, CloseCircleFilled,
  CloudServerOutlined,
} from '@ant-design/icons'
import { getStatus } from './api'
import LabStatus from './components/LabStatus'
import TargetControl from './components/TargetControl'
import VerifyLadder from './components/VerifyLadder'
import ChainRunner from './components/ChainRunner'
import DefenseAB from './components/DefenseAB'
import EvidenceLog from './components/EvidenceLog'

const { Header, Sider, Content } = Layout
const { Title, Text } = Typography

const MENU = [
  { key: 'status', icon: <DashboardOutlined />, label: 'Lab status' },
  { key: 'target', icon: <CloudServerOutlined />, label: 'Target' },
  { key: 'verify', icon: <CheckSquareOutlined />, label: 'Verify ladder' },
  { key: 'chain', icon: <ThunderboltOutlined />, label: 'Chain runner' },
  { key: 'defense', icon: <SafetyOutlined />, label: 'Defense A/B' },
  { key: 'evidence', icon: <FileSearchOutlined />, label: 'Evidence' },
]

export default function App() {
  const [page, setPage] = useState('status')
  const [status, setStatus] = useState(null)
  const [err, setErr] = useState(false)

  const poll = async () => {
    try { setStatus(await getStatus()); setErr(false) }
    catch { setErr(true) }
  }
  useEffect(() => { poll(); const t = setInterval(poll, 6000); return () => clearInterval(t) }, [])

  const isoBadge = !status ? null : status.isolated
    ? <Tag icon={<SafetyCertificateOutlined />} color="success">ISOLATED</Tag>
    : <Tag icon={<CloseCircleFilled />} color="error">EGRESS REACHABLE</Tag>

  const render = () => {
    if (err && !status) {
      return (
        <Result
          status="warning"
          title="Backend not reachable"
          subTitle="Start it with:  cd backend && uvicorn app:app --host 127.0.0.1 --port 8000"
        />
      )
    }
    if (!status) return <div style={{ textAlign: 'center', paddingTop: 80 }}><Spin size="large" /></div>
    switch (page) {
      case 'target': return <TargetControl status={status} />
      case 'verify': return <VerifyLadder status={status} />
      case 'chain': return <ChainRunner status={status} />
      case 'defense': return <DefenseAB status={status} />
      case 'evidence': return <EvidenceLog />
      default: return <LabStatus status={status} />
    }
  }

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider theme="dark" width={220} style={{ borderRight: '1px solid #1f2a3a' }}>
        <div style={{ padding: '18px 16px', borderBottom: '1px solid #1f2a3a' }}>
          <Title level={5} style={{ margin: 0, color: '#e2e8f0' }}>PHP2Shell</Title>
          <Text type="secondary" style={{ fontSize: 12 }}>Lab Console</Text>
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[page]}
          onClick={(e) => setPage(e.key)}
          items={MENU}
          style={{ borderInlineEnd: 'none' }}
        />
      </Sider>
      <Layout>
        <Header style={{
          background: '#0b0f17', borderBottom: '1px solid #1f2a3a',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingInline: 24,
        }}>
          <Space>
            <Text strong style={{ color: '#e2e8f0' }}>CVE-2026-109618 / 109619</Text>
            <Text type="secondary" style={{ fontSize: 12 }}>offline sandbox, public PoC analysis</Text>
          </Space>
          <Space>
            {status?.lab_up ? <Tag color="success">lab up</Tag> : <Tag color="error">lab down</Tag>}
            {isoBadge}
          </Space>
        </Header>
        <Content style={{ padding: 24, overflow: 'auto' }}>
          {render()}
        </Content>
      </Layout>
    </Layout>
  )
}
