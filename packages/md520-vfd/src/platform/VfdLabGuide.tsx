/**
 * 场景内实验指导抽屉：右侧浮层，默认收成一个按钮，展开后可一边查步骤一边做实验。
 *
 * - 数据来自 docs/generate-lab-guide.cjs 生成的 labGuide.generated.ts，与打印版手册同源；
 * - 只列操作步骤和观察点，不做完成判定、不划线、不记录勾选；
 * - 只记住当前选中的实验编号到 localStorage，纯本地 UI，不写 store、不广播、观众零上行；
 * - 挂在变频器自己的 VfdSceneWrapper 里，不改平台壳、不占左侧 528px 真机面板、不影响其它设备；
 * - 默认折叠，3D 场景与面板布局逐像素不变；随时可收起或打开打印版手册。
 */
import { useMemo, useState, type CSSProperties } from 'react';
import {
  LABS, APPENDIX_LABS, LAB_GROUPS, LAB_GROUP_ORDER, LAB_GROUP_COLOR,
  KEY_GUIDE, MODE_GUIDE, MENU_GUIDE, AREA_GUIDE,
  type LabEntry,
} from '../constants/labGuide.generated';

const STORAGE_KEY = 'md520-lab-guide-v1';

function loadCurrent(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { current?: number } | number;
      const n = typeof parsed === 'number' ? parsed : parsed?.current;
      if (typeof n === 'number' && n >= 1 && n <= LABS.length) return n;
    }
  } catch {
    // 隐私模式 / 存储被禁用时退回第一项
  }
  return 1;
}

/** 把步骤里的 `F0-08` 这类反引号片段渲染成行内 code，其余保持普通文字 */
function richText(text: string) {
  return text.split(/`([^`]+)`/g).map((part, i) => (
    i % 2 === 1
      ? <code key={i} style={{ background: 'rgba(148,163,184,.18)', padding: '0 3px', borderRadius: 3 }}>{part}</code>
      : <span key={i}>{part}</span>
  ));
}

export function VfdLabGuide() {
  const [current, setCurrent] = useState<number>(loadCurrent);
  const [open, setOpen] = useState(false);
  const [showList, setShowList] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [query, setQuery] = useState('');

  const lab: LabEntry = LABS.find((l) => l.n === current) ?? LABS[0];

  const goTo = (n: number) => {
    if (n < 1 || n > LABS.length) return;
    setCurrent(n);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ current: n })); } catch { /* ignore */ }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return LABS;
    return LABS.filter((l) => [l.name, l.goal, l.expect, l.mode, LAB_GROUPS[l.g]]
      .join(' ').toLowerCase().includes(q));
  }, [query]);

  const card: CSSProperties = {
    background: 'rgba(30,41,59,.97)',
    border: '1px solid rgba(100,116,139,.45)',
    borderRadius: 14,
    color: '#e2e8f0',
  };

  return (
    <div
      data-dt-vfd-lab
      data-dt-vfd-lab-open={open ? '1' : '0'}
      data-dt-vfd-lab-current={lab.n}
      style={{
        position: 'absolute', top: 12, right: 12, bottom: 12, zIndex: 30, fontSize: 12,
        display: 'flex', flexDirection: 'column', alignItems: 'flex-end', pointerEvents: 'none',
      }}
    >
      {!open ? (
        <button
          type="button"
          aria-label="实验指导"
          data-dt-vfd-lab-toggle
          onClick={() => setOpen(true)}
          style={{
            padding: '8px 12px', borderRadius: 10, cursor: 'pointer',
            background: 'rgba(30,41,59,.95)', border: '1px solid rgba(100,116,139,.5)',
            color: '#e2e8f0', boxShadow: '0 4px 14px rgba(0,0,0,.28)', pointerEvents: 'auto',
          }}
        >
          实验指导 · {LABS.length} 项
        </button>
      ) : (
        <div
          data-dt-vfd-lab-panel
          style={{
            ...card,
            width: 'min(360px, calc(100vw - 24px))',
            maxHeight: '100%',
            display: 'flex', flexDirection: 'column', overflow: 'hidden',
            pointerEvents: 'auto',
            boxShadow: '0 12px 34px rgba(0,0,0,.42)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', borderBottom: '1px solid rgba(100,116,139,.35)', flexShrink: 0 }}>
            <b style={{ fontSize: 13 }}>实验指导</b>
            <span style={{ color: '#94a3b8' }}>{lab.n} / {LABS.length}</span>
            <button
              type="button"
              aria-label="收起实验指导"
              data-dt-vfd-lab-toggle
              onClick={() => setOpen(false)}
              style={{ marginLeft: 'auto', padding: '3px 8px', borderRadius: 6, cursor: 'pointer', background: 'rgba(71,85,105,.6)', border: '1px solid rgba(100,116,139,.5)', color: '#e2e8f0' }}
            >
              收起
            </button>
          </div>

          <div style={{ padding: '10px 12px', borderBottom: '1px solid rgba(100,116,139,.35)', display: 'flex', flexDirection: 'column', gap: 7, flexShrink: 0 }}>
            <select
              aria-label="选择实验"
              data-dt-vfd-lab-select
              value={lab.n}
              onChange={(e) => goTo(Number(e.target.value))}
              style={{ width: '100%', padding: '5px 6px', borderRadius: 6, background: '#0f172a', color: '#e2e8f0', border: '1px solid rgba(100,116,139,.5)' }}
            >
              {LAB_GROUP_ORDER.map((g) => (
                <optgroup key={g} label={`${g} ${LAB_GROUPS[g]}`}>
                  {LABS.filter((l) => l.g === g).map((l) => (
                    <option key={l.n} value={l.n}>{l.n} {l.name}</option>
                  ))}
                </optgroup>
              ))}
            </select>
            <input
              aria-label="搜索实验"
              data-dt-vfd-lab-search
              value={query}
              placeholder="搜索实验名称 / 参数 / 预期现象"
              onChange={(e) => setQuery(e.target.value)}
              style={{ width: '100%', padding: '5px 7px', borderRadius: 6, background: '#0f172a', color: '#e2e8f0', border: '1px solid rgba(100,116,139,.5)' }}
            />
            <button
              type="button"
              aria-label="实验编号列表"
              onClick={() => setShowList((v) => !v)}
              style={{ alignSelf: 'flex-start', padding: '2px 8px', borderRadius: 6, cursor: 'pointer', background: 'rgba(71,85,105,.5)', border: '1px solid rgba(100,116,139,.5)', color: '#cbd5e1' }}
            >
              {showList ? '收起编号' : `全部 ${LABS.length} 项`}
            </button>
            {showList && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 4 }}>
                {filtered.map((l) => (
                  <button
                    key={l.n}
                    type="button"
                    aria-label={`实验 ${l.n}`}
                    onClick={() => goTo(l.n)}
                    style={{
                      padding: '3px 0', borderRadius: 5, cursor: 'pointer',
                      background: l.n === lab.n ? '#1d4ed8' : 'rgba(71,85,105,.45)',
                      color: '#e2e8f0', border: '1px solid rgba(100,116,139,.45)',
                    }}
                  >
                    {l.n}
                  </button>
                ))}
              </div>
            )}
            <div data-dt-vfd-lab-appendix-note style={{ color: '#94a3b8', fontSize: 10 }}>
              正文只列 {LABS.length} 项核心；另有 {APPENDIX_LABS.length} 项拓展见打印版附录。
            </div>
          </div>

          <div style={{ padding: '8px 12px', borderBottom: '1px solid rgba(100,116,139,.35)', flexShrink: 0 }}>
            <button
              type="button"
              aria-label="面板按键对照"
              data-dt-vfd-lab-guide
              onClick={() => setShowGuide((v) => !v)}
              style={{ padding: '2px 8px', borderRadius: 6, cursor: 'pointer', background: 'rgba(71,85,105,.5)', border: '1px solid rgba(100,116,139,.5)', color: '#cbd5e1' }}
            >
              {showGuide ? '收起按键对照' : 'PRG 是哪个键？按键对照'}
            </button>
            {showGuide && (
              <div data-dt-vfd-lab-guide-body style={{ marginTop: 7, fontSize: 11, lineHeight: 1.55 }}>
                <div style={{ color: '#93c5fd', marginBottom: 3 }}>
                  运行模式：{MODE_GUIDE.map((m) => `${m.mode}＝${m.meaning.split('。')[0]}`).join('；')}
                </div>
                <div style={{ color: '#94a3b8', marginBottom: 4 }}>
                  三级菜单：{MENU_GUIDE.map((m) => m.level).join(' → ')}，每层 OK 进一级、PRG 退一级
                </div>
                <div style={{ color: '#94a3b8', margin: '4px 0' }}>
                  主/辅显示区：{AREA_GUIDE.map((a) => `${a.area}＝${a.see.split('；')[0]}`).join('；')}
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <tbody>
                    {KEY_GUIDE.map((k) => (
                      <tr key={k.code} style={{ borderBottom: '1px solid rgba(100,116,139,.25)' }}>
                        <td style={{ padding: '2px 4px', color: '#fbbf24', fontFamily: 'monospace', whiteSpace: 'nowrap' }}>{k.code}</td>
                        <td style={{ padding: '2px 4px', textAlign: 'center', fontSize: 14 }}>{k.face}</td>
                        <td style={{ padding: '2px 4px', color: '#cbd5e1', whiteSpace: 'nowrap' }}>{k.name}</td>
                        <td style={{ padding: '2px 4px', color: '#94a3b8' }}>{k.where}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div style={{ color: '#94a3b8', marginTop: 4 }}>悬停按键可看「代号 · 符号 · 中文名」；完整作用见打印版「开始之前」。</div>
              </div>
            )}
          </div>

          <div data-dt-vfd-lab-card style={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', padding: '10px 12px', lineHeight: 1.65 }}>
            <div style={{ marginBottom: 8 }}>
              <span style={{ display: 'inline-block', padding: '1px 7px', borderRadius: 10, marginRight: 6, color: '#fff', background: LAB_GROUP_COLOR[lab.g] }}>
                {lab.g} {LAB_GROUPS[lab.g]}
              </span>
              <span style={{ color: '#94a3b8' }}>{lab.mode}</span>
              {lab.pre.length > 0 && (
                <div style={{ marginTop: 2, color: '#94a3b8', fontSize: 10 }}>
                  前置：{lab.pre.map((n) => `实验 ${n} ${LABS.find((x) => x.n === n)?.name ?? ''}`).join('、')}
                </div>
              )}
              <div style={{ fontSize: 13, fontWeight: 600, marginTop: 5 }}>实验 {lab.n} {lab.name}</div>
            </div>

            <p style={{ margin: '6px 0' }}><b>目的</b> {richText(lab.goal)}</p>

            <div style={{ margin: '6px 0' }}>
              <b>步骤</b>
              <ol style={{ margin: '5px 0 6px 0', padding: 0, listStyle: 'none' }}>
                {lab.steps.map((stepText, i) => (
                  <li key={i} data-dt-vfd-lab-step={i}
                    style={{ marginBottom: 6, display: 'flex', gap: 6, alignItems: 'flex-start',
                      paddingLeft: 5, borderLeft: '2px solid rgba(100,116,139,.35)' }}>
                    <span aria-hidden="true" style={{ flexShrink: 0, color: '#93c5fd', fontFamily: 'monospace' }}>{String(i + 1).padStart(2, '0')}</span>
                    <span>{richText(stepText)}</span>
                  </li>
                ))}
              </ol>
            </div>

            <p data-dt-vfd-lab-expect style={{ margin: '6px 0', padding: '6px 8px', borderRadius: 7, background: 'rgba(16,122,86,.18)', border: '1px solid rgba(16,122,86,.45)' }}>
              <b>预期现象</b> {richText(lab.expect)}
            </p>
            <p style={{ margin: '6px 0' }}><b>观察窗口</b> {richText(lab.watch)}</p>
            <p style={{ margin: '6px 0', color: '#fcd34d' }}><b>易错点</b> {richText(lab.trap)}</p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '9px 12px', borderTop: '1px solid rgba(100,116,139,.35)', flexShrink: 0 }}>
            <button type="button" aria-label="上一个实验" onClick={() => goTo(lab.n - 1)} disabled={lab.n <= 1}
              style={{ padding: '3px 8px', borderRadius: 6, cursor: 'pointer', background: 'rgba(71,85,105,.5)', border: '1px solid rgba(100,116,139,.5)', color: '#e2e8f0' }}>上一项</button>
            <button type="button" aria-label="下一个实验" data-dt-vfd-lab-next onClick={() => goTo(lab.n + 1)} disabled={lab.n >= LABS.length}
              style={{ padding: '3px 8px', borderRadius: 6, cursor: 'pointer', background: 'rgba(71,85,105,.5)', border: '1px solid rgba(100,116,139,.5)', color: '#e2e8f0' }}>下一项</button>
            <a href="/docs/MD520实验指导书.html" target="_blank" rel="noreferrer"
              style={{ marginLeft: 'auto', color: '#93c5fd' }}>打印版</a>
          </div>
        </div>
      )}
    </div>
  );
}
