import type { StatId } from '../types';
import { substituteEffectDescParams } from '../components/gameText';
import {
  FACTOR_SINGLE_STAT_PCT_BONUS,
  IMAGINE_PCT_BASE,
  IMAGINE_PCT_FINAL,
  MOD_CAST_SPEED_FINAL_PCT_ATTR_ID,
  ORDINARY_EFFECT_BONUS,
  PHANTOM_ATTR_TO_STAT,
  PHANTOM_ORDINARY_PCT_ATTR_TO_STAT,
  PHANTOM_EFFECT_TYPE_BUFF,
  PHANTOM_EFFECT_TYPE_STAT,
  TALENT_ATK_SPEED_FINAL_PCT_ATTR_ID,
  type ImagineFinalStatId,
} from '../stats/attrMaps';
import type {
  PhantomAffixValue,
  PhantomFactorSlotValue,
  TreeStep,
  TreeStepKind,
} from './phantomData';
import {
  getActivePhantomNodeIds,
  getUnlockLevel,
  isFactorClassLegacy,
  pfData,
  stData,
} from './phantomData';
import { factorShortName, formatType1Effect, getNodeIcon, type GameDataT } from './phantomView';
import {
  affixRowLabel,
  aggregateAffixEffects,
  getActiveAffixes,
  getAffixGroup,
  getDuplicatedNonStackingGroups,
} from './phantomAffixData';
import { AFFIX_TYPE_STAT, AffixStatCollector } from '../stats/affixEffects';

// 効果一覧ダイアログ(合計セクション)専用の集計ロジック。calculateRawStats.ts の
// 祈願心相晶のノード・因子効果ブロックと同じ対応表(attrMaps.ts)を参照して独立に再集計する。
// 表示専用のため、他ソース(装備/アビリティ等)と混ざった合算値は扱わず、心相投影ツリー
// (固定ノード+因子スロット)由来の変化量のみを対象にする(S4で絆レベル効果は廃止)。

// pctBonus/finalPctと同じ単位規約(calculateRawStats.ts PERCENT_BASIS_POINTS): 10000 = 100%。
const PERCENT_BASIS_POINTS = 10000;

export interface PhantomStatDelta {
  statId: StatId;
  /** 平坦加算値(addStat相当)。 */
  flat: number;
  /** 基礎ステータス等への%乗算値、1/10000単位(addPctBonus相当)。 */
  pct: number;
  /** 収益逓減後の最終値への直接加算%、1/10000単位(phantomFinalPct相当)。 */
  finalPct: number;
}

export interface PhantomIndividualEffect {
  key: string;
  /** ノード名/因子名(表示用)。 */
  name: string;
  /** 効果説明文。ordinary由来は<br>等のタグを含む場合があるためrenderMarkupで描画すること。 */
  desc: string;
  /** ノード種別に応じたアイコンURL(getNodeIcon相当)。 */
  icon: string;
  /** 表示順ソートキー。初級(ordinary)は常に-1、中級(factor)は装着因子のtypeId
   * (S4: 2=恒常性/3=想像(旧第六感)/4=クラス恒常性/7=特異点)。 */
  sortOrder: number;
}

export interface PhantomAffixSummary {
  /** 全因子を通じて同種(group)をまとめた効果(通常は合計、重複不可は最大値)。 */
  affix: PhantomAffixValue;
  /** この映痕を埋め込んでいる因子の表示名(出現順、重複なし)。 */
  sources: string[];
  /** 重複不可の映痕が2つ以上選ばれている(値が最大の1つだけ反映される)。 */
  duplicated: boolean;
}

/** 合計の表に StatId を持たない映痕(攻撃速度/詠唱速度・クラス映痕)を出すための追加行。 */
export interface PhantomAffixStatRow {
  key: string;
  /** 行見出し(値を含まない)。 */
  label: string;
  /** 値を出す列。クラス映痕は加算、攻撃速度/詠唱速度は最終%。 */
  column: 'flat' | 'finalPct';
  /** 表示単位の値(percent なら 1.39 = 1.39%)。 */
  value: number;
  percent: boolean;
}

export interface PhantomEffectTotals {
  statDeltas: PhantomStatDelta[];
  /** 映痕の追加行(ステータス行の後ろに並べる)。攻撃速度/詠唱速度 → クラス映痕の順。 */
  affixStatRows: PhantomAffixStatRow[];
  individualEffects: PhantomIndividualEffect[];
  /** 映痕効果セクション用。ステータス映痕 → クラス映痕の順(各内は出現順)。 */
  affixEffects: PhantomAffixSummary[];
}

// 潜在Lv・現在の選択/因子装着状況から、心相投影ツリー由来のステータス変化を集計する。
// calculateRawStats.ts と異なり phantomEnabled(ON/OFF)は見ない(現在の設定内容そのものを
// 確認するためのダイアログのため、無効化中でも「有効にした場合の効果」を表示する)。
export function computePhantomEffectTotals(
  tg: GameDataT,
  phantomTemplateId: number,
  phantomLevel: number,
  phantomNodeSelections: Record<number, number>,
  phantomFactorSlots: Record<number, PhantomFactorSlotValue | null>,
  professionId: number,
): PhantomEffectTotals {
  const tmpl = stData.templates[String(phantomTemplateId)];
  if (!tmpl) return { statDeltas: [], affixStatRows: [], individualEffects: [], affixEffects: [] };

  const deltaMap = new Map<StatId, PhantomStatDelta>();
  const getDelta = (statId: StatId): PhantomStatDelta => {
    let entry = deltaMap.get(statId);
    if (!entry) {
      entry = { statId, flat: 0, pct: 0, finalPct: 0 };
      deltaMap.set(statId, entry);
    }
    return entry;
  };
  const addFlat = (statId: StatId, value: number) => {
    if (value === 0) return;
    getDelta(statId).flat += value;
  };
  const addPct = (statId: StatId, value: number) => {
    if (value === 0) return;
    getDelta(statId).pct += value;
  };
  const addFinalPct = (statId: StatId, value: number) => {
    if (value === 0) return;
    getDelta(statId).finalPct += value;
  };

  const individualEffects: PhantomIndividualEffect[] = [];
  // 映痕(S4): ステータス系は calculateRawStats と同じ振り分け(重複不可は全因子で最大値1つ)で集計する。
  const affixCollector = new AffixStatCollector();
  let affixAtkSpeed = 0;
  let affixCastSpeed = 0;
  // 映痕効果セクション用: 有効な因子の映痕(全因子分)と、group ごとの埋め込み元の因子名。
  const allAffixes: PhantomAffixValue[] = [];
  const activeFactors: PhantomFactorSlotValue[] = [];
  const affixSources = new Map<number, string[]>();

  const activeIds = getActivePhantomNodeIds(
    tmpl.rootNodeId,
    phantomTemplateId,
    phantomNodeSelections,
  );
  for (const nodeId of activeIds) {
    const node = stData.treeNodes[String(nodeId)];
    if (!node) continue;
    if (phantomLevel < getUnlockLevel(node.unlockCondition)) continue;

    if (node.nodeType === 1) {
      const oe = stData.ordinaryEffects[String(nodeId)];
      if (!oe) continue;
      const name = tg(`seasonTalents.ordinaryEffects.${nodeId}`);
      const icon = getNodeIcon(nodeId, 1);
      // type=1: PHANTOM_ORDINARY_PCT_ATTR_TO_STAT対応(S4「〇〇・精錬」ノード)は%乗算として
      // 集計し、それ以外は表示用にそのまま個別効果として列挙する。
      for (const e of oe.effects) {
        if (e[0] !== 1) continue;
        const pctStat = PHANTOM_ORDINARY_PCT_ATTR_TO_STAT[e[1]];
        if (pctStat) {
          addPct(pctStat, e[2]);
          continue;
        }
        individualEffects.push({
          key: `ordinary-${nodeId}-attr-${e[1]}`,
          name,
          desc: formatType1Effect(tg, e),
          icon,
          sortOrder: -1,
        });
      }
      // type=3: ORDINARY_EFFECT_BONUS対応があれば集計、なければ説明文をそのまま個別表示。
      const idx3 = oe.effects.findIndex((e) => e[0] === 3);
      if (idx3 >= 0) {
        const buffId = oe.effects[idx3][1];
        const bonus = ORDINARY_EFFECT_BONUS[buffId];
        if (bonus) {
          if (bonus.kind === 'flat') addFlat(bonus.stat, bonus.value);
          else addFinalPct(bonus.stat, bonus.value);
        } else {
          const tmplStr = tg(`attrDescs.${buffId}`, { defaultValue: '' });
          if (tmplStr) {
            const pars = oe.buffPars[idx3] ?? [];
            individualEffects.push({
              key: `ordinary-${nodeId}-buff-${buffId}`,
              name,
              desc: substituteEffectDescParams(tmplStr, pars),
              icon,
              sortOrder: -1,
            });
          }
        }
      }
      continue;
    }

    if (node.nodeType !== 2) continue;
    const slot = phantomFactorSlots[node.groupId];
    if (!slot) continue;
    if (isFactorClassLegacy(slot.classKey)) continue;
    const factorClass = pfData.byClass[slot.classKey];
    if (!factorClass) continue;
    if (factorClass.professionIds.length > 0 && !factorClass.professionIds.includes(professionId))
      continue;
    const gradeData = factorClass.grades[slot.grade - 1];
    if (!gradeData) continue;

    const slotName = tg(`seasonTalents.intermediateSlots.${node.groupId}`);
    const name = `${slotName}: ${factorShortName(tg, slot.classKey)} G${slot.grade}`;
    const icon = getNodeIcon(node.groupId, 2);
    // 極性(1)→恒常性(2)→第六感(3)→クラス恒常性(4)→クラス狂想(5)→真実(6)の順で
    // ソートするためのキー。装着中の因子クラス自身のtypeIdを使う(スロットの
    // factorTypesではなく、装着因子自体の分類で並べる)。
    const factorSortOrder = factorClass.typeId;

    for (const eff of gradeData.effects) {
      if (eff[0] !== PHANTOM_EFFECT_TYPE_STAT) continue;
      const [, attrId, value] = eff;
      const baseStatId = IMAGINE_PCT_BASE[attrId];
      if (baseStatId !== undefined) {
        addPct(baseStatId, value);
        continue;
      }
      const finalStatKey = IMAGINE_PCT_FINAL[attrId as ImagineFinalStatId];
      if (finalStatKey !== undefined) {
        addFinalPct(finalStatKey, value);
        continue;
      }
      const statId = PHANTOM_ATTR_TO_STAT[attrId];
      if (statId !== undefined) {
        addFlat(statId, value);
        continue;
      }
      const attrName = tg(`attributes.${attrId}`, { defaultValue: String(attrId) });
      individualEffects.push({
        key: `factor-${node.groupId}-attr-${attrId}`,
        name,
        desc: `${attrName} +${value}`,
        icon,
        sortOrder: factorSortOrder,
      });
    }

    for (let i = 0; i < gradeData.effects.length; i++) {
      const [effectType, buffId] = gradeData.effects[i];
      if (effectType !== PHANTOM_EFFECT_TYPE_BUFF) continue;
      const pars = gradeData.buffPars?.[i] ?? [];
      const singleStat = FACTOR_SINGLE_STAT_PCT_BONUS[buffId];
      if (singleStat) {
        addFinalPct(singleStat.stat, pars[singleStat.paramIndex] ?? 0);
        continue;
      }
      const tmplStr = tg(`attrDescs.${buffId}`, { defaultValue: '' });
      if (tmplStr) {
        individualEffects.push({
          key: `factor-${node.groupId}-buff-${buffId}`,
          name,
          desc: substituteEffectDescParams(tmplStr, pars, true),
          icon,
          sortOrder: factorSortOrder,
        });
      }
    }

    // 映痕: ステータス系は合計へ。クラス映痕(計算対象外)は全因子をまたいでまとめ、
    // ループ後に「映痕の効果」の個別効果として表示する。
    const affixes = getActiveAffixes(slot);
    affixCollector.add(affixes);
    allAffixes.push(...affixes);
    activeFactors.push(slot);
    const sourceName = `${factorShortName(tg, slot.classKey)} G${slot.grade}`;
    for (const affix of affixes) {
      const list = affixSources.get(affix.group);
      if (!list) affixSources.set(affix.group, [sourceName]);
      else if (!list.includes(sourceName)) list.push(sourceName);
    }
  }
  const aggregatedAffixes = aggregateAffixEffects(allAffixes);

  affixCollector.apply({
    flat: addFlat,
    pct: addPct,
    finalPct: addFinalPct,
    atkSpeed: (percent) => {
      affixAtkSpeed += percent;
    },
    castSpeed: (percent) => {
      affixCastSpeed += percent;
    },
  });
  // 攻撃速度/詠唱速度は StatId を持たない(最終%直接加算)ため、表の追加行として最終%列に出す。
  const affixStatRows: PhantomAffixStatRow[] = [];
  for (const [attrId, percent] of [
    [TALENT_ATK_SPEED_FINAL_PCT_ATTR_ID, affixAtkSpeed],
    [MOD_CAST_SPEED_FINAL_PCT_ATTR_ID, affixCastSpeed],
  ] as const) {
    if (percent === 0) continue;
    affixStatRows.push({
      key: `affix-speed-${attrId}`,
      label: tg(`attributes.${attrId}`, { defaultValue: String(attrId) }),
      column: 'finalPct',
      value: percent,
      percent: true,
    });
  }
  // クラス映痕(計算対象外): 全因子をまたいで同種をまとめ(映痕効果セクションと同じ集計)、
  // 表の追加行として加算列に出す。
  for (const affix of aggregatedAffixes) {
    const group = getAffixGroup(affix.group);
    if (!group || group.affixType === AFFIX_TYPE_STAT) continue;
    const percent = group.unit === 'percent';
    affixStatRows.push({
      key: `affix-class-${affix.group}`,
      label: affixRowLabel(tg, affix.group),
      column: 'flat',
      value: percent ? affix.value / 100 : affix.value,
      percent,
    });
  }

  // 初級(sortOrder=-1)→中級(装着因子のtypeId昇順)の順に整列。
  // Array.sortは安定ソートのため、同じsortOrder内の元の並び順(ノード出現順)は保たれる。
  individualEffects.sort((a, b) => a.sortOrder - b.sortOrder);

  // 映痕効果: 全因子をまたいで同種をまとめる(重複不可は全因子で最大値1つ = AffixStatCollector と同じ規則)。
  const duplicatedGroups = getDuplicatedNonStackingGroups(activeFactors);
  const affixTypeOrder = (group: number) =>
    getAffixGroup(group)?.affixType === AFFIX_TYPE_STAT ? 0 : 1;
  const affixEffects = aggregatedAffixes
    .slice()
    .sort((a, b) => affixTypeOrder(a.group) - affixTypeOrder(b.group))
    .map((affix) => ({
      affix,
      sources: affixSources.get(affix.group) ?? [],
      duplicated: duplicatedGroups.has(affix.group),
    }));

  return {
    statDeltas: [...deltaMap.values()],
    affixStatRows,
    individualEffects,
    affixEffects,
  };
}

export function formatPctDelta(rawValue: number): number {
  return rawValue / (PERCENT_BASIS_POINTS / 100);
}

// ---- 中級/初級ノード一覧(選択済みルート/未開放ルートの判定) ----

export type PhantomNodeRowStatus = 'active' | 'locked-level' | 'locked-route';

export interface PhantomNodeRow {
  nodeId: number;
  status: PhantomNodeRowStatus;
  /** treeSteps全体における出現順(1始まり)。PhantomNodeConfigのnumberedSlotNameと同じ採番。 */
  stepNum: number;
}

const ORDINARY_KINDS: TreeStepKind[] = ['fixed-ordinary', 'choice-ordinary'];
const FACTOR_KINDS: TreeStepKind[] = ['solo-factor', 'choice-factor-type', 'path-factor'];

// treeSteps(テンプレートの全ノードを網羅する構造。未選択の分岐先も含む)を走査し、
// 各ノードが「選択中で潜在Lvも十分(active)」「選択中だが潜在Lv不足(locked-level)」
// 「選択しなかったルート(locked-route)」のいずれかを判定する。
function computeNodeRows(
  treeSteps: TreeStep[],
  activeNodeIds: ReadonlySet<number>,
  levelUnlockedNodeIds: ReadonlySet<number>,
  phantomNodeSelections: Record<number, number>,
  kinds: TreeStepKind[],
): PhantomNodeRow[] {
  const rows: PhantomNodeRow[] = [];
  treeSteps.forEach((step, stepIdx) => {
    if (!kinds.includes(step.kind)) return;
    const stepNum = stepIdx + 1;
    if (step.kind === 'fixed-ordinary' || step.kind === 'solo-factor') {
      const nodeId = step.nodeIds[0];
      rows.push({
        nodeId,
        stepNum,
        status: levelUnlockedNodeIds.has(nodeId) ? 'active' : 'locked-level',
      });
      return;
    }
    let chosen: number | undefined;
    if (step.kind === 'path-factor') {
      const activeStepIds = step.nodeIds.filter((id) => activeNodeIds.has(id));
      if (activeStepIds.length === 0) {
        chosen = undefined;
      } else if (activeStepIds.length === 1) {
        chosen = activeStepIds[0];
      } else {
        const storedSel = phantomNodeSelections[step.sameGroupId];
        chosen =
          storedSel !== undefined && activeStepIds.includes(storedSel)
            ? storedSel
            : activeStepIds[0];
      }
    } else {
      chosen = phantomNodeSelections[step.sameGroupId] ?? step.nodeIds[0];
    }
    for (const nodeId of step.nodeIds) {
      if (nodeId === chosen) {
        rows.push({
          nodeId,
          stepNum,
          status: levelUnlockedNodeIds.has(nodeId) ? 'active' : 'locked-level',
        });
      } else {
        rows.push({ nodeId, stepNum, status: 'locked-route' });
      }
    }
  });
  return rows;
}

export function computeOrdinaryNodeRows(
  treeSteps: TreeStep[],
  activeNodeIds: ReadonlySet<number>,
  levelUnlockedNodeIds: ReadonlySet<number>,
  phantomNodeSelections: Record<number, number>,
): PhantomNodeRow[] {
  return computeNodeRows(
    treeSteps,
    activeNodeIds,
    levelUnlockedNodeIds,
    phantomNodeSelections,
    ORDINARY_KINDS,
  );
}

export function computeFactorNodeRows(
  treeSteps: TreeStep[],
  activeNodeIds: ReadonlySet<number>,
  levelUnlockedNodeIds: ReadonlySet<number>,
  phantomNodeSelections: Record<number, number>,
): PhantomNodeRow[] {
  return computeNodeRows(
    treeSteps,
    activeNodeIds,
    levelUnlockedNodeIds,
    phantomNodeSelections,
    FACTOR_KINDS,
  );
}
