import { describe, expect, it } from 'vitest';
import { computeStatsBundle } from './derivedSelectors';
import { useBuildStore } from './useBuildStore';

// 回帰テスト: computeStatsBundle が state 非依存に毎回新規オブジェクトを返すと、
// Zustand の useShallow selector で無限レンダリングループになる
// (「getSnapshotの結果はキャッシュされるべき」警告 → Maximum update depth exceeded)。
// 実際にブラウザで踏んだ不具合のため、参照安定性をユニットテストで固定する。
describe('computeStatsBundle', () => {
  it('入力状態が変わらなければ、各フィールドの参照が呼び出し間で安定している', () => {
    const state = useBuildStore.getState();

    const first = computeStatsBundle(state);
    const second = computeStatsBundle(state);

    expect(second.stats).toBe(first.stats);
    expect(second.rawStats).toBe(first.rawStats);
    expect(second.rawStatsBreakdown).toBe(first.rawStatsBreakdown);
    expect(second.derivedStats).toBe(first.derivedStats);
    expect(second.abilityScore).toBe(first.abilityScore);
    expect(second.roleSkills).toBe(first.roleSkills);
    expect(second.talentNodesById).toBe(first.talentNodesById);
    expect(second.skillReplacements).toBe(first.skillReplacements);
  });

  it('関係する状態が変わればstats/abilityScoreの参照が変化する', () => {
    const before = computeStatsBundle(useBuildStore.getState());

    useBuildStore.getState().setAdventurerLevel(useBuildStore.getState().adventurerLevel + 1);
    const after = computeStatsBundle(useBuildStore.getState());

    expect(after.stats).not.toBe(before.stats);
    expect(after.abilityScore).not.toBe(before.abilityScore);
  });

  it('料理バフ有効時(statCorrectionEnabled=false)でも、参照が呼び出し間で安定している', () => {
    // 実際に踏んだ不具合: statCorrectionEnabled=falseの分岐で{}リテラルを都度生成しており、
    // cookingAdjustmentsが1件以上ある状態(料理バフ有効時)でstats等の参照が毎回変わっていた。
    useBuildStore.getState().setCookingBuff({ cookingEnabled: true, cookingAtkValue: 210 });
    const state = useBuildStore.getState();

    const first = computeStatsBundle(state);
    const second = computeStatsBundle(state);

    expect(second.stats).toBe(first.stats);
    expect(second.rawStatsBreakdown).toBe(first.rawStatsBreakdown);
  });

  // ツインストライカー双炎型の器用さ→物理攻撃力%は、器用さ%確定後に最終%バケツへ加えて最終段を
  // もう一度通す(2段目は別のmemoインスタンス)。2026-12-04 実測で、他の攻撃力%補正と加算してから
  // 一度だけ乗算し、ボーナス%の端数は切り捨てることを確認済み。
  it('ツインストライカー双炎型: 器用さ→物攻%を最終%バケツで反映し、参照も安定している', () => {
    useBuildStore.setState({ professionKey: 'twinStriker', professionTypeKey: 'type1' });
    // 直前のテストで有効にした料理バフ(物攻への平坦加算)を外し、器用さ補正だけを見る。
    useBuildStore.getState().setCookingBuff({ cookingEnabled: false });
    const state = useBuildStore.getState();

    const first = computeStatsBundle(state);
    const second = computeStatsBundle(state);

    expect(second.stats).toBe(first.stats);
    expect(second.rawStatsBreakdown).toBe(first.rawStatsBreakdown);

    const bonus = Math.floor(first.stats.mastery * 0.2 * 100 + 1e-9);
    expect(bonus).toBeGreaterThan(0);
    expect(first.stats.atk).toBe(
      Math.trunc(first.derivedStats.physicalAtk * (1 + bonus / 10000) + 1e-9),
    );
  });
});
