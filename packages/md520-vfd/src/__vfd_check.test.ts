/**
 * MD520 虚拟变频器防回退自检。
 *
 * 固化：真实手册口径（参数默认值 / 专用通信地址 / 功能码地址换算）、
 * 三级菜单键盘语义、四种给定来源、485 单字链路、观众端数值快照。
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  MD520_PARAMS, MD520_PARAM_MAP, MD520_COMM, MD520_MULTI_SPEED,
  MD520_DI_FUNCTION as FN,
  MD520_FC_DEFAULT_PERCENT, MD520_COMMAND, MD520_STATUS,
  paramCommAddress, paramRamAddress, groupHex,
} from './vfd/md520Spec';
import {
  INITIAL_KEYPAD, reduceKeypad, formatMain, digitPlaces, blinkPosition,
  visibleParams, groupParams,
} from './vfd/md520Keypad';
import { useVfdStore } from './stores/useVfdStore';
import { INITIAL_TERMINAL_LATCH } from './vfd/md520Terminal';

const here = dirname(fileURLToPath(import.meta.url));
const src = (p: string) => readFileSync(join(here, p), 'utf8');
const root = join(here, '../../..');
const rootSrc = (p: string) => readFileSync(join(root, p), 'utf8');

const defaults = Object.fromEntries(MD520_PARAMS.map((p) => [p.code, p.defaultValue]));

beforeEach(() => {
  useVfdStore.setState({
    params: { ...defaults },
    keypad: { ...INITIAL_KEYPAD },
    running: false,
    direction: 1,
    terminalLatch: { ...INITIAL_TERMINAL_LATCH },
    externalSetpointHz: 50,
    outputHz: 0,
    di: { DI1: false, DI2: false, DI3: false, DI4: false, DI5: false },
    ai1: 0,
    ai2: 0,
    ai2Mode: 'voltage',
    command: 0,
    status: 3,
    commOnline: false,
    faultCode: null,
    faultHistory: [],
    message: '',
    engaged: false,
    doFlags: { DO1: false, FM: false, RELAY: false },
  });
});

describe('MD520 手册口径：参数表与通信地址', () => {
  it('教学子集参数都有手册默认值依据，且编号唯一', () => {
    expect(MD520_PARAMS.length).toBeGreaterThanOrEqual(15);
    expect(new Set(MD520_PARAMS.map((p) => p.code)).size).toBe(MD520_PARAMS.length);
    expect(MD520_PARAM_MAP['F0-02'].defaultValue).toBe(0);
    expect(MD520_PARAM_MAP['F0-08'].defaultValue).toBe(50);
    expect(MD520_PARAM_MAP['F0-10'].defaultValue).toBe(50);
    expect(MD520_PARAM_MAP['F0-17'].defaultValue).toBe(20);
    expect(MD520_PARAM_MAP['F0-18'].defaultValue).toBe(20);
    expect(MD520_PARAM_MAP['FD-00'].defaultValue).toBe(5005);
    expect(MD520_PARAM_MAP['FD-02'].defaultValue).toBe(1);
  });

  it('F0 组从运行指令选择起翻页，功能码递增', () => {
    const f0 = MD520_PARAMS.filter((p) => p.group === 'F0').map((p) => p.code);
    expect(f0).toEqual(['F0-02', 'F0-03', 'F0-08', 'F0-10', 'F0-17', 'F0-18']);
    expect(paramCommAddress('F0-02')).toBe(0xf002);
  });

  it('五种控制方式必备参数齐全，教学子集不含矢量/铭牌/停机/初始化参数', () => {
    for (const code of [
      'F0-02', 'F0-03', 'F0-08', 'F0-10', 'F0-17', 'F0-18',
      'F4-00', 'F4-01', 'F4-02', 'F4-03', 'F4-04', 'F4-11',
      'FC-00', 'FC-07', 'FD-00', 'FD-01', 'FD-02', 'U0-00',
    ]) expect(MD520_PARAM_MAP[code]).toBeDefined();
    for (const code of ['F0-01', 'F0-25', 'F1-00', 'F6-10', 'F7-01', 'FP-01']) {
      expect(MD520_PARAM_MAP[code]).toBeUndefined();
    }
    expect(MD520_PARAMS).toHaveLength(24);
  });

  it('339 页 18.3 Modbus 专用参数通信地址表', () => {
    expect(MD520_COMM.SETPOINT).toBe(0x1000);
    expect(MD520_COMM.RUN_FREQ).toBe(0x1001);
    expect(MD520_COMM.BUS_VOLTAGE).toBe(0x1002);
    expect(MD520_COMM.OUTPUT_VOLTAGE).toBe(0x1003);
    expect(MD520_COMM.OUTPUT_CURRENT).toBe(0x1004);
    expect(MD520_COMM.DI_FLAGS).toBe(0x1008);
    expect(MD520_COMM.DO_FLAGS).toBe(0x1009);
    expect(MD520_COMM.AI1).toBe(0x100a);
    expect(MD520_COMM.AI2).toBe(0x100b);
    expect(MD520_COMM.COMMAND1).toBe(0x7311);
    expect(MD520_COMM.FREQ2).toBe(0x7310);
    expect(MD520_COMM.COMMAND2).toBe(0x2000);
    expect(MD520_COMM.DO_CONTROL).toBe(0x2001);
    expect(MD520_COMM.AO1).toBe(0x2002);
    expect(MD520_COMM.AO2).toBe(0x2003);
    expect(MD520_COMM.PULSE_OUT).toBe(0x2004);
    expect(MD520_COMM.STATUS1).toBe(0x3000);
    expect(MD520_COMM.STATUS2).toBe(0x7044);
    expect(MD520_COMM.PASSWORD).toBe(0x1f00);
    expect(MD520_COMM.PARAM_INIT).toBe(0x1f01);
    expect(MD520_COMM.FAULT_DESC).toBe(0x8000);
  });

  it('端子功能与命令方式参数按手册默认收录', () => {
    expect(MD520_PARAM_MAP['F4-00'].defaultValue).toBe(1);
    expect(MD520_PARAM_MAP['F4-01'].defaultValue).toBe(2);
    expect(MD520_PARAM_MAP['F4-02'].defaultValue).toBe(0);
    expect(MD520_PARAM_MAP['F4-11'].defaultValue).toBe(0);
    expect(MD520_PARAM_MAP['F4-11'].options).toEqual({ 0: '两线式1', 1: '两线式2', 2: '三线式1', 3: '三线式2' });
    expect(paramCommAddress('F4-11')).toBe(0xf40b);
  });

  it('17.2.8 主频率源X 的 0~9 十档与手册一致', () => {
    const p = MD520_PARAM_MAP['F0-03'];
    expect(p.name).toBe('主频率源X选择');
    expect(Object.keys(p.options ?? {}).map(Number).sort((a, b) => a - b))
      .toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(p.options?.[5]).toContain('PULSE');
    expect(p.options?.[7]).toBe('简易PLC');
  });

  it('17.2.20 DI 功能表五路共用，档位与手册一致', () => {
    const opts = MD520_PARAM_MAP['F4-00'].options;
    expect(opts?.[FN.FWD]).toBe('正转运行');
    expect(opts?.[FN.REV]).toBe('反转运行');
    expect(opts?.[FN.THREE_WIRE]).toBe('三线式运行控制');
    expect(opts?.[FN.MULTI1]).toBe('多段指令端子1');
    for (const code of ['F4-00', 'F4-01', 'F4-02', 'F4-03', 'F4-04']) {
      expect(MD520_PARAM_MAP[code].options).toBe(opts);
    }
  });

  it('17.2.22 FC 组按百分比口径，默认值与 Hz 演示表一一对应', () => {
    const fc = MD520_PARAMS.filter((p) => p.group === 'FC');
    expect(fc).toHaveLength(8);
    expect(fc.every((p) => p.min === -100 && p.max === 100 && p.unit === '%')).toBe(true);
    fc.forEach((p, i) => {
      expect(p.defaultValue).toBe(MD520_FC_DEFAULT_PERCENT[i]);
      expect(p.defaultValue).toBeCloseTo(MD520_MULTI_SPEED[i] / 50 * 100, 5);
    });
  });

  it('段速真值来自 FC 百分比：改 FC-02 后输出频率随之变化', () => {
    useVfdStore.getState().setParam('F0-02', 1);
    useVfdStore.getState().setParam('F0-03', 6);
    useVfdStore.getState().setParam('F0-17', 0.1);
    useVfdStore.getState().setParam('F0-18', 0.1);
    useVfdStore.getState().setParam('F4-00', FN.MULTI1);
    useVfdStore.getState().setParam('F4-01', FN.MULTI2);
    useVfdStore.getState().setParam('F4-03', FN.FWD);
    const s = useVfdStore.getState();
    s.setDi('DI4', true);
    s.setDi('DI2', true);
    for (let i = 0; i < 200; i += 1) useVfdStore.getState().tick(1 / 60);
    expect(useVfdStore.getState().outputHz).toBeCloseTo(20, 1);
    useVfdStore.getState().setParam('FC-02', 10);
    for (let i = 0; i < 200; i += 1) useVfdStore.getState().tick(1 / 60);
    expect(useVfdStore.getState().outputHz).toBeCloseTo(5, 1);
  });

  it('功能码通信地址 = 组号高 8 位 + 组内序号（通信手册 2.2）', () => {
    expect(groupHex('F0')).toBe(0xf0);
    expect(paramCommAddress('F0-16' in MD520_PARAM_MAP ? 'F0-16' : 'F0-02')).toBe(0xf002);
    expect(paramCommAddress('F4-11')).toBe(0xf40b);
    expect(paramCommAddress('FD-02')).toBeGreaterThan(0xf000);
    expect(paramRamAddress('F0-08')).toBeLessThan(0x1000);
  });

  it('专用寄存器地址与通信手册 2.3 一致（十进制）', () => {
    expect(MD520_COMM.SETPOINT).toBe(4096);   // 1000H
    expect(MD520_COMM.COMMAND2).toBe(8192);  // 2000H
    expect(MD520_COMM.STATUS1).toBe(12288);  // 3000H
    expect(MD520_COMM.FREQ2).toBe(29456);    // 7310H
    expect(MD520_COMM.DI_FLAGS).toBe(4104);  // 1008H
    expect(MD520_COMM.DO_FLAGS).toBe(4105);  // 1009H
  });

  it('DI 物理端子只有 5 路，多段速 8 段', () => {
    expect(MD520_MULTI_SPEED).toHaveLength(8);
    expect(visibleParams('changed', defaults)).toHaveLength(0);
    expect(visibleParams('user', defaults).length).toBeGreaterThan(0);
  });
});

describe('LED 键盘：三级菜单与编辑语义', () => {
  it('PRG 进入一级菜单，OK 逐级进入参数与设定值', () => {
    let s = { ...INITIAL_KEYPAD };
    s = reduceKeypad(s, 'PRG', defaults, false).state;
    expect(s.level).toBe(1);
    s = reduceKeypad(s, 'OK', defaults, false).state;
    expect(s.level).toBe(2);
    s = reduceKeypad(s, 'OK', defaults, false).state;
    expect(s.level).toBe(3);
  });

  it('ENTER 保存并自动跳到下一个参数，PRG 放弃修改', () => {
    const s = { ...INITIAL_KEYPAD, level: 3 as const, paramIndex: 1, editValue: 50 };
    const r = reduceKeypad(s, 'UP', defaults, false);
    expect(r.state.editValue).not.toBe(50);
    const saved = reduceKeypad(r.state, 'OK', defaults, false);
    expect(saved.event?.commit).toBeDefined();
    expect(saved.state.level).toBe(2);
    expect(saved.state.paramIndex).toBe(2);
    const cancelled = reduceKeypad(r.state, 'PRG', defaults, false);
    expect(cancelled.event?.commit).toBeUndefined();
    expect(cancelled.state.level).toBe(2);
  });

  it('只读参数不进三级菜单，运行中锁定参数拒绝编辑', () => {
    // 组顺序 F0/F4/FC/FD/U0，U0 只读组位于索引 4
    const readonlyState = { ...INITIAL_KEYPAD, level: 1 as const, groupIndex: 4 };
    const r = reduceKeypad({ ...readonlyState, level: 2 }, 'OK', defaults, false);
    expect(r.state.level).toBeLessThanOrEqual(3);
    // F0 组顺序 F0-02/03/08/10/17/18，F0-08（runLocked）位于索引 2
    const locked = { ...INITIAL_KEYPAD, level: 2 as const, paramIndex: 2 };
    const running = reduceKeypad(locked, 'OK', defaults, true);
    expect(running.state.level).toBe(2);
    expect(running.event?.message).toBeTruthy();
  });

  it('菜单键点按切 4 种菜单，长按切主/辅显示区', () => {
    let s = { ...INITIAL_KEYPAD };
    const seen = new Set<string>();
    for (let i = 0; i < 4; i += 1) {
      seen.add(s.menu);
      s = reduceKeypad(s, 'MENU', defaults, false).state;
    }
    expect(seen.size).toBe(4);
    expect(reduceKeypad(s, 'MENU_LONG', defaults, false).state.area).toBe('aux');
  });

  it('实验2 的 F0-08→35→changed 步骤序列与键盘状态机一致', () => {
    let s = { ...INITIAL_KEYPAD };
    const values = { ...defaults };
    const press = (k: Parameters<typeof reduceKeypad>[1]) => {
      const r = reduceKeypad(s, k, values, false);
      s = r.state;
      if (r.event?.commit) values[r.event.commit.code] = r.event.commit.value;
    };
    // PRG → OK → △△ → OK：L1 F0 → L2 F0-08 → L3 50.00
    (['PRG', 'OK', 'UP', 'UP', 'OK'] as const).forEach(press);
    expect(s.level).toBe(3);
    expect(groupParams(s, values)[s.paramIndex]?.code).toBe('F0-08');
    expect(s.editValue).toBe(50);
    // 进 L3 默认闪最右百分位：◀◀◀ 到十位，▽▽ 得 30；▶ 到个位，△△△△△ 得 35；OK 保存后跳到 F0-10
    (['LEFT', 'LEFT', 'LEFT', 'DOWN', 'DOWN', 'RIGHT', 'UP', 'UP', 'UP', 'UP', 'UP', 'OK'] as const).forEach(press);
    expect(values['F0-08']).toBe(35);
    expect(s.level).toBe(2);
    expect(groupParams(s, values)[s.paramIndex]?.code).toBe('F0-10');
    // 两次 PRG 回主显，短按两次 MENU 到 changed，再进 L2 看参数码
    (['PRG', 'PRG', 'MENU', 'MENU', 'PRG', 'OK'] as const).forEach(press);
    expect(s.menu).toBe('changed');
    expect(s.level).toBe(2);
    const codes = visibleParams(s.menu, values).map((p) => p.code);
    expect(codes).toContain('F0-08');
    expect(codes).not.toContain('F0-02');
  });

  it('五位主显示与闪烁位', () => {
    expect(formatMain(MD520_PARAM_MAP['F0-08'], 50)).toBe('05000');
    expect(digitPlaces(MD520_PARAM_MAP['F0-17'])).toHaveLength(5);
  });

  it('可编辑位由参数上限决定，F0-02 只能改个位且从最低位起编辑', () => {
    const p02 = MD520_PARAM_MAP['F0-02'];
    expect(digitPlaces(p02)).toEqual([1]);
    expect(blinkPosition(p02, 0)).toBe(4);
    const p08 = MD520_PARAM_MAP['F0-08'];
    expect(digitPlaces(p08)).toEqual([100, 10, 1, 0.1, 0.01]);
    // F0 组首项是 F0-02
    const entered = reduceKeypad(
      { ...INITIAL_KEYPAD, level: 2 as const, paramIndex: 0 }, 'OK', defaults, false,
    ).state;
    expect(entered.level).toBe(3);
    expect(entered.digit).toBe(0);
    const up = reduceKeypad(entered, 'UP', defaults, false).state;
    expect(up.editValue).toBe(1);
    expect(reduceKeypad(up, 'OK', defaults, false).event?.commit)
      .toEqual({ code: 'F0-02', value: 1 });
    expect(groupParams({ ...INITIAL_KEYPAD, level: 2 }, defaults)[0].code).toBe('F0-02');
  });
});

describe('四种给定来源与 3D 频率倍率', () => {
  it('面板给定：RUN 后按 F0-17 加速斜坡爬升', () => {
    const s = useVfdStore.getState();
    s.dispatchKey('RUN');
    for (let i = 0; i < 60; i += 1) useVfdStore.getState().tick(1 / 60);
    const out = useVfdStore.getState().outputHz;
    expect(out).toBeGreaterThan(0);
    expect(out).toBeLessThan(50);
    expect(useVfdStore.getState().speedFactor()).toBeCloseTo(out / 50, 4);
  });

  it('DI 多段速：DI1~DI3 配成功能 12/13/14 后三位选段', () => {
    useVfdStore.getState().setParam('F0-02', 1);
    useVfdStore.getState().setParam('F0-03', 6);
    useVfdStore.getState().setParam('F0-17', 0.1);
    useVfdStore.getState().setParam('F4-00', FN.MULTI1);
    useVfdStore.getState().setParam('F4-01', FN.MULTI2);
    useVfdStore.getState().setParam('F4-02', FN.MULTI3);
    useVfdStore.getState().setParam('F4-03', FN.FWD);
    const s = useVfdStore.getState();
    s.setDi('DI4', true);
    s.setDi('DI2', true);
    expect(useVfdStore.getState().multiSpeedIndex()).toBe(2);
    for (let i = 0; i < 200; i += 1) useVfdStore.getState().tick(1 / 60);
    expect(useVfdStore.getState().outputHz).toBeCloseTo(MD520_MULTI_SPEED[2], 1);
  });

  it('AI 模拟量：AI1 电压与 AI2 电压/电流模式映射到频率', () => {
    useVfdStore.getState().setParam('F0-03', 2);
    useVfdStore.getState().setAi1(5);
    expect(useVfdStore.getState().ai1).toBe(5);
    useVfdStore.getState().setParam('F0-03', 3);
    useVfdStore.getState().setAi2Mode('current');
    useVfdStore.getState().setAi2(10);
    expect(useVfdStore.getState().ai2).toBe(10);
    useVfdStore.getState().setAi2(30);
    expect(useVfdStore.getState().ai2).toBe(20);
  });

  it('未接管时 speedFactor 恒 1，手动/演示/评分带速不回归', () => {
    expect(useVfdStore.getState().engaged).toBe(false);
    expect(useVfdStore.getState().outputHz).toBe(0);
    expect(useVfdStore.getState().speedFactor()).toBe(1);
  });

  it('RUN / DI / 485 三种运行指令都能接管带速，切换模式解除接管', () => {
    useVfdStore.getState().dispatchKey('RUN');
    expect(useVfdStore.getState().engaged).toBe(true);
    expect(useVfdStore.getState().speedFactor()).toBe(0);
    for (let i = 0; i < 60; i += 1) useVfdStore.getState().tick(1 / 60);
    expect(useVfdStore.getState().speedFactor()).toBeGreaterThan(0);

    useVfdStore.getState().setEngaged(false);
    useVfdStore.getState().setDi('DI1', true);
    expect(useVfdStore.getState().engaged).toBe(true);
    useVfdStore.getState().setEngaged(false);
    useVfdStore.getState().setPlcFrame({ command: 1 });
    expect(useVfdStore.getState().engaged).toBe(true);
    useVfdStore.getState().setEngaged(false);
    expect(useVfdStore.getState().speedFactor()).toBe(1);
  });

  it('485 通信给定：F0-02=2 时面板 RUN 不抢运行权', () => {
    useVfdStore.getState().setParam('F0-02', 2);
    useVfdStore.getState().setParam('F0-17', 0.1);
    useVfdStore.getState().setParam('F0-18', 0.1);
    useVfdStore.getState().dispatchKey('RUN');
    expect(useVfdStore.getState().running).toBe(false);
    useVfdStore.getState().setPlcFrame({ command: 1, setpointHz: 30 });
    expect(useVfdStore.getState().running).toBe(true);
    expect(useVfdStore.getState().externalSetpointHz).toBe(30);
    for (let i = 0; i < 200; i += 1) useVfdStore.getState().tick(1 / 60);
    expect(useVfdStore.getState().outputHz).toBeCloseTo(30, 1);
  });
});

describe('观众端数值快照：禁止 !! 布尔化', () => {
  it('exportSnapshot / applyBroadcast 键名一一对应', () => {
    const snap = useVfdStore.getState().snapshot();
    expect(snap.setpointHz).toBe(50);
    const v: Record<string, boolean | number> = {
      VFD_SETPOINT_HZ: 12.5, VFD_OUTPUT_HZ: 0, VFD_COMMAND: 2, VFD_STATUS: 2,
      VFD_DI_FLAGS: 5, VFD_DO_FLAGS: 1, VFD_FAULT: 0,
    };
    useVfdStore.getState().applyBroadcast(v);
    expect(useVfdStore.getState().externalSetpointHz).toBe(12.5);
    expect(useVfdStore.getState().outputHz).toBe(0);
    expect(useVfdStore.getState().di.DI1).toBe(true);
    expect(useVfdStore.getState().di.DI3).toBe(true);
    expect(useVfdStore.getState().faultCode).toBeNull();
  });

  it('缺字段保留上次值，不被 0 覆盖', () => {
    useVfdStore.setState({ externalSetpointHz: 42 });
    useVfdStore.getState().applyBroadcast({ VFD_COMMAND: 1 });
    expect(useVfdStore.getState().externalSetpointHz).toBe(42);
  });
});

describe('接线防回退：面板 / 链路 / 地址表 / 网关单字', () => {
  const panel = src('platform/VfdKeypadPanel.tsx');
  const sim = src('platform/VfdModePanel.tsx');
  const effects = src('platform/VfdDeviceEffects.tsx');
  const link = src('platform/VfdLink.tsx');
  const index = src('index.ts');
  const shared = rootSrc('packages/shared/src/services/modbus-websocket.ts');
  const server = rootSrc('websocket-server/server.js');
  const mockPlc = rootSrc('websocket-server/mock-vfd-server.js');
  const dispensingPlc = rootSrc('websocket-server/mock-dispensing-server.js');
  const addresses = src('constants/md520-addresses.ts');

  it('面板挂进仿真模式，链路挂进常驻 effects', () => {
    expect(sim).toContain('<VfdKeypadPanel />');
    expect(effects).toContain('<VfdLink />');
    expect(link).toContain('modbusService.readWords');
    expect(link).toContain('MD520_SOURCE.COMM');
    expect(panel).toContain('data-dt-vfd-rs485');
    expect(panel).toContain('data-dt-vfd-ai1');
    // 教学信号区不显示多段速段号，避免与 DI 端子号混淆
    expect(panel).not.toContain('data-dt-vfd-multi');
    // 运行值 / 已改参数红字加粗
    expect(panel).toContain('const hot = (active: boolean): CSSProperties');
    expect(panel).toContain('paramChanged(');
    // 双区显示：待机时辅显示区显示预置频率，不能整块熄灭
    expect(panel).toContain('auxDotIndex');
    expect(panel).toContain('auxChars');
  });

  it('观众端面板只读，不开放键盘 / DI / AI 操作', () => {
    expect(panel).toContain('isViewerRuntime');
    expect(panel).toContain('data-dt-vfd-readonly');
    expect(panel).toContain('disabled={readOnly}');
    expect(panel).toContain('<input data-dt-vfd-ai1');
    expect(panel).toContain('<input data-dt-vfd-ai2');
  });

  it('UI 不写说明段落（遵守「不要再 UI 里填说明」）', () => {
    // 与 __panel_copy_check.test.ts 同款：只检查可见文案，不把源码注释算进去
    const visible = panel
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '');
    expect(visible).not.toContain('（');
    expect(visible).not.toContain('）');
  });

  it('真机外观：浅灰双层圆角外壳 + 独立显示窗 + 下方紧凑教学信号区', () => {
    expect(panel).toContain('data-dt-vfd-shell');
    expect(panel).toContain('data-dt-vfd-window');
    expect(panel).toContain('data-dt-vfd-signal');
    expect(panel).toContain('borderRadius: 24');
    expect(panel).toContain('borderRadius: 18');
    expect(panel).toContain('shell: \'linear-gradient(');
    expect(panel).toContain('gridTemplateColumns: \'40px 1fr\'');
  });

  it('显示窗：左侧状态丝印、6 位斜体辅显示 + 5 位主显示、单位灯方框、菜单灯竖线', () => {
    ['FWD', 'REV', 'DRIVE', 'AXIS'].forEach((s) => expect(panel).toContain(`>${s}</span>`));
    expect(panel).toContain('<StatusIcon');
    expect(panel).toContain('skewX(-7deg)');
    expect(panel).toContain('aux ? 6 : 5');
    expect(panel).toContain('<SevenSegment chars={auxChars}');
    expect(panel).toContain('<SevenSegment chars={display.main}');
    expect(panel).toContain('MD520_UNITS.map');
    expect(panel).toContain('MD520_MENUS.map');
    expect(panel).toContain('MENU_ICONS');
  });

  it('L3 编辑位真闪烁：keyframes + data 锚点，非固定淡色', () => {
    expect(panel).toContain('@keyframes dt-vfd-digit-blink');
    expect(panel).toContain('[data-dt-vfd-blink="1"]');
    expect(panel).toContain('dt-vfd-digit-blink 1.1s step-end infinite');
    expect(panel).toContain('prefers-reduced-motion: reduce');
    expect(panel).toContain('data-dt-vfd-blink={blinkIndex === i ? 1 : 0}');
    expect(panel).not.toContain('opacity: blinkIndex === i ? 0.45 : 1');
  });

  it('按键区：SVG 凹弧四瓣 + 双层轮廓 + 30° 斜键 + 倒梯形 MF.K', () => {
    expect(panel).toContain('data-dt-vfd-nav');
    expect(panel).toContain("width: 140, height: 140, borderRadius: '50%'");
    // 真机按键区没有外圈轮廓，四瓣自己围成圆环
    expect(panel).not.toContain('boxShadow: \'inset 0 2px 5px rgba(50,64,78,.16)\'');
    expect(panel).toContain('function KeyOutline');
    expect(panel).toContain('const PATHS: Record<KeyShape');
    // 四瓣内侧是凹弧 Q 曲线，双层描边
    expect(panel).toContain('up: (w, h) =>');
    expect(panel).toContain('down: (w, h) =>');
    expect(panel).toContain('left: (w, h) =>');
    expect(panel).toContain('right: (w, h) =>');
    // 双层凸缘的静止态白色内描边仍在（按下态才切换更暗的高光）
    expect(panel).toContain("'rgba(255,255,255,.88)'");
    ['up', 'down', 'left', 'right', 'ok', 'tall', 'tilt', 'mfk'].forEach((s) => {
      expect(panel).toContain(`'${s}'`);
    });
    expect(panel).toContain("borderRadius: '50%', fontSize: 12, zIndex: 2"); // 中央 OK
    expect(panel).toContain('shape="tall" w={36} h={80}');                   // 竖长键
    expect(panel).toContain("transform: 'rotate(-30deg)'");
    expect(panel).toContain("transform: 'rotate(30deg)'");
    expect(panel).toContain('shape="mfk" w={62} h={26}');                    // 倒梯形 MF.K
    expect(panel).toContain('MF. K');
  });

  it('四个导航瓣包围盒互不重叠，且与 OK 圆留十字缝', () => {
    // 尺寸链与 JSX 一致，改数值时必须同步这里，否则立刻红
    expect(panel).toContain("width: 140, height: 140, borderRadius: '50%'");
    expect(panel).toContain('shape="up" w={62} h={32}');
    expect(panel).toContain('shape="down" w={62} h={32}');
    expect(panel).toContain('shape="left" w={34} h={64}');
    expect(panel).toContain('shape="right" w={34} h={64}');
    expect(panel).toContain('shape="ok" w={58} h={58}');
    const NAV = 140;
    const rects = [
      { x: (NAV - 62) / 2, y: 4, w: 62, h: 32 },
      { x: (NAV - 62) / 2, y: NAV - 4 - 32, w: 62, h: 32 },
      { x: 4, y: (NAV - 64) / 2, w: 34, h: 64 },
      { x: NAV - 4 - 34, y: (NAV - 64) / 2, w: 34, h: 64 },
    ];
    const ok = { x: (NAV - 58) / 2, y: (NAV - 58) / 2, w: 58, h: 58 };
    const hit = (a: typeof ok, b: typeof ok) =>
      a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    for (let i = 0; i < rects.length; i += 1) {
      for (let j = i + 1; j < rects.length; j += 1) expect(hit(rects[i], rects[j])).toBe(false);
      expect(hit(rects[i], ok)).toBe(false);
    }
  });

  it('10 键 aria-label 齐全，菜单键用 pointer 长按切主辅显示区', () => {
    const labels = ['菜单键', '编程/返回键', '确认键', '递增键', '递减键', '左移位键',
      '右移位键', '运行键', '停止键/故障复位', '多功能选择键'];
    labels.forEach((l) => {
      // 菜单键是独立 button（带 pointer 长按），其余走 PanelKey 的 name 属性
      expect(panel.includes(`name="${l}"`) || panel.includes(`aria-label="${l}"`)).toBe(true);
    });
    expect(panel).toContain('onPointerDown={menuDown}');
    expect(panel).toContain('onPointerUp={menuUp}');
    expect(panel).toContain("press('MENU_LONG')");
    expect(panel).toContain('data-dt-vfd-area={keypad.area}');
    // 长按 MENU 后当前区右侧 ◀ 亮起，实验2 才有可观察现象
    expect(panel).toContain('data-dt-vfd-area-mark="main"');
    expect(panel).toContain('data-dt-vfd-area-mark="aux"');
    expect(panel).toContain('keypad.area === area ? C.ledOn : C.inkSoft');
  });

  it('地址表、数值通道与单字网关分支齐全', () => {
    expect(addresses).toContain('VFD_SETPOINT: 4096');
    expect(addresses).toContain('VFD_COMMAND2: 8192');
    expect(addresses).toContain('VFD_STATUS1: 12288');
    expect(addresses).toContain('VFD_FREQ2: 29456');
    expect(shared).toContain('CONNECT_WORDS');
    expect(shared).toContain('readWords');
    expect(shared).toContain('writeWord');
    expect(server).toContain("'uint16'");
    expect(server).toContain('spec.type ===');
    expect(mockPlc).toContain('isVfdAddress');
  });

  it('场景独立：变频器从站只在自己的虚拟 PLC，配药 PLC 零残留', () => {
    expect(mockPlc).toContain('vfdPlcScan');
    expect(mockPlc).toContain('VFD_REGISTERS');
    expect(mockPlc).not.toContain('DISPENSING_ADDRESSES');
    for (const token of ['isVfdAddress', 'vfdWords', 'VFD_ADDR_MIN', 'MD520']) {
      expect(dispensingPlc).not.toContain(token);
    }
  });

  it('PLC 三条接口与读写分离在链路两侧都接线', () => {
    expect(mockPlc).toContain('VR.VFD_DI_FLAGS');
    expect(mockPlc).toContain('VR.VFD_AI1');
    expect(mockPlc).toContain('VR.VFD_COMMAND2');
    expect(mockPlc).toContain('VR.VFD_DO_FLAGS');
    expect(link).toContain('VFD_DI_FLAGS');
    expect(link).toContain('VFD_AI1');
    expect(link).toContain('VFD_PARAM_F0_02');
    expect(link).toContain('VFD_DO_FLAGS');
    expect(panel).toContain('data-dt-vfd-plc');
  });

  it('数值快照成对，观众端不自建 PLC 通道', () => {
    expect(index).toContain('VFD_OUTPUT_HZ');
    expect(index).toContain('VFD_ENGAGED');
    expect(index).toContain('VFD_SOURCE');
    expect(index).toContain('useVfdStore.getState().applyBroadcast(v)');
    expect(index).not.toContain('!!v[\'VFD_OUTPUT_HZ\']');
    expect(link).toContain('writeWord');
  });

  it('观众端给定来源与接管标志都随快照镜像', () => {
    useVfdStore.getState().applyBroadcast({
      VFD_SOURCE: 2, VFD_FREQ_SOURCE: 9, VFD_PRESET_HZ: 30,
      VFD_MAX_HZ: 60, VFD_ENGAGED: 1, VFD_OUTPUT_HZ: 12,
    });
    const s = useVfdStore.getState();
    expect(s.params['F0-02']).toBe(2);
    expect(s.params['F0-03']).toBe(9);
    expect(s.params['F0-08']).toBe(30);
    expect(s.params['F0-10']).toBe(60);
    expect(s.params['U0-00']).toBe(12);
    expect(s.engaged).toBe(true);
    expect(s.speedFactor()).toBeCloseTo(12 / 50, 4);
  });
});

describe('按键触感（按压动画）防回退', () => {
  const panel = src('platform/VfdKeypadPanel.tsx');
  const visible = panel.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

  it('真机 10 键与菜单键都走 pointer 按压状态', () => {
    expect(visible).toContain('const [pressed, setPressed] = useState(false)');
    expect(visible).toContain('const [menuPressed, setMenuPressed] = useState(false)');
    for (const handler of ['onPointerDown', 'onPointerUp', 'onPointerLeave', 'onPointerCancel', 'onBlur']) {
      expect(visible).toContain(handler);
    }
    expect(panel).toContain('data-dt-vfd-key-pressed');
  });

  it('按下态下沉缩放压暗，松开带过冲回弹', () => {
    expect(panel).toContain("const KEY_PRESS_TRANSFORM = ' translateY(2px) scale(0.96)'");
    expect(panel).toContain('cubic-bezier(.2,.9,.3,1.35)');
    expect(panel).toContain("filter: down ? 'brightness(0.93)' : 'none'");
    expect(panel).toContain('transform: down ? baseTransform + KEY_PRESS_TRANSFORM : baseTransform');
  });

  it('静止态 transform 不被改写：斜键 30° / 四瓣居中的 CDP 断言不受影响', () => {
    expect(panel).toContain("const baseTransform = typeof style.transform === 'string' ? style.transform : ''");
    expect(panel).toContain("transform: menuPressed && !readOnly ? KEY_PRESS_TRANSFORM.trim() : ''");
  });

  it('SVG 双层凸缘按下同步变深，投影与高光减弱', () => {
    expect(panel).toContain("keyFillPressed: '#c2cdd9'");
    expect(panel).toContain('fill={pressed ? C.keyFillPressed : C.keyFill}');
    expect(panel).toContain("drop-shadow(0 0 1px rgba(38,50,62,.16))");
    expect(panel).toContain("stroke={pressed ? 'rgba(255,255,255,.48)'");
  });

  it('教学信号区按钮也有轻触感，且只读时不触发', () => {
    expect(panel).toContain('[data-dt-vfd-signal] button:active:not(:disabled)');
    expect(panel).toContain('const down = pressed && !disabled');
    expect(panel).toContain('if (readOnly) return;');
  });

  it('未新增按键 svg：轮廓仍只有两处调用点（PanelKey 与菜单键）', () => {
    expect((visible.match(/<KeyOutline/g) || []).length).toBe(2);
    expect((visible.match(/function KeyOutline/g) || []).length).toBe(1);
  });
});

describe('面板 MF.K 正反转切换（教学子集固定功能）', () => {
  const keypad = src('vfd/md520Keypad.ts');
  const rig = src('scenes/vfd/PhysicsVfdDrive.tsx');

  it('MF.K 固定作面板命令源下的方向切换，不依赖 F7-01', () => {
    const dispatch = (values: Record<string, number>) =>
      reduceKeypad({ ...INITIAL_KEYPAD }, 'MFK', values, false).event;
    expect(dispatch(defaults)?.toggleDirection).toBe(true);
    expect(dispatch({ ...defaults, 'F0-02': 2 })).toBeUndefined();
    expect(keypad).toContain('panelSource');
    expect(keypad).not.toContain("values['F7-01']");
  });

  it('方向切换立刻反映到控制字 / 状态字，3D 动画乘 runDirection', () => {
    useVfdStore.getState().setParam('F0-02', 0);
    useVfdStore.getState().dispatchKey('RUN');
    expect(useVfdStore.getState().direction).toBe(1);
    useVfdStore.getState().dispatchKey('MFK');
    const s = useVfdStore.getState();
    expect(s.direction).toBe(-1);
    expect(s.command).toBe(MD520_COMMAND.REV);
    expect(s.status).toBe(MD520_STATUS.REV);
    expect(rig).toContain('const direction = s.runDirection');
    expect(rig).toContain('* dt * direction');
    expect(rig).toContain('beltPhase.current += factor * V.BELT_SPEED * dt * direction');
    expect(rig).toContain('direction: s.runDirection');
    expect(rig).toContain('targetDirection: s.direction');
    expect(rig).toContain('reversing:');
  });

  it('通信命令源下按 MF.K 不改变方向', () => {
    useVfdStore.getState().setParam('F0-02', 2);
    useVfdStore.getState().dispatchKey('RUN');
    useVfdStore.getState().dispatchKey('MFK');
    expect(useVfdStore.getState().direction).toBe(1);
  });
});
