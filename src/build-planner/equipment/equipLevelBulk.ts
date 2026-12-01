import type { Profession } from '../profession';
import type { EquipmentItem, EquipmentSlotId } from '../types';
import { getGearType, getItemsBySlot } from './equipmentData';

// 装備レベル一括変更: 装備中の各部位を、指定したLv帯(GS320台/340台/360台)やレイド装備
// (セット効果のある装備)の「同じような効果の装備」へまとめて入れ替える。
//
// 入れ替え先の選び方(部位ごと):
//   1. 現在の装備と互換性がある(値以外のステータス構成が同じ)装備が変更先のLv帯にあれば、
//      同じ装備種別のものを選ぶ。[極]→[極]・[匠]→[匠]は進化ステータスが同じもの、
//      レイド装備は同じ系統(通常/イミテーション)のもの、突破のある武器(暁光等)は同じ系列で
//      装備レベルが一致する突破段階を選ぶ。
//   2. 互換性がない場合(レイド⇔通常の切り替え、未装備等)は、変更先の[極]の一番最初のもの
//      (レイド帯で[極]が無い場合は変更先の一番最初の装備)を選ぶ。
// レイド帯にセット装備が無い部位(武器・耳飾り等)は、同じGSの通常帯から選ぶ。

export type EquipLevelBulkTier = 'lv320' | 'lv340' | 'lv360' | 'lv340raid' | 'lv360raid';

export const EQUIP_LEVEL_BULK_TIERS: EquipLevelBulkTier[] = [
  'lv320',
  'lv340',
  'lv340raid',
  'lv360',
  'lv360raid',
];

const TIER_DEFS: Record<EquipLevelBulkTier, { gs: number; raid: boolean }> = {
  lv320: { gs: 320, raid: false },
  lv340: { gs: 340, raid: false },
  lv360: { gs: 360, raid: false },
  lv340raid: { gs: 340, raid: true },
  lv360raid: { gs: 360, raid: true },
};

/** 部位の装備候補のうち、クラスで装備できるもの(装備選択ダイアログの候補と同じ条件)。 */
export function isItemForProfession(item: EquipmentItem, profession: Profession): boolean {
  if (item.slot === 'weapon') return item.weaponProfessionId === profession.professionId;
  const gearType = getGearType(item);
  return gearType === null || gearType === profession.mainStat;
}

const byId = (a: EquipmentItem, b: EquipmentItem) => a.id - b.id;

/** 同じLv帯・同じ区分(レイド/通常)の装備(欠番を除く。id昇順)。 */
function bandItems(items: readonly EquipmentItem[], gs: number, raid: boolean): EquipmentItem[] {
  return items
    .filter((i) => !i.discarded && i.equipGs === gs && (i.suitId != null) === raid)
    .sort(byId);
}

/**
 * 一括変更の変更先候補(部位の候補一覧。id昇順)。レイド帯でセット装備が無い部位は、
 * 同じGSの通常帯の装備を返す。
 */
export function getEquipLevelBulkCandidates(
  slot: EquipmentSlotId,
  profession: Profession,
  tier: EquipLevelBulkTier,
): EquipmentItem[] {
  const { gs, raid } = TIER_DEFS[tier];
  const items = getItemsBySlot(slot).filter((i) => isItemForProfession(i, profession));
  const band = bandItems(items, gs, raid);
  return raid && band.length === 0 ? bandItems(items, gs, false) : band;
}

function kindKey(item: EquipmentItem): string {
  if (item.suitId != null) return 'suit';
  return item.variantTag ?? `q${item.quality}`;
}

// 値以外のステータス構成。伝説武器(quality 5)は同じ突破系列どうしのみ互換とする
// (別系列の伝説武器はレアステータスの選択肢が異なるため)。
function signature(item: EquipmentItem): string {
  const parts = [
    kindKey(item),
    item.baseStats.map((s) => s[0]).join(','),
    item.evo.map((s) => s[0]).join(','),
  ];
  if (item.suitId == null && item.quality === 5) parts.push(`bt${item.btGroupId ?? item.id}`);
  return parts.join('|');
}

/**
 * 装備中の装備を変更先のLv帯へ入れ替えた場合の装備を返す。変更先が無い(候補が空)場合は
 * undefined。現在の装備のまま(同じ装備・その突破段階)の場合は現在の装備を返す。
 */
export function resolveEquipLevelBulkTarget(
  slot: EquipmentSlotId,
  current: EquipmentItem | undefined,
  profession: Profession,
  tier: EquipLevelBulkTier,
): EquipmentItem | undefined {
  const candidates = getEquipLevelBulkCandidates(slot, profession, tier);
  if (candidates.length === 0) return undefined;

  if (current) {
    const items = getItemsBySlot(slot).filter((i) => isItemForProfession(i, profession));
    // 突破段階の装備は、突破前(ベース)の装備として互換性を判定する。
    const base =
      current.btTime && current.btGroupId
        ? (items.find((i) => i.id === current.btGroupId) ?? current)
        : current;
    // 突破のある装備は、変更先のLvと一致する同じ系列の突破段階を優先する。現在の装備が
    // すでに変更先のLv帯(GS320台等)にある場合は、突破段階を下げないよう現在の装備のままとする。
    const sameSeries = candidates.find(
      (c) => current.btGroupId != null && c.btGroupId === current.btGroupId,
    );
    if (sameSeries) {
      const { gs } = TIER_DEFS[tier];
      return current.equipGs >= gs && current.equipGs < gs + 20 ? current : sameSeries;
    }

    const sig = signature(base);
    const sources = bandItems(items, base.equipGs, base.suitId != null).filter(
      (i) => signature(i) === sig,
    );
    const matches = candidates.filter((c) => signature(c) === sig);
    if (matches.length > 0) {
      // 同じ構成の装備が複数ある場合(レイド装備の通常/イミテーション等)は並び順で対応させる。
      const index = Math.max(
        0,
        sources.findIndex((i) => i.id === base.id),
      );
      const target = matches[Math.min(index, matches.length - 1)];
      return target.id === base.id ? current : target;
    }
  }

  return candidates.find((c) => c.variantTag === 'kiwami') ?? candidates[0];
}
