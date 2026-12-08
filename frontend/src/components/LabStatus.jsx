import { Card, Row, Col, Tag, Descriptions, Space, Typography, Divider } from 'antd'
import {
  CheckCircleFilled, CloseCircleFilled, ApiOutlined, DatabaseOutlined,
  CloudServerOutlined, SafetyCertificateOutlined,
} from '@ant-design/icons'

const { Text } = Typography

function ServiceNode({ icon, name, sub }) {
  return (
    <Card size="small" style={{ textAlign: 'center', background: '#0f1623', borderColor: '#1f2a3a' }}>
      <div style={{ fontSize: 22, color: '#60a5fa' }}>{icon}</div>
      <div style={{ fontWeight: 600, marginTop: 4 }}>{name}</div>
      <Text type="secondary" style={{ fontSize: 12 }}>{sub}</Text>
    </Card>
  )
}

export default function LabStatus({ status }) {
  if (!status) return <Card loading />

  const labTag = status.lab_up
    ? <Tag icon={<CheckCircleFilled />} color="success">Reachable  {status.lab_detail}</Tag>
    : <Tag icon={<CloseCircleFilled />} color="error">Down  {status.lab_detail}</Tag>

  const isoTag = status.isolated
    ? <Tag icon={<SafetyCertificateOutlined />} color="success">Isolated (no egress)</Tag>
    : <Tag icon={<CloseCircleFilled />} color="error">Egress reachable, switch to Host-Only</Tag>

  const repoTag = status.poc_repo_ok
    ? <Tag color="success">present{status.commit ? `  @ ${status.commit}` : ''}</Tag>
    : <Tag color="error">not found</Tag>

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Row gutter={16}>
        <Col span={8}>
          <Card title="Sandbox" size="small">
            <Space direction="vertical">
              {labTag}
              <Text type="secondary" style={{ fontSize: 12 }}>{status.lab_url}</Text>
            </Space>
          </Card>
        </Col>
        <Col span={8}>
          <Card title="Isolation guard" size="small">
            <Space direction="vertical">
              {isoTag}
              <Text type="secondary" style={{ fontSize: 12 }}>
                Live egress probe to 1.1.1.1:53. Should fail in Host-Only.
              </Text>
            </Space>
          </Card>
        </Col>
        <Col span={8}>
          <Card title="Public PoC repo" size="small">
            <Space direction="vertical">
              {repoTag}
              <Text type="secondary" style={{ fontSize: 12 }}>{status.poc_repo}</Text>
            </Space>
          </Card>
        </Col>
      </Row>

      <Card title="Lab topology" size="small">
        <Text type="secondary" style={{ fontSize: 12 }}>
          Services expected from the lab compose. Reachability above is the live signal.
        </Text>
        <Divider style={{ margin: '12px 0' }} />
        <Row gutter={16} align="middle">
          <Col span={6}><ServiceNode icon={<ApiOutlined />} name="nginx" sub="reverse proxy :18080" /></Col>
          <Col span={1} style={{ textAlign: 'center', color: '#475569' }}>→</Col>
          <Col span={6}><ServiceNode icon={<CloudServerOutlined />} name="php-fpm" sub="Zend engine target" /></Col>
          <Col span={1} style={{ textAlign: 'center', color: '#475569' }}>+</Col>
          <Col span={6}><ServiceNode icon={<DatabaseOutlined />} name="apache mod_php" sub="handler-mismatch path" /></Col>
          <Col span={4}><ServiceNode icon={<ApiOutlined />} name="OOM path" sub={`:${status.lab_url ? status.lab_url.split(':').pop() : ''} / 18081`} /></Col>
        </Row>
      </Card>

      <Card title="CVE context" size="small">
        <Descriptions column={2} size="small">
          <Descriptions.Item label="Primary focus">CVE-2026-109619 (stale global state UAF)</Descriptions.Item>
          <Descriptions.Item label="Background">CVE-2026-109618 (OOM corruption)</Descriptions.Item>
          <Descriptions.Item label="Class">Use-after-free in Zend engine (PHP core)</Descriptions.Item>
          <Descriptions.Item label="Severity">CVSS v4.0 9.2, pre-auth RCE</Descriptions.Item>
        </Descriptions>
      </Card>
    </Space>
  )
}
