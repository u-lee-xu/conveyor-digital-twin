/**
 * 场景内实验指导抽屉防回退自检：默认折叠、同源数据、只列步骤不做评判、打印版可访问。
 */
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LABS, LAB_GROUPS, LAB_GROUP_ORDER, LAB_DEFAULTS,
  KEY_GUIDE, MODE_GUIDE, MENU_GUIDE, AREA_GUIDE,
} from './constants/labGuide.generated';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../../..');
const read = (rel: string) => readFileSync(join(root, rel), 'utf8');

const wrapper = read('packages/md520-vfd/src/platform/VfdSceneWrapper.tsx');
const panel = read('packages/md520-vfd/src/platform/VfdLabGuide.tsx');
const generated = read('packages/md520-vfd/src/constants/labGuide.generated.ts');
const generator = read('packages/md520-vfd/docs/generate-lab-guide.cjs');
const docsHtml = read('packages/md520-vfd/docs/MD520实验指导书.html');
const webHtml = read('packages/platform/public/docs/MD520实验指导书.html');

describe('场景内实验指导抽屉', () => {
  it('挂在变频器自己的场景容器里，不改平台壳、不占真机面板', () => {
    expect(wrapper).toContain("import { VfdLabGuide } from './VfdLabGuide'");
    expect(wrapper).toContain('<VfdLabGuide />');
    // 抽屉在 Canvas 之外，是普通 DOM 浮层
    const canvasAt = wrapper.indexOf('<Canvas');
    const guideAt = wrapper.indexOf('<VfdLabGuide />');
    expect(canvasAt).toBeGreaterThan(-1);
    expect(guideAt).toBeGreaterThan(canvasAt);
    expect(wrapper).toContain('position: \'absolute\', inset: 0');
  });

  it('默认折叠、可展开收起，带完整的 CDP 锚点', () => {
    expect(panel).toContain('useState(false)');
    for (const token of [
      'data-dt-vfd-lab', 'data-dt-vfd-lab-open', 'data-dt-vfd-lab-current',
      'data-dt-vfd-lab-panel', 'data-dt-vfd-lab-toggle',
      'data-dt-vfd-lab-select', 'data-dt-vfd-lab-search', 'data-dt-vfd-lab-step',
      'data-dt-vfd-lab-expect', 'data-dt-vfd-lab-next',
    ]) expect(panel).toContain(token);
    expect(panel).toContain('aria-label="实验指导"');
    expect(panel).toContain('aria-label="收起实验指导"');
  });

  it('实验数据与打印版手册同源，30 个实验 / 6 类', () => {
    expect(LABS).toHaveLength(30);
    expect(LAB_GROUP_ORDER).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    expect(Object.keys(LAB_GROUPS)).toHaveLength(6);
    expect(LAB_DEFAULTS['F0-08']).toBe(50);
    expect(LAB_DEFAULTS['F4-01']).toBe(2);
    expect(generated).toContain('自动生成，请勿手改');
    expect(generator).toContain('labGuide.generated.ts');
    expect(generator).toContain("platform/public/docs");
    expect(existsSync(join(root, 'packages/platform/public/docs/MD520实验指导书.html'))).toBe(true);
    expect(webHtml).toBe(docsHtml);
  });

  it('新手按键对照、模式说明与主辅显示区三处同源，实验1白话化', () => {
    expect(KEY_GUIDE).toHaveLength(10);
    expect(KEY_GUIDE.map((k) => k.code)).toEqual([
      'PRG', 'MENU', 'OK', 'UP', 'DOWN', 'LEFT', 'RIGHT', 'RUN', 'STOP', 'MF.K',
    ]);
    expect(KEY_GUIDE.find((k) => k.code === 'PRG')).toMatchObject({ face: '↩', name: '编程/返回键' });
    expect(KEY_GUIDE.find((k) => k.code === 'MENU')?.role).toContain('右侧 ◀ 指示当前区');
    expect(MODE_GUIDE.map((m) => m.mode)).toEqual(['手动', '仿真']);
    expect(MENU_GUIDE).toHaveLength(3);
    expect(MENU_GUIDE.map((m) => m.level)).toEqual(['L1 参数组', 'L2 参数', 'L3 设定值']);
    expect(AREA_GUIDE.map((a) => a.area)).toEqual(['主显示区', '辅显示区']);
    // 抽屉与打印版都带入门对照，数据来自同一份生成文件
    for (const token of ['KEY_GUIDE', 'MODE_GUIDE', 'MENU_GUIDE', 'AREA_GUIDE']) {
      expect(panel).toContain(token);
      expect(generated).toContain(`export const ${token}`);
    }
    expect(panel).toContain('data-dt-vfd-lab-guide');
    expect(panel).toContain('PRG 是哪个键？按键对照');
    for (const f of [docsHtml, webHtml]) {
      expect(f).toContain('id="start"');
      expect(f).toContain('开始之前：先认清面板和模式');
      expect(f).toContain('下面四张表先看一遍');
      expect(f).toContain('主显示区与辅显示区');
      expect(f).toContain('PRG ↩ · 编程/返回键');
      expect(f).toContain('🎮 手动');
      expect(f).toContain('🔌 仿真');
    }
    expect(LABS[0].steps[0]).toContain('点击蓝色的 🎮 手动按钮');
    expect(LABS[0].steps[0]).toContain('切换到手动控制页面');
    expect(LABS[0].steps[0]).toContain('已默认选中');
    expect(LABS[0].steps[1]).toContain('PRG');
    expect(LABS[0].trap).toContain('MENU');
  });

  it('五段结构与步骤列表齐全，不做完成评判', () => {
    expect(docsHtml).toContain('48.75');
    expect(panel).toContain('<b>目的</b>');
    expect(panel).toContain('<b>步骤</b>');
    expect(panel).toContain('<b>预期现象</b>');
    expect(panel).toContain('<b>观察窗口</b>');
    expect(panel).toContain('<b>易错点</b>');
    expect(panel).toContain('lab.steps.map(');
    expect(panel).toContain('localStorage');
    expect(panel).toContain('打印版');
    expect(panel).toContain('/docs/MD520实验指导书.html');
  });

  it('只列步骤：无勾选、无划线、无自动判定，观众零上行', () => {
    for (const forbidden of [
      'type="checkbox"', 'line-through', 'checked[', 'data-dt-vfd-lab-progress',
      'data-dt-vfd-lab-auto', 'data-dt-vfd-lab-kind', '⚡自动', '✎手动',
      'useVfdStore', 'labAutoCheck', 'useSyncExternalStore', '判定成功即锁存',
    ]) expect(panel).not.toContain(forbidden);
    for (const forbidden of ['applyBroadcast', 'modbusService', 'exportSnapshot', 'setParam(', 'dispatchKey(']) {
      expect(panel).not.toContain(forbidden);
    }
    expect(generated).not.toContain('AutoRule');
    expect(generated).not.toContain('"auto"');
    expect(generator).not.toContain('auto: [');
    expect(existsSync(join(root, 'packages/md520-vfd/src/platform/labAutoCheck.ts'))).toBe(false);
    expect(existsSync(join(root, 'packages/md520-vfd/src/__vfd_lab_auto_check.test.ts'))).toBe(false);
  });

  it('实验2写清动作与观察点：四种菜单、参数条数、长按显示区、故障翻页', () => {
    const lab2 = LABS.find((l) => l.n === 2);
    expect(lab2?.name).toBe('四种菜单与主辅显示区');
    expect(lab2?.steps).toHaveLength(9);
    const steps = lab2?.steps.join('\n') ?? '';
    expect(steps).toContain('⚙ basic');
    expect(steps).toContain('F2 user');
    expect(steps).toContain('✎ changed');
    expect(steps).toContain('⚠ fault');
    expect(steps).toContain('F0、F4、FC、FD、U0');
    expect(steps).toContain('这 7 项');
    expect(steps).toContain('按 △ 两次，主显变成 F0-08');
    expect(steps).toContain('进 L3 时闪的是最右百分位');
    expect(steps).toContain('按 ◀ 三次把闪烁位移到十位');
    expect(steps).toContain('按 ▽ 两次让十位从 5 变 3');
    expect(steps).toContain('按 ▶ 一次移到个位');
    expect(steps).toContain('按 △ 五次让个位从 0 变 5');
    expect(steps).toContain('自动跳到下一个参数 F0-10');
    expect(steps).toContain('短按 MENU 两次');
    expect(steps).toContain('当前值 ≠ 出厂默认值');
    expect(steps).toContain('超过 600ms');
    expect(steps).toContain('◀ 指示');
    expect(steps).toContain('教学故障表共 6 条');
    expect(lab2?.expect).toContain('24 个参数码');
    expect(lab2?.expect).toContain('F0-08 按 OK 保存后主显跳到 F0-10');
    expect(lab2?.expect).toContain('右侧 ◀ 在 5 位主显与 6 位辅显之间切换');
    expect(lab2?.watch).toContain('右侧 ◀ 当前区指示');
    expect(lab2?.trap).toContain('F0-08 必须按 OK 保存');
    for (const f of [docsHtml, webHtml]) {
      expect(f).toContain('初始亮 ⚙ basic');
      expect(f).toContain('按 △ 两次，主显变成 F0-08');
      expect(f).toContain('按 ◀ 三次把闪烁位移到十位');
      expect(f).toContain('自动跳到下一个参数 F0-10');
      expect(f).toContain('当前值 ≠ 出厂默认值');
      expect(f).toContain('超过 600ms');
      expect(f).toContain('教学故障表共 6 条');
    }
  });

  it('其余实验步骤与实现一致：消除不可操作与错误数值', () => {
    const byN = (n: number) => LABS.find((l) => l.n === n);
    const text = (n: number) => [byN(n)?.goal, ...(byN(n)?.steps ?? []), byN(n)?.expect, byN(n)?.watch, byN(n)?.trap].join('\n');
    expect(MODE_GUIDE.find((m) => m.mode === '仿真')?.meaning).toContain('教学信号区仍在');
    expect(generator).not.toContain('面板下方出现 DI/AI/485 教学信号区');
    // 实验3/4：按键路径写清，DI 标题跟 F4-00~F4-04 而不是 F4-11
    expect(text(3)).toContain('按 ↩ PRG 进 L1、OK 进 L2');
    expect(text(4)).toContain('标题跟 F4-00~F4-04 变，不跟 F4-11 变');
    // 实验6：F0-02 / F0-03 未标停机锁定
    expect(text(6)).toContain('F0-02 / F0-03 未标停机锁定');
    // 实验7/8：多段速必须先配功能码和独立运行端子
    expect(text(7)).toContain('F4-00/F4-01/F4-02 改成 12/13/14');
    expect(text(7)).toContain('F4-03 改成 1');
    expect(text(8)).toContain('F4-00/01/02=12/13/14');
    // 实验9/25：AI 给定必须先有运行命令，AI2 没有 PLC 写入字
    expect(text(9)).toContain('按 ◇ RUN 启动');
    expect(text(25)).toContain('先合 DI1');
    expect(text(25)).toContain('网关没有 AI2 写入字');
    // 实验10：7310H 与 1000H 二选一
    expect(text(10)).toContain('频率给定二选一');
    // 实验11：F0-10 下限 50，改 80 才有效
    expect(text(11)).toContain('F0-10 改成 80');
    expect(text(11)).toContain('不能改成 30');
    // 实验13/18：修正斜坡与监视量数值
    expect(text(13)).toContain('37.50Hz');
    expect(text(13)).not.toContain('43.75');
    expect(text(18)).toContain('5.18A');
    expect(text(18)).not.toContain('6.15A');
    expect(text(18)).toContain('面板没有故障注入按钮');
    // 实验15/16/17：调试锚点写对，不写死不可复现的累积角度
    expect(text(15)).toContain('1008H DI');
    expect(text(15)).not.toContain('__dtVfdDrive 或直接');
    expect(text(16)).toContain('?debug=1');
    expect(text(16)).not.toContain('-0.83');
    expect(text(17)).not.toContain('+0.023');
    // 实验23：只做三协议点位对照，不再重复实验27的给定源切换
    expect(text(23)).toContain('不重复切换给定源');
    expect(text(23)).not.toContain('从 9 改到 2');
    // 实验27：不再误称 F0-02 / F0-03 为停机更改参数
    expect(text(27)).toContain('未标停机锁定');
    // 实验30：点明 F0-03 未实现档位
    expect(text(30)).toContain('4/5/7/8 在本教学子集回落到 F0-08');
    for (const f of [docsHtml, webHtml]) {
      expect(f).toContain('教学故障表共 6 条');
      expect(f).toContain('F0-10 改成 80');
      expect(f).toContain('37.50Hz');
      expect(f).toContain('5.18A');
    }
  });

  it('前置关系：编号稳定、依赖只指向前面的实验、三处同源', () => {
    expect(LABS.find((l) => l.n === 1)?.pre).toEqual([]);
    expect(LABS.find((l) => l.n === 2)?.pre).toEqual([1]);
    expect(LABS.find((l) => l.n === 8)?.pre).toEqual([7]);
    expect(LABS.find((l) => l.n === 26)?.pre).toEqual([7, 8, 19]);
    expect(LABS.find((l) => l.n === 30)?.pre).toEqual([11, 26]);
    for (const l of LABS) {
      expect(new Set(l.pre).size).toBe(l.pre.length);
      for (const p of l.pre) {
        expect(p).toBeGreaterThan(0);
        expect(p).toBeLessThan(l.n);
        expect(LABS.some((x) => x.n === p)).toBe(true);
      }
      if (l.n > 1) expect(l.pre.length).toBeGreaterThan(0);
    }
    expect(new Set(LABS.map((l) => l.name)).size).toBe(LABS.length);
    expect(panel).toContain('lab.pre.length');
    expect(panel).toContain('前置：');
    expect(generated).toContain('pre: number[]');
    for (const token of ['前置实验', 'const PRE', '<b>前置</b>']) expect(generator).toContain(token);
    for (const f of [docsHtml, webHtml]) {
      expect(f).toContain('<th>前置实验</th>');
      expect(f).toContain('<b>前置</b>');
      expect(f).toContain('按编号从小到大即可顺着做');
    }
  });

  it('相近实验改为不同观察角度，不再重复操作', () => {
    const byN = (n: number) => LABS.find((l) => l.n === n);
    const text = (n: number) => [byN(n)?.name, byN(n)?.goal, ...(byN(n)?.steps ?? []), byN(n)?.expect, byN(n)?.trap].join('\n');
    expect(LABS.filter((l) => l.name.includes('正反转切换'))).toHaveLength(0);
    expect(text(17)).toContain('端子点动：FJOG / RJOG');
    expect(text(17)).toContain('F4-00 改成 4');
    expect(text(17)).toContain('F4-01 改成 5');
    expect(text(17)).toContain('5Hz');
    expect(text(23)).toContain('三协议点位对照');
    expect(text(24)).toContain('两线式2');
    expect(text(24)).toContain('F4-11=1');
    expect(text(24)).toContain('双合是正常反转');
    expect(text(26)).toContain('PLC 写 DI 位组合选段');
    expect(text(26)).toContain('0b00110=6');
    expect(text(26)).toContain('42Hz');
    expect(text(26)).toContain('FC 百分比改值见实验 8');
    for (const f of [docsHtml, webHtml]) {
      expect(f).toContain('端子点动：FJOG / RJOG');
      expect(f).toContain('两线式2：PLC 运行端子与方向端子');
      expect(f).toContain('PLC 写 DI 位组合选段');
    }
  });

  it('长内容可滚动：抽屉有高度边界，步骤区独立滚动且底栏固定', () => {
    for (const token of [
      "bottom: 12", "maxHeight: '100%'", "overflow: 'hidden'",
      'flexShrink: 0', 'data-dt-vfd-lab-card',
      "flex: 1, minHeight: 0, overflowY: 'auto'", "overscrollBehavior: 'contain'",
    ]) expect(panel).toContain(token);
    expect(panel.indexOf('data-dt-vfd-lab-card')).toBeLessThan(panel.indexOf('上一个实验'));
  });
});
