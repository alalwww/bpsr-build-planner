import type { StateCreator } from 'zustand';
import { STATIC_AUTOSAVE_DEFAULTS } from '../plan/planDefaults';
import {
  canEnablePhantom,
  initPhantomNodeSelections,
  type PhantomFactorSlotValue,
} from '../phantom/phantomData';
import { getAutoSaveOnMount } from './autoSaveOnMount';
import { getDefaultPhantomLevel } from '../seasonSchedule';
import { needsPhantomReset } from '../plan/saveSeason';
import type { BuildStore } from './types';

export interface PhantomSlice {
  phantomEnabled: boolean;
  phantomLevel: number;
  phantomTemplateId: number | null;
  phantomNodeSelections: Record<number, number>;
  phantomFactorSlots: Record<number, PhantomFactorSlotValue | null>;
  setPhantomEnabled: (enabled: boolean) => void;
  setPhantomLevel: (level: number) => void;
  // インタラクティブ用: テンプレート変更時、そのツリー未選択箇所をデフォルト値で
  // 補完する副作用を持つ(他ツリー分の選択/因子装着は保持したまま切り替わる)。
  setPhantomTemplateId: (id: number | null) => void;
  // 生セッター。プラン読込/リセット専用(上記の副作用を発火させない)。
  setPhantomTemplateIdState: (id: number | null) => void;
  setPhantomNodeSelection: (sameGroupId: number, nodeId: number) => void;
  setPhantomNodeSelectionsState: (selections: Record<number, number>) => void;
  setPhantomFactorSlot: (groupId: number, factor: PhantomFactorSlotValue | null) => void;
  setPhantomFactorSlotsState: (slots: Record<number, PhantomFactorSlotValue | null>) => void;
}

export const createPhantomSlice: StateCreator<BuildStore, [], [], PhantomSlice> = (set) => {
  const autoSaveOnMount = getAutoSaveOnMount().state;
  // 過去シーズンに保存された自動保存データ(S4ではS3潜在心相晶のデータ)や、廃止された心相晶
  // テンプレート/因子が残っているデータは、心相投影の状態(有効化/シーズンLv/テンプレート/
  // ノード選択/因子装着)を初期状態にリセットする(通知はPlanSlice側の
  // phantomLegacyFactorResetNotice、判定は saveSeason.ts)。
  const hasLegacyOnMount = needsPhantomReset(autoSaveOnMount);
  const initialPhantomLevel = hasLegacyOnMount
    ? getDefaultPhantomLevel()
    : (autoSaveOnMount?.phantomLevel ?? getDefaultPhantomLevel());
  const initialPhantomTemplateId = hasLegacyOnMount
    ? STATIC_AUTOSAVE_DEFAULTS.phantomTemplateId
    : (autoSaveOnMount?.phantomTemplateId ?? STATIC_AUTOSAVE_DEFAULTS.phantomTemplateId);
  // ツリーが未選択・未開放のままONで保存/読込されたデータは、起動時にOFFへ矯正する
  // (setPhantomTemplateId/setPhantomLevelの自動OFFと同じ判定基準)。
  const initialPhantomEnabled =
    !hasLegacyOnMount &&
    (autoSaveOnMount?.phantomEnabled ?? STATIC_AUTOSAVE_DEFAULTS.phantomEnabled) &&
    canEnablePhantom(initialPhantomTemplateId, initialPhantomLevel);

  return {
    phantomEnabled: initialPhantomEnabled,
    phantomLevel: initialPhantomLevel,
    phantomTemplateId: initialPhantomTemplateId,
    phantomNodeSelections: hasLegacyOnMount
      ? STATIC_AUTOSAVE_DEFAULTS.phantomNodeSelections
      : autoSaveOnMount?.phantomNodeSelections
        ? autoSaveOnMount.phantomNodeSelections
        : autoSaveOnMount?.phantomTemplateId != null
          ? initPhantomNodeSelections(autoSaveOnMount.phantomTemplateId)
          : {},
    phantomFactorSlots: hasLegacyOnMount
      ? STATIC_AUTOSAVE_DEFAULTS.phantomFactorSlots
      : (autoSaveOnMount?.phantomFactorSlots ?? STATIC_AUTOSAVE_DEFAULTS.phantomFactorSlots),

    // ツリーが未選択、または未開放のツリーを選択中は、ONにする操作でもOFFにする(自動OFF後に
    // 再びONへ戻せてしまうと自動OFFの意味がなくなるため。プラン読込時に、読み込んだツリーが
    // 未選択・未開放ならONの指定をOFFへ矯正する役割も兼ねる)。OFFにする操作は常に許可する。
    setPhantomEnabled: (phantomEnabled) =>
      set((state) => ({
        phantomEnabled:
          phantomEnabled && canEnablePhantom(state.phantomTemplateId, state.phantomLevel),
      })),
    setPhantomLevel: (phantomLevel) =>
      set((state) => ({
        phantomLevel,
        // ツリーが未開放になった(またはなったまま)場合、ONなら自動でOFFにする。
        phantomEnabled:
          state.phantomEnabled && canEnablePhantom(state.phantomTemplateId, phantomLevel),
      })),
    setPhantomTemplateIdState: (phantomTemplateId) => set({ phantomTemplateId }),
    setPhantomNodeSelectionsState: (phantomNodeSelections) => set({ phantomNodeSelections }),
    setPhantomFactorSlotsState: (phantomFactorSlots) => set({ phantomFactorSlots }),

    setPhantomTemplateId: (id) =>
      set((state) => ({
        phantomTemplateId: id,
        // groupId/sameGroupIdはテンプレートをまたいで重複しないため、他ツリー分のキーを
        // 残したままマージしても計算(getActivePhantomNodeIds等)には影響しない。これにより
        // ツリーを切り替えても各ツリーの選択/因子装着状況が保持される。
        phantomNodeSelections:
          id != null
            ? { ...initPhantomNodeSelections(id), ...state.phantomNodeSelections }
            : state.phantomNodeSelections,
        // ツリーを未選択にした場合や未開放のツリーを選択した場合、ONなら自動でOFFにする。
        phantomEnabled: state.phantomEnabled && canEnablePhantom(id, state.phantomLevel),
      })),

    setPhantomNodeSelection: (sameGroupId, nodeId) =>
      set((state) => ({
        phantomNodeSelections: { ...state.phantomNodeSelections, [sameGroupId]: nodeId },
      })),

    setPhantomFactorSlot: (groupId, factor) =>
      set((state) => ({
        phantomFactorSlots: { ...state.phantomFactorSlots, [groupId]: factor },
      })),
  };
};
