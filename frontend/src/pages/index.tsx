import {
  Alert,
  Button,
  Input,
  InputNumber,
  Popover,
  Select,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { PlusOutlined } from '@ant-design/icons';
import React, { useEffect, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { connectDevice, executeCommand, getMotors } from '../api/motor';
import type { MotorSegments, Segment } from '../types/motor';
import styles from './index.module.css';

const DEFAULT_MAX_TIME = 60;

const MOTOR_NAMES = [
  'sbrush_motor',
  'sbrush_extr_motor',
  'Steam_heat_module',
  'Steam_pump',
  'lowcost_mop_motor',
  'mop_2nd_arm',
  'roll_brush_motor',
  'roll_brush_lift',
  'fan_motor',
];

const MOTOR_COLORS = [
  '#1890ff',
  '#52c41a',
  '#faad14',
  '#f5222d',
  '#722ed1',
  '#13c2c2',
  '#eb2f96',
  '#fa8c16',
  '#a0d911',
];

function buildDefaultSegments(motors: string[], maxTime: number): MotorSegments {
  const result: MotorSegments = {};
  for (const m of motors) {
    result[m] = [[0, maxTime, 0]];
  }
  return result;
}

function maxSegCount(segments: MotorSegments): number {
  return Math.max(...Object.values(segments).map((segs) => segs.length), 1);
}

type ChartPoint = { time: number; [key: string]: number };

function findSegmentAtTime(
  motorName: string,
  time: number,
  segments: MotorSegments,
): number | null {
  const segs = segments[motorName] ?? [];
  for (let i = 0; i < segs.length; i++) {
    const [start, end] = segs[i];
    if (time >= start && time <= end) return i;
  }
  return null;
}

function buildChartData(
  segments: MotorSegments,
  motors: string[],
  maxTime: number,
): ChartPoint[] {
  const timeMap = new Map<number, ChartPoint>();

  const getOrCreate = (t: number): ChartPoint => {
    if (!timeMap.has(t)) timeMap.set(t, { time: t });
    return timeMap.get(t)!;
  };

  getOrCreate(0);
  getOrCreate(maxTime);

  for (const motor of motors) {
    const segs = segments[motor] ?? [];
    for (const [start, end, voltage] of segs) {
      getOrCreate(start)[motor] = voltage;
      getOrCreate(end)[motor] = voltage;
    }
  }

  return Array.from(timeMap.values()).sort((a, b) => a.time - b.time);
}

interface CellEditorProps {
  seg: Segment;
  onSave: (next: Segment) => void;
  onFocus?: () => void;
  isSelected?: boolean;
}

function CellEditor({ seg, onSave, onFocus, isSelected }: CellEditorProps) {
  const [start, setStart] = useState(seg[0]);
  const [end, setEnd] = useState(seg[1]);
  const [voltage, setVoltage] = useState(seg[2]);
  const [open, setOpen] = useState(false);

  const content = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: 200 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <span style={{ width: 56 }}>开始(s):</span>
        <InputNumber
          value={start}
          min={0}
          onChange={(v) => setStart(v ?? 0)}
          style={{ flex: 1 }}
        />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <span style={{ width: 56 }}>结束(s):</span>
        <InputNumber
          value={end}
          min={0}
          onChange={(v) => setEnd(v ?? 0)}
          style={{ flex: 1 }}
        />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <span style={{ width: 56 }}>控制值:</span>
        <InputNumber
          value={voltage}
          onChange={(v) => setVoltage(v ?? 0)}
          style={{ flex: 1 }}
        />
      </div>
      <Button
        type="primary"
        size="small"
        onClick={() => {
          onSave([start, end, voltage]);
          setOpen(false);
        }}
      >
        确定
      </Button>
    </div>
  );

  return (
    <Popover content={content} trigger="click" open={open} onOpenChange={(v) => {
      setOpen(v);
      if (v && onFocus) onFocus();
    }}>
      <div style={{
        cursor: 'pointer',
        padding: '2px 4px',
        minWidth: 60,
        textAlign: 'center',
        ...(isSelected ? { backgroundColor: '#e6f4ff', border: '2px solid #1890ff', borderRadius: 4 } : {}),
      }}>
        {seg[2]}
      </div>
    </Popover>
  );
}

export default function IndexPage() {
  const [motors, setMotors] = useState<string[]>(MOTOR_NAMES);
  const [selectedMotors, setSelectedMotors] = useState<string[]>(MOTOR_NAMES);
  const [ip, setIp] = useState('');
  const [connectedIp, setConnectedIp] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState('');
  const [maxTime, setMaxTime] = useState(DEFAULT_MAX_TIME);
  const [segments, setSegments] = useState<MotorSegments>(
    buildDefaultSegments(MOTOR_NAMES, DEFAULT_MAX_TIME),
  );
  const [generatedCmd, setGeneratedCmd] = useState('');
  const [executing, setExecuting] = useState(false);
  const [execResult, setExecResult] = useState('');
  const [selectedSeg, setSelectedSeg] = useState<{ motorName: string; segIndex: number } | null>(null);
  const [editStart, setEditStart] = useState(0);
  const [editEnd, setEditEnd] = useState(0);
  const [editValue, setEditValue] = useState(0);

  useEffect(() => {
    if (selectedSeg === null) return;
    const seg = segments[selectedSeg.motorName]?.[selectedSeg.segIndex];
    if (!seg) return;
    setEditStart(seg[0]);
    setEditEnd(seg[1]);
    setEditValue(seg[2]);
  }, [selectedSeg]);

  useEffect(() => {
    getMotors()
      .then((names) => {
        setMotors(names);
        setSelectedMotors(names);
        setSegments(buildDefaultSegments(names, maxTime));
      })
      .catch(() => {});
  }, []);

  const handleConnect = async () => {
    setConnecting(true);
    setConnectError('');
    try {
      const result = await connectDevice(ip.trim());
      if (result.connected) {
        setConnectedIp(ip.trim());
      } else {
        setConnectError(result.output || '连接失败');
      }
    } catch (e: unknown) {
      setConnectError(e instanceof Error ? e.message : '连接失败');
    } finally {
      setConnecting(false);
    }
  };

  const handleMaxTimeChange = (val: number | null) => {
    const t = val ?? 1;
    setMaxTime(t);
    setSegments((prev) => {
      const next: MotorSegments = {};
      for (const m of motors) {
        next[m] = (prev[m] ?? [[0, t, 0]]).map((seg) => [seg[0], seg[1], seg[2]] as Segment);
      }
      return next;
    });
  };

  const updateSegment = (motor: string, idx: number, next: Segment) => {
    setSegments((prev) => {
      const segs = [...(prev[motor] ?? [])];
      segs[idx] = next;
      return { ...prev, [motor]: segs };
    });
  };

  const addSegment = (motor: string) => {
    setSegments((prev) => {
      const segs = [...(prev[motor] ?? [])];
      const lastEnd = segs.length > 0 ? segs[segs.length - 1][1] : 0;
      segs.push([lastEnd, maxTime, 0]);
      return { ...prev, [motor]: segs };
    });
  };

  const deleteSegment = (motor: string, idx: number) => {
    setSegments((prev) => {
      const segs = [...(prev[motor] ?? [])];
      segs.splice(idx, 1);
      return { ...prev, [motor]: segs };
    });
    setSelectedSeg(null);
  };

  const handleGenerate = () => {
    const definition: Record<string, Segment[]> = {};
    for (const motor of motors) {
      const segs = segments[motor] ?? [];
      const hasActivity = segs.some((seg) => seg[2] !== 0);
      if (hasActivity) {
        definition[motor] = segs;
      }
    }
    const defJson = JSON.stringify(definition).replace(/"/g, '\\\\\\"');
    const cmd = `avacmd clb "{\\"type\\":\\"system\\",\\"cmd\\":\\"motor_demo\\",\\"definition\\":\\"${defJson}\\"}"`;
    setGeneratedCmd(cmd);
  };

  const handleExecute = async () => {
    if (!connectedIp) {
      setExecResult('请先连接机器');
      return;
    }
    if (!generatedCmd) {
      setExecResult('请先生成命令');
      return;
    }
    setExecuting(true);
    try {
      const result = await executeCommand(connectedIp, generatedCmd);
      setExecResult(result.output);
    } catch (e: unknown) {
      setExecResult(e instanceof Error ? e.message : '执行失败');
    } finally {
      setExecuting(false);
    }
  };

  const handleReset = () => {
    setIp('');
    setConnectedIp('');
    setConnectError('');
    setMaxTime(DEFAULT_MAX_TIME);
    setSegments(buildDefaultSegments(motors, DEFAULT_MAX_TIME));
    setGeneratedCmd('');
    setExecResult('');
    setSelectedSeg(null);
  };

  useEffect(() => {
    if (selectedSeg !== null && !selectedMotors.includes(selectedSeg.motorName)) {
      setSelectedSeg(null);
    }
  }, [selectedMotors, selectedSeg]);

  const visibleMotors = motors.filter((m) => selectedMotors.includes(m));

  const chartData = buildChartData(segments, motors, maxTime);
  const segCount = maxSegCount(segments);

  const segColumns: ColumnsType<{ motorName: string }> = Array.from(
    { length: segCount },
    (_, i) => ({
      title: `段 ${i + 1}`,
      key: `seg_${i}`,
      render: (_: unknown, record: { motorName: string }) => {
        const seg = segments[record.motorName]?.[i];
        if (!seg) return <span>—</span>;
        return (
          <CellEditor
            seg={seg}
            onSave={(next) => updateSegment(record.motorName, i, next)}
            onFocus={() => setSelectedSeg({ motorName: record.motorName, segIndex: i })}
            isSelected={selectedSeg?.motorName === record.motorName && selectedSeg?.segIndex === i}
          />
        );
      },
    }),
  );

  const columns: ColumnsType<{ motorName: string }> = [
    {
      title: '电机名称',
      dataIndex: 'motorName',
      key: 'motorName',
      fixed: 'left',
      width: 180,
    },
    ...segColumns,
    {
      title: '操作',
      key: 'actions',
      render: (_: unknown, record: { motorName: string }) => (
        <Button
          icon={<PlusOutlined />}
          size="small"
          onClick={() => addSegment(record.motorName)}
        >
          添加段
        </Button>
      ),
    },
  ];

  const tableData = visibleMotors.map((m) => ({ motorName: m, key: m }));

  return (
    <div className={styles.container}>
      <div className={styles.connectRow}>
        <Input
          placeholder="输入机器 IP"
          value={ip}
          onChange={(e) => setIp(e.target.value)}
          style={{ width: 200 }}
          onPressEnter={handleConnect}
        />
        <Button type="primary" onClick={handleConnect} loading={connecting}>
          连接
        </Button>
        {connectedIp ? (
          <Tag color="success">已连接 {connectedIp}</Tag>
        ) : (
          <Tag color="default">未连接</Tag>
        )}
      </div>

      {connectError && (
        <Alert
          message={connectError}
          type="error"
          showIcon
          closable
          onClose={() => setConnectError('')}
          style={{ marginBottom: 16 }}
        />
      )}

      <div className={styles.timeRangeRow}>
        <span>时间范围：0 到</span>
        <InputNumber
          value={maxTime}
          min={1}
          max={3600}
          onChange={handleMaxTimeChange}
        />
        <span>秒</span>
      </div>

      <div className={styles.timeRangeRow}>
        <span>显示电机：</span>
        <Select
          mode="multiple"
          style={{ minWidth: 300, flex: 1 }}
          options={motors.map((m) => ({ label: m, value: m }))}
          value={selectedMotors}
          onChange={setSelectedMotors}
          placeholder="选择要显示的电机"
          maxTagCount="responsive"
        />
      </div>

      <div className={styles.commandArea}>
        {visibleMotors.map((motor) => {
          const idx = motors.indexOf(motor);
          const isLast = motor === visibleMotors[visibleMotors.length - 1];
          return (
            <div key={motor} style={{ width: '100%' }}>
              <ResponsiveContainer width="100%" height={isLast ? 120 : 90}>
                <LineChart
                  data={chartData}
                  margin={{ top: 5, right: 20, bottom: isLast ? 25 : 0, left: 20 }}
                  onClick={(e) => {
                    const time = parseFloat(e?.activeLabel ?? '');
                    if (isNaN(time)) return;
                    const segIndex = findSegmentAtTime(motor, time, segments);
                    if (segIndex === null) {
                      setSelectedSeg(null);
                      return;
                    }
                    setSelectedSeg((prev) =>
                      prev?.motorName === motor && prev?.segIndex === segIndex
                        ? null
                        : { motorName: motor, segIndex },
                    );
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="time"
                    type="number"
                    domain={[0, maxTime]}
                    allowDataOverflow
                    tickCount={10}
                    hide={!isLast}
                    label={
                      isLast
                        ? { value: '时间 (s)', position: 'insideBottomRight', offset: -10 }
                        : undefined
                    }
                  />
                  <YAxis
                    label={{ value: '控制值', angle: -90, position: 'insideLeft' }}
                  />
                  <Tooltip />
                  <Legend />
                  <Line
                    type="stepAfter"
                    dataKey={motor}
                    stroke={MOTOR_COLORS[idx % MOTOR_COLORS.length]}
                    strokeWidth={2.5}
                    dot={false}
                    isAnimationActive={false}
                    strokeOpacity={
                      selectedSeg === null || selectedSeg.motorName === motor ? 1 : 0.3
                    }
                  />
                  {selectedSeg?.motorName === motor && (() => {
                    const seg = segments[motor]?.[selectedSeg.segIndex];
                    return seg ? (
                      <ReferenceArea
                        x1={seg[0]}
                        x2={seg[1]}
                        fill={MOTOR_COLORS[idx % MOTOR_COLORS.length]}
                        fillOpacity={0.2}
                        stroke={MOTOR_COLORS[idx % MOTOR_COLORS.length]}
                        strokeOpacity={0.5}
                      />
                    ) : null;
                  })()}
                </LineChart>
              </ResponsiveContainer>
            </div>
          );
        })}
      </div>

      {selectedSeg !== null && (() => {
        const motorIdx = motors.indexOf(selectedSeg.motorName);
        const color = MOTOR_COLORS[motorIdx % MOTOR_COLORS.length];
        return (
          <div className={styles.editPanel}>
            <Tag color={color}>{selectedSeg.motorName}</Tag>
            <span>开始(s):</span>
            <InputNumber value={editStart} min={0} onChange={(v) => setEditStart(v ?? 0)} style={{ width: 90 }} />
            <span>结束(s):</span>
            <InputNumber value={editEnd} min={0} onChange={(v) => setEditEnd(v ?? 0)} style={{ width: 90 }} />
            <span>控制值:</span>
            <InputNumber value={editValue} onChange={(v) => setEditValue(v ?? 0)} style={{ width: 90 }} />
            <Button type="primary" size="small" onClick={() => {
              updateSegment(selectedSeg.motorName, selectedSeg.segIndex, [editStart, editEnd, editValue]);
              const segsAfter = segments[selectedSeg.motorName] ?? [];
              if (selectedSeg.segIndex >= segsAfter.length) setSelectedSeg(null);
            }}>
              保存修改
            </Button>
            <Button danger size="small" onClick={() => deleteSegment(selectedSeg.motorName, selectedSeg.segIndex)}>
              删除此段
            </Button>
            <Button size="small" onClick={() => setSelectedSeg(null)}>
              取消选择
            </Button>
          </div>
        );
      })()}

      <Table
        columns={columns}
        dataSource={tableData}
        pagination={false}
        scroll={{ x: 'max-content' }}
        size="small"
        bordered
        style={{ marginTop: 16 }}
      />

      <div className={styles.actionRow}>
        <Button type="primary" onClick={handleGenerate}>
          生成命令
        </Button>
        <Button onClick={handleExecute} loading={executing}>
          执行
        </Button>
        <Button danger onClick={handleReset}>
          重置
        </Button>
      </div>

      {generatedCmd && (
        <div className={styles.commandArea}>
          <Typography.Text strong>生成的命令：</Typography.Text>
          <Input.TextArea
            value={generatedCmd}
            readOnly
            autoSize={{ minRows: 3, maxRows: 8 }}
            style={{ marginTop: 8, fontFamily: 'monospace' }}
          />
          <Typography.Paragraph
            copyable={{ text: generatedCmd }}
            style={{ marginTop: 4 }}
          >
            复制命令
          </Typography.Paragraph>
        </div>
      )}

      {execResult && (
        <div>
          <Typography.Text strong>执行结果：</Typography.Text>
          <pre className={styles.resultArea}>{execResult}</pre>
        </div>
      )}
    </div>
  );
}
