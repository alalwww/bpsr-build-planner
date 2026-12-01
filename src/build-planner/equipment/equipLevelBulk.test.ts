import { describe, expect, it } from 'vitest';
import { PROFESSIONS } from '../profession';
import type { EquipmentSlotId } from '../types';
import { getItemsBySlot } from './equipmentData';
import {
  getEquipLevelBulkCandidates,
  resolveEquipLevelBulkTarget,
  type EquipLevelBulkTier,
} from './equipLevelBulk';

// ストームブレイド(professionId 1、敏捷)。
const profession = PROFESSIONS.stormBlade;
const item = (slot: EquipmentSlotId, id: number) => {
  const found = getItemsBySlot(slot).find((i) => i.id === id);
  if (!found) throw new Error(`item ${id} not found`);
  return found;
};
const resolve = (slot: EquipmentSlotId, id: number | undefined, tier: EquipLevelBulkTier) =>
  resolveEquipLevelBulkTarget(slot, id === undefined ? undefined : item(slot, id), profession, tier)
    ?.id;

describe('装備レベル一括変更', () => {
  it('[極]・[匠]は同じ進化ステータスの装備へ入れ替える', () => {
    expect(resolve('weapon', 2001714, 'lv340')).toBe(2001814);
    expect(resolve('weapon', 2001714, 'lv360')).toBe(2001914);
    expect(resolve('weapon', 2001848, 'lv320')).toBe(2001748);
  });

  it('同じLv帯なら現在の装備のまま', () => {
    expect(resolve('weapon', 2001815, 'lv340')).toBe(2001815);
  });

  it('突破のある伝説武器は同じ系列の同じLvの突破段階へ', () => {
    expect(resolve('weapon', 2000635, 'lv340')).toBe(8000361);
    expect(resolve('weapon', 8000370, 'lv320')).toBe(2000635);
    // レイド帯は武器のセット装備が無いため、同じGSの通常帯から選ぶ。
    expect(resolve('weapon', 2000635, 'lv360raid')).toBe(8000370);
  });

  it('レイド装備は通常/イミテーションを保って入れ替え、突破段階は維持する', () => {
    // [追光]巡光の輝き(敏捷)・イミテーション → [輝願]の同じもの
    expect(resolve('head', 2011859, 'lv360raid')).toBe(2011959);
    expect(resolve('head', 2011841, 'lv360raid')).toBe(2011941);
    // [輝願] 突破1(GS365)は 360レイドのまま
    expect(resolve('head', 8000407, 'lv360raid')).toBe(8000407);
  });

  it('互換性が無い場合・未装備は変更先の[極]の最初の装備', () => {
    const firstKiwami = getEquipLevelBulkCandidates('head', profession, 'lv340').find(
      (c) => c.variantTag === 'kiwami',
    )!;
    expect(resolve('head', 2011841, 'lv340')).toBe(firstKiwami.id);
    expect(resolve('head', undefined, 'lv340')).toBe(firstKiwami.id);
    // 通常 → レイド: レイド帯には[極]が無いため最初のレイド装備
    const firstRaid = getEquipLevelBulkCandidates('head', profession, 'lv360raid')[0];
    expect(firstRaid.suitId).toBeDefined();
    expect(resolve('head', firstKiwami.id, 'lv360raid')).toBe(firstRaid.id);
  });

  it('レイド帯にセット装備が無い部位は通常帯から選ぶ', () => {
    const candidates = getEquipLevelBulkCandidates('earring', profession, 'lv340raid');
    expect(candidates.length).toBeGreaterThan(0);
    expect(candidates.every((c) => c.equipGs === 340 && c.suitId == null)).toBe(true);
  });
});
