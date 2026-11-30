import { describe, expect, it } from 'vitest';
import type { PhantomFactorSlotValue } from './phantomData';
import { computePhantomEffectTotals } from './phantomEffectSummary';
import type { GameDataT } from './phantomView';

// 表示文言は検証しないため、キーをそのまま返すスタブで十分。
const tg = ((key: string) => key) as unknown as GameDataT;

// template 9: 因子ノード 250(lv5、因子 4001 = ストームブレイド専用)と 251(lv15、因子 4127)。
// phantomLevel 20 は精錬ノード 1815(lv30)の手前。
const totals = (slots: Record<number, PhantomFactorSlotValue | null>) =>
  computePhantomEffectTotals(tg, 9, 20, {}, slots, 1);

describe('効果一覧の映痕', () => {
  it('ステータス系の映痕を合計に加え、重複不可は全因子で最大値1つ、クラス映痕は表の追加行', () => {
    const result = totals({
      250: {
        classKey: '4001',
        grade: 3,
        affixes: [
          { group: 1, quality: 2, value: 567 }, // 会心 +567
          { group: 6, quality: 2, value: 283 }, // 極性(会心値+%、器用さ-6%)
          { group: 101, quality: 2, value: 139 }, // クラス映痕
        ],
      },
      251: {
        classKey: '4127',
        grade: 1,
        affixes: [
          { group: 6, quality: 3, value: 467 }, // 同じ極性(こちらが最大)
          { group: 17, quality: 2, value: 71 }, // 攻撃速度(G1の2番目はクラス用スロットのため対象外)
        ],
      },
    });
    const delta = (statId: string) => result.statDeltas.find((d) => d.statId === statId);
    expect(delta('crit')).toMatchObject({ flat: 567, pct: 467 });
    expect(delta('mastery')).toMatchObject({ pct: -600 });
    // クラス映痕は個別効果ではなく、合計の表の追加行(加算列、%表示)に出す。
    expect(result.individualEffects.some((e) => e.key.includes('affix'))).toBe(false);
    expect(result.affixStatRows).toEqual([
      {
        key: 'affix-class-101',
        label: expect.any(String),
        column: 'flat',
        value: 1.39,
        percent: true,
      },
    ]);

    // 映痕効果セクション: 全因子をまたいで同種をまとめ、ステータス → クラスの順。
    expect(
      result.affixEffects.map((a) => [
        a.affix.group,
        a.affix.value,
        a.sources.length,
        a.duplicated,
      ]),
    ).toEqual([
      [1, 567, 1, false],
      [6, 467, 2, true],
      [101, 139, 1, false],
    ]);
  });

  it('同じクラス映痕は因子をまたいで合計して1行にまとめる', () => {
    const result = totals({
      250: {
        classKey: '4001',
        grade: 3,
        affixes: [null, null, { group: 101, quality: 2, value: 139 }],
      },
      251: {
        classKey: '4127',
        grade: 1,
        affixes: [null, { group: 101, quality: 2, value: 100 }],
      },
    });
    expect(result.affixStatRows.map((r) => [r.key, r.value])).toEqual([['affix-class-101', 2.39]]);
  });

  it('映痕が無ければ映痕効果は空', () => {
    const result = totals({ 250: { classKey: '4001', grade: 3 } });
    expect(result.affixEffects).toEqual([]);
    expect(result.affixStatRows).toEqual([]);
  });

  it('攻撃速度の映痕は合計の表の最終%列に出す', () => {
    const result = totals({
      250: {
        classKey: '4001',
        grade: 3,
        affixes: [{ group: 17, quality: 2, value: 71 }],
      },
    });
    expect(result.affixStatRows).toEqual([
      {
        key: 'affix-speed-11722',
        label: 'attributes.11722',
        column: 'finalPct',
        value: 0.71,
        percent: true,
      },
    ]);
  });
});
