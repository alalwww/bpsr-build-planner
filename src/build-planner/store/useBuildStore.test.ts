import { CURRENT_SAVE_SEASON_ID } from '../plan/saveSeason';
import { getDefaultPhantomLevel } from '../seasonSchedule';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { useBuildStore } from './useBuildStore';
import { stData } from '../phantom/phantomData';
import { PROFESSIONS } from '../profession';
import { DEFAULT_LOADOUT, getItemsBySlot } from '../equipment/equipmentData';

// ストアはモジュール単位のシングルトンのため、各テスト前に初期状態へ明示的に復元する
// (localStorageが存在しないnode環境ではautoSaveOnMountは常にnullになるため、
// 初期状態は STATIC_AUTOSAVE_DEFAULTS/DEFAULT_LOADOUT 相当になる)。
const initialState = useBuildStore.getState();

beforeEach(() => {
  useBuildStore.setState(initialState, true);
});

describe('equipmentSlice', () => {
  it('equip: 装備時にperfectlineを最大値にリセットし、変更後の装備に無い伝説刻印を消去する', () => {
    const weapon = getItemsBySlot('weapon')[0];
    useBuildStore.getState().setLegendaryAffix('weapon', { attrId: 1, value: 100 });

    useBuildStore.getState().equip('weapon', weapon);

    const state = useBuildStore.getState();
    expect(state.equipped.weapon).toEqual(weapon);
    expect(state.legendaryAffixState.weapon).toBeUndefined();
  });

  it('equip: 変更後の装備にも同じレアステータスがあれば選択を持ち越す', () => {
    const find = (id: number) => getItemsBySlot('weapon').find((i) => i.id === id)!;
    // [極]断雷(Lv340) → [極]絶雷(Lv360)。どちらもレアステータス 11334 を持つ。
    useBuildStore.getState().equip('weapon', find(2001813));
    useBuildStore.getState().setLegendaryAffix('weapon', { attrId: 11334, value: 350 });

    useBuildStore.getState().equip('weapon', find(2001913));

    expect(useBuildStore.getState().legendaryAffixState.weapon).toEqual({
      attrId: 11334,
      value: 350,
    });
  });

  it('unequip: 装備・進化ステータス・伝説刻印・エンチャントをまとめて削除する', () => {
    const weapon = getItemsBySlot('weapon')[0];
    useBuildStore.getState().equip('weapon', weapon);
    useBuildStore.getState().setEvolutionStat('weapon', 0, 'crit');
    useBuildStore.getState().setSlotEnchant('weapon', 999);

    useBuildStore.getState().unequip('weapon');

    const state = useBuildStore.getState();
    expect(state.equipped.weapon).toBeUndefined();
    expect(state.evolutionStats.weapon).toBeUndefined();
    expect(state.slotEnchants.weapon).toBeUndefined();
  });

  it('resetEquipmentForProfessionChange: メインステータス変更時は上下半身装備も外し、装着効果・伝説刻印・レアステータスも消去する', () => {
    const weapon = getItemsBySlot('weapon')[0];
    const head = getItemsBySlot('head')[0];
    useBuildStore.getState().equip('weapon', weapon);
    useBuildStore.getState().equip('head', head);
    useBuildStore.getState().setSlotEnchant('weapon', 999);
    useBuildStore.getState().setSlotEnchant('head', 998);
    useBuildStore.getState().setLegendaryAffix('weapon', { attrId: 1, value: 100 });
    useBuildStore.getState().setLegendaryAffixGroup('head', 0, { attrId: 2, value: 200 });

    useBuildStore.getState().resetEquipmentForProfessionChange(true);

    const state = useBuildStore.getState();
    expect(state.equipped.weapon).toBeUndefined();
    expect(state.equipped.head).toBeUndefined();
    expect(state.evolutionStats).toEqual({});
    expect(state.slotEnchants.weapon).toBeUndefined();
    expect(state.slotEnchants.head).toBeUndefined();
    expect(state.legendaryAffixState.weapon).toBeUndefined();
    expect(state.legendaryAffixGroupState.head).toBeUndefined();
  });

  it('resetEquipmentForProfessionChange: メインステータス不変時は武器のみ外し、武器の装着効果・伝説刻印のみ消去する', () => {
    const weapon = getItemsBySlot('weapon')[0];
    const head = getItemsBySlot('head')[0];
    useBuildStore.getState().equip('weapon', weapon);
    useBuildStore.getState().equip('head', head);
    useBuildStore.getState().setSlotEnchant('weapon', 999);
    useBuildStore.getState().setSlotEnchant('head', 998);
    useBuildStore.getState().setLegendaryAffix('weapon', { attrId: 1, value: 100 });

    useBuildStore.getState().resetEquipmentForProfessionChange(false);

    const state = useBuildStore.getState();
    expect(state.equipped.weapon).toBeUndefined();
    expect(state.equipped.head).toEqual(head);
    expect(state.slotEnchants.weapon).toBeUndefined();
    expect(state.slotEnchants.head).toBe(998);
    expect(state.legendaryAffixState.weapon).toBeUndefined();
  });
});

describe('talentSlice', () => {
  it('resetTalentForProfessionChange: R1/R2両方を対象プロフェッションの初期状態に戻す', () => {
    useBuildStore.getState().setTalentR1EnabledIds(new Set([1, 2, 3]));
    useBuildStore.getState().setTalentR2EnabledIds(new Set([4, 5]));

    const targetProfessionId = PROFESSIONS.shieldFighter.professionId;
    useBuildStore.getState().resetTalentForProfessionChange(targetProfessionId);

    const state = useBuildStore.getState();
    expect(state.talentR1EnabledIds).not.toEqual(new Set([1, 2, 3]));
    expect(state.talentR2EnabledIds).not.toEqual(new Set([4, 5]));
  });

  it('resetTalentR2ForType: R2のみリセットしR1は変更しない', () => {
    useBuildStore.getState().setTalentR1EnabledIds(new Set([1, 2, 3]));
    const before = useBuildStore.getState().talentR1EnabledIds;

    useBuildStore.getState().resetTalentR2ForType(PROFESSIONS.stormBlade.professionId, 1);

    expect(useBuildStore.getState().talentR1EnabledIds).toBe(before);
  });
});

describe('skillSlice', () => {
  it('toggleMasteryEquipped: 4個装着済みの状態で5個目は装着できない', () => {
    useBuildStore.getState().setMasteryEquippedState([true, true, true, true, false, false]);

    useBuildStore.getState().toggleMasteryEquipped(4);

    expect(useBuildStore.getState().masteryEquipped[4]).toBe(false);
  });

  it('toggleMasteryEquipped: 装着済みは常に解除できる', () => {
    useBuildStore.getState().setMasteryEquippedState([true, true, true, true, false, false]);

    useBuildStore.getState().toggleMasteryEquipped(0);

    expect(useBuildStore.getState().masteryEquipped[0]).toBe(false);
  });

  it('resetSkillForProfessionChange: マスタリー/固定スキルのみリセットしバトルイマジンは維持する', () => {
    useBuildStore.getState().setBattleImaginesState([42, null]);
    useBuildStore.getState().setMasteryLevelsState([10, 10]);

    useBuildStore.getState().resetSkillForProfessionChange('shieldFighter');

    const state = useBuildStore.getState();
    expect(state.battleImagines).toEqual([42, null]);
    expect(state.masteryLevels.every((lv) => lv === 30)).toBe(true);
  });

  it('resetSkillForProfessionChange: ロールスキルは新クラスのTalent別固定スキルにリセットされる', () => {
    useBuildStore.getState().setRoleSkillSlotsState([3021, 3022, 3023, 3024]);
    useBuildStore.getState().setRoleSkillRanksState([2, 3, 1, 4]);

    useBuildStore.getState().resetSkillForProfessionChange('shieldFighter');

    const state = useBuildStore.getState();
    expect(state.roleSkillSlots).toEqual([3011, 3012, 3013, 3014]);
    expect(state.roleSkillRanks).toEqual([1, 1, 1, 1]);
  });

  it('setRoleSkillSlot/setRoleSkillRank: 指定indexのみ更新する', () => {
    useBuildStore.getState().setRoleSkillSlotsState([3011, 3012, 3013, 3014]);
    useBuildStore.getState().setRoleSkillRanksState([0, 0, 0, 0]);

    useBuildStore.getState().setRoleSkillSlot(1, 3021);
    useBuildStore.getState().setRoleSkillRank(1, 3);

    const state = useBuildStore.getState();
    expect(state.roleSkillSlots).toEqual([3011, 3021, 3013, 3014]);
    expect(state.roleSkillRanks).toEqual([0, 3, 0, 0]);
  });
});

describe('moduleSlice', () => {
  it('setModuleSlot: 指定indexのみ更新し他は変更しない', () => {
    const config = { modId: 1, holes: [] };
    useBuildStore.getState().setModuleSlot(2, config);

    const state = useBuildStore.getState();
    expect(state.moduleSlots[2]).toEqual(config);
    expect(state.moduleSlots[0]).toBeNull();
  });
});

// S4祈願心相晶のテンプレート(9-16)は全て常時開放のため、未開放テンプレートの自動OFFロジックは
// テスト用の仮テンプレート(開放Lv17、ルートはテンプレート9のものを流用)を注入して検証する。
const LOCKED_TID = 90017;
// 常時開放の実テンプレート(src/data/season-talents.json: template 9「幻滅の崩界」)。
const OPEN_TID = 9;

beforeAll(() => {
  stData.templates[String(LOCKED_TID)] = {
    sortId: 99,
    rootNodeId: stData.templates[String(OPEN_TID)].rootNodeId,
    icon: '',
    unlockCondition: [[93, 4, 17]],
  };
});
afterAll(() => {
  delete stData.templates[String(LOCKED_TID)];
});

describe('phantomSlice', () => {
  it('initial state (no autosave data): 日付連動の既定祈願Lv・テンプレート未選択・OFF', () => {
    expect(initialState.phantomEnabled).toBe(false);
    expect(initialState.phantomLevel).toBe(getDefaultPhantomLevel());
    expect(initialState.phantomTemplateId).toBeNull();
  });

  it('setPhantomTemplateId: テンプレート変更してもnode/factor選択は保持される(ツリーごとにgroupId/sameGroupIdが重複しないため)', () => {
    useBuildStore.getState().setPhantomNodeSelection(1, 100);
    useBuildStore.getState().setPhantomFactorSlot(1, { classKey: 'stormBlade', grade: 3 });

    useBuildStore.getState().setPhantomTemplateId(999);

    const state = useBuildStore.getState();
    expect(state.phantomTemplateId).toBe(999);
    expect(state.phantomNodeSelections).toEqual({ 1: 100 });
    expect(state.phantomFactorSlots).toEqual({ 1: { classKey: 'stormBlade', grade: 3 } });
  });

  it('setPhantomTemplateIdState: 副作用なしでテンプレートIDのみ更新する', () => {
    useBuildStore.getState().setPhantomNodeSelection(1, 100);

    useBuildStore.getState().setPhantomTemplateIdState(999);

    const state = useBuildStore.getState();
    expect(state.phantomTemplateId).toBe(999);
    expect(state.phantomNodeSelections).toEqual({ 1: 100 });
  });

  it('setPhantomTemplateId: 未開放のツリー(テンプレート)を選択するとONがOFFに自動で切り替わる', () => {
    // LOCKED_TID はphantomLevel>=17が必要。
    useBuildStore.getState().setPhantomLevel(10);
    useBuildStore.getState().setPhantomEnabled(true);

    useBuildStore.getState().setPhantomTemplateId(LOCKED_TID);

    const state = useBuildStore.getState();
    expect(state.phantomTemplateId).toBe(LOCKED_TID);
    expect(state.phantomEnabled).toBe(false);
  });

  it('setPhantomEnabled: 未開放のツリーを選択中は手動でONにする操作を無視する', () => {
    useBuildStore.getState().setPhantomLevel(10);
    useBuildStore.getState().setPhantomTemplateId(LOCKED_TID); // Lv17必要、自動でOFFになる

    useBuildStore.getState().setPhantomEnabled(true);

    expect(useBuildStore.getState().phantomEnabled).toBe(false);
  });

  it('setPhantomEnabled: 開放済みのツリーならONにできる', () => {
    useBuildStore.getState().setPhantomLevel(1);
    useBuildStore.getState().setPhantomTemplateId(OPEN_TID); // 常時開放

    useBuildStore.getState().setPhantomEnabled(true);

    expect(useBuildStore.getState().phantomEnabled).toBe(true);
  });

  it('setPhantomEnabled: 未開放のツリーを選択中でもOFFにする操作は常に通す', () => {
    useBuildStore.getState().setPhantomLevel(1);
    useBuildStore.getState().setPhantomTemplateId(OPEN_TID);
    useBuildStore.getState().setPhantomEnabled(true);
    useBuildStore.getState().setPhantomLevel(10);
    useBuildStore.getState().setPhantomTemplateId(LOCKED_TID); // 未開放へ切替、自動OFF済み

    useBuildStore.getState().setPhantomEnabled(false);

    expect(useBuildStore.getState().phantomEnabled).toBe(false);
  });

  it('setPhantomTemplateId: 開放済みのツリーを選択してもONのままにする', () => {
    // OPEN_TIDはunlockConditionが空(常時開放)。LOCKED_TIDもLv20なら開放済み。
    useBuildStore.getState().setPhantomLevel(20);
    useBuildStore.getState().setPhantomTemplateId(OPEN_TID);
    useBuildStore.getState().setPhantomEnabled(true);

    useBuildStore.getState().setPhantomTemplateId(LOCKED_TID);

    const state = useBuildStore.getState();
    expect(state.phantomTemplateId).toBe(LOCKED_TID);
    expect(state.phantomEnabled).toBe(true);
  });

  it('setPhantomEnabled: ツリーが未選択の間は手動でONにする操作を無視する', () => {
    expect(useBuildStore.getState().phantomTemplateId).toBeNull();

    useBuildStore.getState().setPhantomEnabled(true);

    expect(useBuildStore.getState().phantomEnabled).toBe(false);
  });

  it('setPhantomTemplateId: ONのままツリーを未選択にした場合は自動でOFFにする', () => {
    useBuildStore.getState().setPhantomLevel(1);
    useBuildStore.getState().setPhantomTemplateId(OPEN_TID);
    useBuildStore.getState().setPhantomEnabled(true);

    useBuildStore.getState().setPhantomTemplateId(null);

    const state = useBuildStore.getState();
    expect(state.phantomTemplateId).toBeNull();
    expect(state.phantomEnabled).toBe(false);
  });

  it('setPhantomLevel: 選択中のツリーが未開放になった場合もONがOFFに自動で切り替わる', () => {
    useBuildStore.getState().setPhantomLevel(20);
    useBuildStore.getState().setPhantomTemplateId(LOCKED_TID); // Lv17必要、20は満たすので選択できる
    useBuildStore.getState().setPhantomEnabled(true);

    useBuildStore.getState().setPhantomLevel(10); // 17を下回る

    const state = useBuildStore.getState();
    expect(state.phantomTemplateId).toBe(LOCKED_TID);
    expect(state.phantomEnabled).toBe(false);
  });

  it('setPhantomLevel: 選択中のツリーが開放範囲内のままなら自動でOFFにしない', () => {
    useBuildStore.getState().setPhantomLevel(20);
    useBuildStore.getState().setPhantomTemplateId(LOCKED_TID);
    useBuildStore.getState().setPhantomEnabled(true);

    useBuildStore.getState().setPhantomLevel(25);

    expect(useBuildStore.getState().phantomEnabled).toBe(true);
  });
});

describe('planSlice', () => {
  it('selectProfession: 装備/スキル/アビリティのリセットを連鎖させ、typeをtype1に戻す', () => {
    useBuildStore.getState().selectProfessionType('type2');
    const weapon = getItemsBySlot('weapon')[0];
    useBuildStore.getState().equip('weapon', weapon);

    useBuildStore.getState().selectProfession('shieldFighter');

    const state = useBuildStore.getState();
    expect(state.professionKey).toBe('shieldFighter');
    expect(state.professionTypeKey).toBe('type1');
    expect(state.equipped.weapon).toBeUndefined();
  });

  it('selectProfessionType: 型固有レアステータス(蒼海武器等)を持つ武器は選択状態のみ消去し、装備は外さない', () => {
    const seriesWeapon = getItemsBySlot('weapon').find(
      (item) => item.legendaryAffixGroups && Object.keys(item.legendaryAffixGroups).length > 0,
    )!;
    useBuildStore.getState().equip('weapon', seriesWeapon);
    useBuildStore.getState().setLegendaryAffixGroup('weapon', 0, { attrId: 1, value: 100 });

    useBuildStore.getState().selectProfessionType('type2');

    const state = useBuildStore.getState();
    expect(state.equipped.weapon).toEqual(seriesWeapon);
    expect(state.legendaryAffixGroupState.weapon).toBeUndefined();
  });

  it('selectProfessionType: 型非依存レアステータス([極]/[匠]等)を持つ武器は選択状態を維持する', () => {
    const universalWeapon = getItemsBySlot('weapon').find(
      (item) => item.legendaryAffix && item.legendaryAffix.length > 0 && !item.legendaryAffixGroups,
    )!;
    useBuildStore.getState().equip('weapon', universalWeapon);
    useBuildStore.getState().setLegendaryAffix('weapon', { attrId: 1, value: 100 });

    useBuildStore.getState().selectProfessionType('type2');

    const state = useBuildStore.getState();
    expect(state.equipped.weapon).toEqual(universalWeapon);
    expect(state.legendaryAffixState.weapon).toEqual({ attrId: 1, value: 100 });
  });

  it('savePlan → loadPlan: 保存時のスナップショットが読込で復元される', () => {
    useBuildStore.getState().setAdventurerLevel(42);
    useBuildStore.getState().savePlan('テストプラン');

    const saved = useBuildStore.getState().buildPlans[0];
    expect(saved.name).toBe('テストプラン');
    expect(saved.adventurerLevel).toBe(42);

    useBuildStore.getState().setAdventurerLevel(1);
    useBuildStore.getState().loadPlan(saved.id);

    expect(useBuildStore.getState().adventurerLevel).toBe(42);
    expect(useBuildStore.getState().planName).toBe('テストプラン');
  });

  it('savePlan → loadPlan: 過去シーズン(S3)の因子が装着されたプランは、読込時に心相投影全体が初期状態にリセットされ、通知フラグが立つ', () => {
    // '202201'はS3の因子クラス。S4のデータ(phantom-factors.json)には存在しない。
    useBuildStore.getState().setPhantomEnabled(true);
    useBuildStore.getState().setPhantomTemplateIdState(OPEN_TID);
    useBuildStore.getState().setPhantomLevel(50);
    useBuildStore.getState().setPhantomNodeSelection(1, 12345);
    useBuildStore.getState().setPhantomFactorSlot(250, { classKey: '202201', grade: 1 });
    useBuildStore.getState().savePlan('S3因子プラン');
    const saved = useBuildStore.getState().buildPlans[0];

    // 保存後、編集中の状態だけを変えてから読込む(保存済みプラン一覧はそのまま)。
    useBuildStore.getState().setPhantomTemplateIdState(null);
    useBuildStore.getState().setPhantomLevel(1);
    expect(useBuildStore.getState().phantomLegacyFactorResetNotice).toBe(false);

    useBuildStore.getState().loadPlan(saved.id);

    const state = useBuildStore.getState();
    expect(state.phantomEnabled).toBe(false);
    expect(state.phantomTemplateId).toBeNull();
    expect(state.phantomLevel).toBe(getDefaultPhantomLevel());
    expect(state.phantomFactorSlots).toEqual({});
    expect(state.phantomNodeSelections).toEqual({});
    expect(state.phantomLegacyFactorResetNotice).toBe(true);

    useBuildStore.getState().dismissPhantomLegacyFactorResetNotice();
    expect(useBuildStore.getState().phantomLegacyFactorResetNotice).toBe(false);
  });

  it('savePlan → loadPlan: 廃止された過去シーズン(S3)の心相晶テンプレートを選択したプランはリセットされる', () => {
    // template 1(イマジンインパクト)はS3潜在心相晶で、S4のデータには存在しない。
    useBuildStore.getState().setPhantomTemplateIdState(1);
    useBuildStore.getState().setPhantomLevel(50);
    useBuildStore.getState().savePlan('S3テンプレートプラン');
    const saved = useBuildStore.getState().buildPlans[0];

    useBuildStore.getState().setPhantomTemplateIdState(null);

    useBuildStore.getState().loadPlan(saved.id);

    const state = useBuildStore.getState();
    expect(state.phantomTemplateId).toBeNull();
    expect(state.phantomLevel).toBe(getDefaultPhantomLevel());
    expect(state.phantomLegacyFactorResetNotice).toBe(true);
  });

  it('savePlan → loadPlan: 現行シーズンの因子が装着されたプランはリセットされない', () => {
    // src/data/phantom-factors.json: byClass["4001"].seasonId=4 (current)。
    useBuildStore.getState().setPhantomTemplateIdState(OPEN_TID);
    useBuildStore.getState().setPhantomLevel(50);
    useBuildStore.getState().setPhantomFactorSlot(250, { classKey: '4001', grade: 1 });
    useBuildStore.getState().savePlan('S4因子プラン');
    const saved = useBuildStore.getState().buildPlans[0];

    useBuildStore.getState().setPhantomLevel(1);
    useBuildStore.getState().setPhantomFactorSlot(250, null);

    useBuildStore.getState().loadPlan(saved.id);

    const state = useBuildStore.getState();
    expect(state.phantomTemplateId).toBe(OPEN_TID);
    expect(state.phantomLevel).toBe(50);
    expect(state.phantomFactorSlots).toEqual({ 250: { classKey: '4001', grade: 1 } });
    expect(state.phantomLegacyFactorResetNotice).toBe(false);
  });

  it('applyPlanState: 過去シーズン(saveSeasonId=3)に保存されたプランは、現行シーズンのテンプレート/因子でも心相投影を初期化する(心相投影以外は維持)', () => {
    useBuildStore.getState().setPhantomEnabled(true);
    useBuildStore.getState().setPhantomTemplateIdState(OPEN_TID);
    useBuildStore.getState().setPhantomLevel(50);
    useBuildStore.getState().setPhantomFactorSlot(250, { classKey: '4001', grade: 1 });
    useBuildStore.getState().setAdventurerLevel(42);
    const plan = { ...useBuildStore.getState().buildAutoSaveState('S3プラン'), saveSeasonId: 3 };

    useBuildStore.getState().applyPlanState(plan);

    const state = useBuildStore.getState();
    expect(state.phantomEnabled).toBe(false);
    expect(state.phantomTemplateId).toBeNull();
    expect(state.phantomLevel).toBe(getDefaultPhantomLevel());
    expect(state.phantomFactorSlots).toEqual({});
    expect(state.adventurerLevel).toBe(42);
    expect(state.phantomLegacyFactorResetNotice).toBe(true);
    // 再保存すると現行シーズンのデータになる。
    expect(state.buildAutoSaveState().saveSeasonId).toBe(CURRENT_SAVE_SEASON_ID);
  });

  it('applyPlanState: 過去シーズンのプランでも心相投影が未使用なら通知しない', () => {
    const plan = { ...useBuildStore.getState().buildAutoSaveState('S3未使用'), saveSeasonId: 3 };
    useBuildStore.getState().applyPlanState(plan);
    expect(useBuildStore.getState().phantomLegacyFactorResetNotice).toBe(false);
  });

  it('applyPlanState: 未開放のツリーがON状態のまま保存されていた(旧バージョン由来等の)プランは、読込時にOFFへ矯正する', () => {
    // LOCKED_TIDはphantomLevel>=17が必要。setPhantomLevel/setPhantomTemplateId
    // 経由では作れない不整合(enabled=true×未開放テンプレート)を手動で再現する。
    const plan = useBuildStore.getState().buildAutoSaveState('不整合プラン');
    useBuildStore.getState().applyPlanState({
      ...plan,
      phantomEnabled: true,
      phantomLevel: 10,
      phantomTemplateId: LOCKED_TID,
      phantomNodeSelections: {},
      phantomFactorSlots: {},
    });

    const state = useBuildStore.getState();
    expect(state.phantomTemplateId).toBe(LOCKED_TID);
    expect(state.phantomLevel).toBe(10);
    expect(state.phantomEnabled).toBe(false);
  });

  it('applyPlanState: ツリー未選択のままON状態で保存されていたプランは、読込時にOFFへ矯正する', () => {
    // 読込前の編集中の状態はONにしておく(直前の状態がONのまま残らないことも確認する)。
    useBuildStore.getState().setPhantomTemplateId(OPEN_TID);
    useBuildStore.getState().setPhantomEnabled(true);
    const plan = useBuildStore.getState().buildAutoSaveState('不整合プラン');

    useBuildStore
      .getState()
      .applyPlanState({ ...plan, phantomEnabled: true, phantomTemplateId: null });

    const state = useBuildStore.getState();
    expect(state.phantomTemplateId).toBeNull();
    expect(state.phantomEnabled).toBe(false);
  });

  it('applyPlanState: 編集中がツリー未選択でも、ツリーを選択してON状態で保存されたプランはONで読み込む', () => {
    useBuildStore.getState().setPhantomTemplateId(OPEN_TID);
    useBuildStore.getState().setPhantomEnabled(true);
    const plan = useBuildStore.getState().buildAutoSaveState('ONプラン');
    useBuildStore.getState().setPhantomTemplateId(null);
    expect(useBuildStore.getState().phantomEnabled).toBe(false);

    useBuildStore.getState().applyPlanState(plan);

    const state = useBuildStore.getState();
    expect(state.phantomTemplateId).toBe(OPEN_TID);
    expect(state.phantomEnabled).toBe(true);
  });

  it('deletePlan: 指定idのプランのみ削除する', () => {
    useBuildStore.getState().savePlan('A');
    useBuildStore.getState().savePlan('B');
    const [planB, planA] = useBuildStore.getState().buildPlans;

    useBuildStore.getState().deletePlan(planA.id);

    const remaining = useBuildStore.getState().buildPlans;
    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).toBe(planB.id);
  });

  it('renamePlan: 現在の編集中プラン名と一致していれば入力欄も追従する', () => {
    useBuildStore.getState().savePlan('旧名');
    const plan = useBuildStore.getState().buildPlans[0];
    useBuildStore.getState().setPlanName('旧名');

    useBuildStore.getState().renamePlan(plan.id, '新名');

    expect(useBuildStore.getState().planName).toBe('新名');
    expect(useBuildStore.getState().buildPlans[0].name).toBe('新名');
  });

  it('exportPlanCode → importPlanCode: エクスポート内容が読込で復元される(ラウンドトリップ)', () => {
    useBuildStore.getState().setAdventurerLevel(55);
    useBuildStore.getState().setPlanName('エクスポート用');

    const code = useBuildStore.getState().exportPlanCode();

    useBuildStore.getState().setAdventurerLevel(1);
    useBuildStore.getState().setPlanName('');

    const result = useBuildStore.getState().importPlanCode(code);

    expect(result).toBe('ok');
    expect(useBuildStore.getState().adventurerLevel).toBe(55);
    expect(useBuildStore.getState().planName).toBe('エクスポート用');
  });

  it('importPlanCode: 不正なコードはfailedを返し状態を変更しない', () => {
    const before = useBuildStore.getState().planName;

    const result = useBuildStore.getState().importPlanCode('not-a-valid-code');

    expect(result).toBe('failed');
    expect(useBuildStore.getState().planName).toBe(before);
  });

  it('applyPlanState: roleSkillSlots/roleSkillRanksが無いプラン(旧データ)はクラスのロール専用4種にフォールバックする', () => {
    useBuildStore.getState().setRoleSkillSlotsState([3021, 3022, 3023, 3024]);
    useBuildStore.getState().setRoleSkillRanksState([2, 3, 1, 4]);
    const plan = useBuildStore.getState().buildAutoSaveState('旧データ再現');
    // roleSkillSlots/roleSkillRanksが未設定の状態(旧バージョンのプラン)を再現する。
    const { roleSkillSlots: _slots, roleSkillRanks: _ranks, ...planWithoutRoleSkills } = plan;
    void _slots;
    void _ranks;

    useBuildStore
      .getState()
      .applyPlanState({ ...planWithoutRoleSkills, professionKey: 'shieldFighter' });

    const state = useBuildStore.getState();
    expect(state.roleSkillSlots).toEqual([3011, 3012, 3013, 3014]);
    expect(state.roleSkillRanks).toEqual([1, 1, 1, 1]);
  });

  it('applyPlanState: 旧データでroleSkillRanksに0が残っていてもLv.1へ補正され、以後の自動保存も1のまま書き戻される', () => {
    const plan = useBuildStore.getState().buildAutoSaveState('旧Lv0データ再現');
    // Lv表示欄が無かった旧UI時代の保存データを再現する(固定ロールスキルは常に0のまま保存されていた)。
    useBuildStore.getState().applyPlanState({
      ...plan,
      roleSkillSlots: [3011, 3012, 3013, 3014],
      roleSkillRanks: [0, 0, 0, 0],
    });

    const state = useBuildStore.getState();
    expect(state.roleSkillRanks).toEqual([1, 1, 1, 1]);

    // 補正後の状態をそのまま自動保存(buildAutoSaveState)しても0が復活しないことを確認する。
    const resaved = state.buildAutoSaveState();
    expect(resaved.roleSkillRanks).toEqual([1, 1, 1, 1]);
  });

  it('resetPlan: 装備をデフォルトの初期ロードアウトへ戻す', () => {
    const weapon = getItemsBySlot('weapon')[0];
    useBuildStore.getState().equip('weapon', weapon);
    useBuildStore.getState().setPlanName('編集中');

    useBuildStore.getState().resetPlan();

    const state = useBuildStore.getState();
    expect(state.planName).toBe('');
    expect(state.equipped).toEqual(DEFAULT_LOADOUT);
  });

  it('resetPlan: 心相投影(シーズンLv/テンプレート/ノード選択/因子装着)も初期値へ戻す', () => {
    useBuildStore.getState().setPhantomEnabled(true);
    useBuildStore.getState().setPhantomTemplateIdState(OPEN_TID);
    useBuildStore.getState().setPhantomLevel(50);
    useBuildStore.getState().setPhantomNodeSelection(1, 12345);
    // src/data/phantom-factors.json: byClass["4001"].seasonId=4 (current)。
    useBuildStore.getState().setPhantomFactorSlot(250, { classKey: '4001', grade: 1 });

    useBuildStore.getState().resetPlan();

    const state = useBuildStore.getState();
    expect(state.phantomEnabled).toBe(false);
    expect(state.phantomTemplateId).toBeNull();
    expect(state.phantomLevel).toBe(getDefaultPhantomLevel());
    expect(state.phantomNodeSelections).toEqual({});
    expect(state.phantomFactorSlots).toEqual({});
  });
});
