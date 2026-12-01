import { describe, expect, it } from 'vitest';
import type { EquipmentItem, LegendaryAffixEntry } from '../types';
import { carryOverLegendaryAffix, carryOverLegendaryAffixGroups } from './legendaryAffixCarryOver';

const entry = (attrId: number, values: number[], effectType = 1): LegendaryAffixEntry => ({
  effectType,
  attrId,
  isPercent: false,
  values,
  fightValues: values,
});

const item = (extra: Partial<EquipmentItem>): EquipmentItem =>
  ({
    id: 1,
    slot: 'weapon',
    part: 200,
    equipGs: 340,
    quality: 4,
    icon: '',
    baseStats: [],
    evo: [],
    reforgeMaxPerfectline: 0,
    reforgeEvoMin: 0,
    reforgeEvoMax: 0,
    reforgeEvoFvMin: 0,
    reforgeEvoFvMax: 0,
    fixedEvolutionStats: {},
    ...extra,
  }) as EquipmentItem;

describe('レアステータスの持ち越し(単一選択)', () => {
  const prev = item({ legendaryAffix: [entry(11322, [4000]), entry(11352, [100, 200, 240])] });

  it('同じ効果があれば持ち越し、値は同じ段階の値にする', () => {
    const next = item({ legendaryAffix: [entry(11322, [6000]), entry(11352, [200, 300, 400])] });
    expect(carryOverLegendaryAffix(prev, next, { attrId: 11322, value: 4000 })).toEqual({
      attrId: 11322,
      value: 6000,
    });
    expect(carryOverLegendaryAffix(prev, next, { attrId: 11352, value: 200 })).toEqual({
      attrId: 11352,
      value: 200,
    });
    expect(carryOverLegendaryAffix(prev, next, { attrId: 11352, value: 240 })).toEqual({
      attrId: 11352,
      value: 400,
    });
  });

  it('同じ効果が無ければ未選択', () => {
    const next = item({ legendaryAffix: [entry(11732, [200])] });
    expect(carryOverLegendaryAffix(prev, next, { attrId: 11322, value: 4000 })).toBeUndefined();
    expect(carryOverLegendaryAffix(prev, item({}), { attrId: 11322, value: 4000 })).toBeUndefined();
  });

  it('効果の種類(effectType)が違えば別の効果として扱う', () => {
    const next = item({ legendaryAffix: [entry(11322, [6000], 3)] });
    expect(carryOverLegendaryAffix(prev, next, { attrId: 11322, value: 4000 })).toBeUndefined();
  });

  it('変更前の候補が分からない値は最大値にする', () => {
    const next = item({ legendaryAffix: [entry(11352, [200, 300, 400])] });
    expect(carryOverLegendaryAffix(undefined, next, { attrId: 11352, value: 1 })).toEqual({
      attrId: 11352,
      value: 400,
    });
  });
});

describe('レアステータスの持ち越し(枠ごとの選択)', () => {
  const groupsOf = (groups: LegendaryAffixEntry[][]) => ({ '101': groups });
  const upper = [entry(11712, [600]), entry(11932, [600])];
  const prev = item({ legendaryAffixGroups: groupsOf([upper, upper, [entry(11034, [600])]]) });

  it('枠の位置ごとに、同じ効果があれば持ち越す', () => {
    const next = item({
      legendaryAffixGroups: groupsOf([upper, upper, [entry(11334, [800])]]),
    });
    expect(
      carryOverLegendaryAffixGroups(
        prev,
        next,
        [
          { attrId: 11712, value: 600 },
          { attrId: 11932, value: 600 },
          { attrId: 11034, value: 600 },
        ],
        101,
      ),
    ).toEqual([{ attrId: 11712, value: 600 }, { attrId: 11932, value: 600 }, undefined]);
  });

  it('同じ選択肢セットの枠で重複する効果は未選択にする', () => {
    const next = item({ legendaryAffixGroups: groupsOf([upper, upper]) });
    const prevSplit = item({
      legendaryAffixGroups: groupsOf([upper, [entry(11712, [600]), entry(11034, [600])]]),
    });
    expect(
      carryOverLegendaryAffixGroups(
        prevSplit,
        next,
        [
          { attrId: 11712, value: 600 },
          { attrId: 11712, value: 600 },
        ],
        101,
      ),
    ).toEqual([{ attrId: 11712, value: 600 }, undefined]);
  });

  it('1枠も持ち越せない・枠が無い場合は undefined', () => {
    const next = item({ legendaryAffixGroups: groupsOf([[entry(99999, [1])]]) });
    expect(
      carryOverLegendaryAffixGroups(prev, next, [{ attrId: 11712, value: 600 }], 101),
    ).toBeUndefined();
    expect(
      carryOverLegendaryAffixGroups(prev, item({}), [{ attrId: 11712, value: 600 }], 101),
    ).toBeUndefined();
  });
});
