/**
 * 实验指导书防回退自检：30 个实验、6 类、每个实验五段结构、关键预期数值。
 */
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MD520_PARAMS } from './vfd/md520Spec';

const here = dirname(fileURLToPath(import.meta.url));
const docs = join(here, '..', 'docs');
const guidePath = join(docs, 'MD520实验指导书.html');
const genPath = join(docs, 'generate-lab-guide.cjs');
const bookPath = join(docs, 'MD520教学手册.html');

describe('MD520 实验指导书', () => {
  it('生成脚本与指导书存在，且是自包含可打印 HTML', () => {
    expect(existsSync(genPath)).toBe(true);
    expect(existsSync(guidePath)).toBe(true);
    expect(statSync(guidePath).size).toBeGreaterThan(30000);
    const html = readFileSync(guidePath, 'utf8');
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain('<html lang="zh-CN">');
    expect(html).not.toContain('<script src=');
    expect(html).not.toContain('https://cdn');
    expect(html).toContain('@media print');
  });

  it('正文 12 项核心 + 附录 18 项，核心实验五段齐全', () => {
    const html = readFileSync(guidePath, 'utf8');
    const core = [1, 2, 3, 6, 7, 9, 10, 11, 12, 14, 18, 30];
    const appendix = [4, 5, 8, 13, 15, 16, 17, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29];
    for (const n of core) expect(html).toContain(`id="lab${n}"`);
    for (const n of appendix) expect(html).not.toContain(`id="lab${n}"`);
    for (const g of ['A', 'B', 'C', 'F']) expect(html).toContain(`id="grp${g}"`);
    for (const g of ['D', 'E']) expect(html).not.toContain(`id="grp${g}"`);
    for (const field of ['目的', '步骤', '预期现象', '观察窗口', '易错点']) {
      expect((html.match(new RegExp(`<b>${field}</b>`, 'g')) || []).length).toBe(12);
    }
    expect(html).toContain('id="appendix"');
    expect(html).toContain('附录：拓展实验（18 项）');
    for (const n of appendix) expect(html).toContain(`<td class="num">${n}</td>`);
  });

  it('核心实验的预期现象带具体数值，且与代码实现一致', () => {
    const html = readFileSync(guidePath, 'utf8');
    for (const t of [
      '2.5Hz', '1 秒爬升 5Hz', '9.00A', '3.70kW', '5.18A',
      'F0-08 按 OK 保存后主显跳到 F0-10', '当前值 ≠ 出厂默认值',
      '4/5/7/8 在本教学子集回落到 F0-08', '按 ▶ 一次移到个位',
      'F0-18=20.0（减速时间1）', 'F0-10=50.00（最大频率）',
      '主显频率从 F0-08 设定值逐渐下降，到 0.00 停止',
      '两项分别按 OK 保存', '1 秒下降 5Hz',
    ]) expect(html).toContain(t);
    // 附录只保留索引，不再出现拓展实验的具体步骤数值
    for (const t of ['48.75', '37.50', '改成 10% → 5Hz', '0b01101=13']) expect(html).not.toContain(t);
  });

  it('关键地址、参数与端口口径齐全', () => {
    const html = readFileSync(guidePath, 'utf8');
    for (const t of [
      'F0-02', 'F0-03', 'F0-08', 'F0-10', 'F0-17', 'F0-18',
      'F4-00', 'F4-01', 'F4-11', 'FC-02', 'FD-01', 'U0-00',
      '2000H', '7310H', '1000H', '3000H', '1008H', '1009H',
      'Modbus TCP :502', 'F0-02=2', 'F0-03=9',
      'DI1', 'DI2', 'AI1', 'DI1~DI3', '教学交付不启动任何内置虚拟 PLC',
    ]) expect(html).toContain(t);
  });

  it('速查表标出前置实验，相近实验不重复', () => {
    const html = readFileSync(guidePath, 'utf8');
    const gen = readFileSync(genPath, 'utf8');
    expect(html).toContain('<th>前置实验</th>');
    expect(html).toContain('只指向核心项，按编号从小到大即可顺着做完');
    expect(gen).toContain('const PRE');
    expect(gen).toContain('<b>前置</b>');
    expect(gen).toContain('pre: number[]');
    expect(gen).toContain('const CORE = [1, 2, 3, 6, 7, 9, 10, 11, 12, 14, 18, 30]');
    const quick = html.slice(html.indexOf('<h2>实验速查表</h2>'), html.indexOf('<section id="grpA">'));
    const rows = quick.match(/<tr><td class="num">\d+<\/td>.*?<\/tr>/g) ?? [];
    expect(rows).toHaveLength(12);
    // 实验1无前置用 — 占位，其余每行至少列出一个核心实验
    expect(rows[0]).toContain('<td>—</td>');
    expect(rows.slice(1).every((r) => /<td>\d+ /.test(r))).toBe(true);
    for (const t of [
      '端子点动：FJOG / RJOG', '两线式2：PLC 运行端子与方向端子',
      'PLC 写 DI 位组合选段', '三协议点位对照',
    ]) expect(html).toContain(t);
    expect(html).not.toContain('三协议对照与通信 / 端子切换');
  });

  it('参数默认值从源码读取，指导书与手册互相引用', () => {
    const gen = readFileSync(genPath, 'utf8');
    expect(gen).toContain("src/vfd/md520Spec.ts");
    expect(gen).toContain('MD520_FC_DEFAULT_PERCENT');
    expect(gen).toContain('MD520实验指导书.html');
    expect(MD520_PARAMS).toHaveLength(24);
    const book = readFileSync(bookPath, 'utf8');
    expect(book).toContain('MD520实验指导书.html');
    const guide = readFileSync(guidePath, 'utf8');
    expect(guide).toContain('MD520教学手册.html');
    expect(guide).toContain('教学边界');
  });
});
