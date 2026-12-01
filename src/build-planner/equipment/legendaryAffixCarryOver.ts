import type { EquipmentItem, LegendaryAffixEntry, LegendaryAffixSelection } from '../types';
import { getLegendaryAffixGroupPoolKey, getLegendaryAffixGroups } from './equipmentData';

// 装備の変更時に、変更前の装備で選んでいたレアステータスを変更後の装備へ持ち越す。
// 変更後の装備に同じ効果(attrId、変更前の候補が分かれば effectType も一致)の候補があれば
// 選択を残し、無ければ未選択に戻す。値は変更後の候補に同じ値があればそのまま、無ければ
// 変更前の候補での段階(何番目の値か)に対応する値、それも分からなければ最大値にする。
// 単一選択(legendaryAffix)どうし・枠ごとの選択(legendaryAffixGroups)どうしのみ持ち越す
// (枠数や枠の構成が違う方式間では、どの枠に対応させるか決められないため)。

function findEntry(
  entries: readonly LegendaryAffixEntry[] | undefined,
  attrId: number,
  effectType?: number,
): LegendaryAffixEntry | undefined {
  return entries?.find(
    (e) => e.attrId === attrId && (effectType === undefined || e.effectType === effectType),
  );
}

function carrySelection(
  selection: LegendaryAffixSelection | undefined,
  prevEntries: readonly LegendaryAffixEntry[] | undefined,
  nextEntries: readonly LegendaryAffixEntry[] | undefined,
): LegendaryAffixSelection | undefined {
  if (!selection) return undefined;
  const prevEntry = findEntry(prevEntries, selection.attrId);
  const nextEntry = findEntry(nextEntries, selection.attrId, prevEntry?.effectType);
  if (!nextEntry || nextEntry.values.length === 0) return undefined;
  const { values } = nextEntry;
  if (values.includes(selection.value)) return selection;
  const prevIndex = prevEntry?.values.indexOf(selection.value) ?? -1;
  const index = prevIndex >= 0 ? Math.min(prevIndex, values.length - 1) : values.length - 1;
  return { attrId: selection.attrId, value: values[index] };
}

/** 単一選択のレアステータス(legendaryAffix)を持ち越す。持ち越せなければ undefined。 */
export function carryOverLegendaryAffix(
  prevItem: EquipmentItem | undefined,
  nextItem: EquipmentItem,
  selection: LegendaryAffixSelection | undefined,
): LegendaryAffixSelection | undefined {
  return carrySelection(selection, prevItem?.legendaryAffix, nextItem.legendaryAffix);
}

/**
 * 枠ごとに選ぶレアステータス(legendaryAffixGroups)を枠の位置ごとに持ち越す。
 * 1枠も持ち越せなければ undefined。
 */
export function carryOverLegendaryAffixGroups(
  prevItem: EquipmentItem | undefined,
  nextItem: EquipmentItem,
  selections: readonly (LegendaryAffixSelection | undefined)[] | undefined,
  talentSchoolId: number,
): (LegendaryAffixSelection | undefined)[] | undefined {
  if (!selections) return undefined;
  const nextGroups = getLegendaryAffixGroups(nextItem, talentSchoolId);
  if (!nextGroups) return undefined;
  const prevGroups = prevItem ? getLegendaryAffixGroups(prevItem, talentSchoolId) : null;
  // 選択肢セットが同じ枠どうしでは同じ効果を重複して選べないため、重複する分は未選択にする。
  const used = new Set<string>();
  const carried = nextGroups.map((group, i) => {
    const sel = carrySelection(selections[i], prevGroups?.[i], group);
    if (!sel) return undefined;
    const key = `${getLegendaryAffixGroupPoolKey(group)}|${sel.attrId}`;
    if (used.has(key)) return undefined;
    used.add(key);
    return sel;
  });
  return carried.some((s) => s !== undefined) ? carried : undefined;
}
