import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from 'react-i18next';
import CollapsibleSection from '../components/CollapsibleSection';
import ConfirmDialog from '../components/ConfirmDialog';
import DraggableDialog from '../components/DraggableDialog';
import SelectDropdown, { type SelectOption } from '../components/SelectDropdown';
import ToggleButtonGroup from '../components/ToggleButtonGroup';
import { useSessionState } from '../components/useSessionState';
import type { Profession, ProfessionTypeKey } from '../profession';
import { useBuildStore } from '../store/useBuildStore';
import EquipmentItemPopup from './EquipmentItemPopup';
import type { EquipmentItem, EquipmentSlotId, EquippedItems } from '../types';
import { ALL_EQUIPMENT_SLOTS, getItemsBySlot, getMaxPerfectline } from './equipmentData';
import {
  CANDIDATE_GS_FILTERS,
  CANDIDATE_KIND_FILTERS,
  compareCandidates,
  filterCandidates,
  getItemNameColor,
  type CandidateGsFilter,
  type CandidateKindFilter,
} from './equipmentSlotPickerData';
import {
  EQUIP_LEVEL_BULK_TIERS,
  isItemForProfession,
  resolveEquipLevelBulkTarget,
  type EquipLevelBulkTier,
} from './equipLevelBulk';

interface EquipLevelBulkDialogProps {
  equipped: EquippedItems;
  profession: Profession;
  professionTypeKey: ProfessionTypeKey;
  onEquip: (slot: EquipmentSlotId, item: EquipmentItem) => void;
  /** 部位のアイコン(未装備時のプレースホルダー)。 */
  getSlotIcon: (slot: EquipmentSlotId) => string | undefined;
  /** 候補の絞り込み(装備選択ダイアログと共通の状態)。 */
  candidateGsFilter: CandidateGsFilter | null;
  onSetCandidateGsFilter: (filter: CandidateGsFilter | null) => void;
  candidateKindFilter: CandidateKindFilter | null;
  onSetCandidateKindFilter: (filter: CandidateKindFilter | null) => void;
  onClose: () => void;
}

/** 部位ごとの変更後の装備ID(未設定/null = 変更しない)。 */
type SlotPlan = Partial<Record<EquipmentSlotId, number | null>>;

/** ポップアップと基準位置(ドロップダウンの列の左端)の間の余白(px)。 */
const POPUP_GAP = 8;

/**
 * 装備の詳細ポップアップ。current = 現在の装備(変更後のドロップダウン側に表示)、
 * candidate = 変更後の候補(ドロップダウンの左、現在の装備の列に重ねて表示)。
 */
interface ItemPopupState {
  kind: 'current' | 'candidate';
  slot: EquipmentSlotId;
  item: EquipmentItem;
  x: number;
  y: number;
}

// 装備レベル一括変更ダイアログ。部位ごとに変更後の装備をドロップダウンで選び、「反映」で
// まとめて装備してダイアログを閉じる。上部の一括変更先(GS320台/340台/360台・レイド)を
// 選ぶと、全部位の変更後を同じような効果の装備(resolveEquipLevelBulkTarget)でまとめて埋める。
function EquipLevelBulkDialog({
  equipped,
  profession,
  professionTypeKey,
  onEquip,
  getSlotIcon,
  candidateGsFilter,
  onSetCandidateGsFilter,
  candidateKindFilter,
  onSetCandidateKindFilter,
  onClose,
}: EquipLevelBulkDialogProps) {
  const { t } = useTranslation();
  const [tier, setTier] = useState<EquipLevelBulkTier | null>(null);
  const [plan, setPlan] = useState<SlotPlan>({});
  // 絞り込みの開閉状態は装備選択ダイアログと共通(セッション中のみ保持)。
  const [filterExpanded, setFilterExpanded] = useSessionState(
    'equipmentCandidateFilterExpanded',
    true,
  );
  // 選択済みの変更後を上書きする一括変更の確認待ち(確定するまで反映しない)。
  const [pendingBulk, setPendingBulk] = useState<{
    tier: EquipLevelBulkTier;
    plan: SlotPlan;
  } | null>(null);

  const {
    refineLevels,
    perfectlines,
    evolutionStats,
    legendaryAffixState,
    legendaryAffixGroupState,
    slotEnchants,
  } = useBuildStore(
    useShallow((st) => ({
      refineLevels: st.refineLevels,
      perfectlines: st.perfectlines,
      evolutionStats: st.evolutionStats,
      legendaryAffixState: st.legendaryAffixState,
      legendaryAffixGroupState: st.legendaryAffixGroupState,
      slotEnchants: st.slotEnchants,
    })),
  );
  const gridRef = useRef<HTMLDivElement>(null);
  const [popup, setPopup] = useState<ItemPopupState | null>(null);

  // ポップアップはカーソルに追従させず固定位置に出す。横位置は変更後のドロップダウンの列の
  // 左端、縦位置は部位一覧の先頭行に揃える。
  const showPopup = (kind: ItemPopupState['kind'], slot: EquipmentSlotId, item: EquipmentItem) => {
    const grid = gridRef.current;
    const target = grid?.querySelector('.equip-level-bulk-dialog__target');
    const firstRow = grid?.querySelector('.equip-level-bulk-dialog__current');
    if (!target || !firstRow) return;
    setPopup({
      kind,
      slot,
      item,
      x: target.getBoundingClientRect().left,
      y: firstRow.getBoundingClientRect().top,
    });
  };

  const itemName = (item: EquipmentItem) => t(`items.${item.id}.name`, { ns: 'game-data' });
  // 装備のLv(装備レベル)を名前の前に添えた表示。
  const itemLabelWithLv = (item: EquipmentItem) => (
    <>
      <span className="equip-level-bulk-dialog__lv">Lv{item.equipGs}</span>
      {itemName(item)}
    </>
  );
  const slotItems = (slot: EquipmentSlotId) =>
    getItemsBySlot(slot).filter((i) => isItemForProfession(i, profession));

  const selectTier = (next: EquipLevelBulkTier | null) => {
    if (!next) {
      setTier(null);
      return;
    }
    const nextPlan: SlotPlan = {};
    for (const slot of ALL_EQUIPMENT_SLOTS) {
      const current = equipped[slot];
      const target = resolveEquipLevelBulkTarget(slot, current, profession, next);
      nextPlan[slot] = target && target.id !== current?.id ? target.id : null;
    }
    const overwrites = ALL_EQUIPMENT_SLOTS.some(
      (slot) => plan[slot] != null && plan[slot] !== nextPlan[slot],
    );
    if (overwrites) {
      setPendingBulk({ tier: next, plan: nextPlan });
      return;
    }
    setTier(next);
    setPlan(nextPlan);
  };

  // 変更後の装備で組んだ装備一覧(候補のセット効果のプレビュー用)。
  const plannedLoadout: EquippedItems = { ...equipped };
  for (const slot of ALL_EQUIPMENT_SLOTS) {
    const id = plan[slot];
    const item = id != null ? slotItems(slot).find((c) => c.id === id) : undefined;
    if (item) plannedLoadout[slot] = item;
  }

  const changes = ALL_EQUIPMENT_SLOTS.flatMap((slot) => {
    const id = plan[slot];
    if (id == null || id === equipped[slot]?.id) return [];
    const item = slotItems(slot).find((c) => c.id === id);
    return item ? [{ slot, item }] : [];
  });

  const apply = () => {
    for (const { slot, item } of changes) onEquip(slot, item);
    onClose();
  };

  const tierOptions: SelectOption<EquipLevelBulkTier | null>[] = [
    { value: null, label: t('buildPlanner.equipLevelBulk.tierPlaceholder'), muted: true },
    ...EQUIP_LEVEL_BULK_TIERS.map((value) => ({
      value,
      label: t(`buildPlanner.equipLevelBulk.tiers.${value}`),
    })),
  ];

  const renderSlotRow = (slot: EquipmentSlotId) => {
    const icon = getSlotIcon(slot);
    const current = equipped[slot];
    const selectedId = plan[slot] ?? null;
    const candidates = filterCandidates(
      slotItems(slot),
      candidateGsFilter,
      candidateKindFilter,
      selectedId ?? undefined,
    ).sort((a, b) => compareCandidates(a, b, itemName));
    const options: SelectOption<number | null>[] = [
      { value: null, label: t('buildPlanner.equipLevelBulk.keep'), muted: true },
      ...candidates.map((item) => ({
        value: item.id,
        label: itemName(item),
        selectedLabel: itemLabelWithLv(item),
        color: getItemNameColor(item),
        group: `Lv${item.equipGs}`,
      })),
    ];
    const slotLabel = t(`buildPlanner.slots.${slot}`);
    const resetLabel = t('buildPlanner.equipLevelBulk.reset');
    return (
      <div key={slot} className="equip-level-bulk-dialog__row">
        <span className="equip-level-bulk-dialog__slot-icon" title={slotLabel}>
          {icon && <img src={icon} alt={slotLabel} />}
        </span>
        <span
          className="equip-level-bulk-dialog__current"
          style={current ? { color: getItemNameColor(current) } : undefined}
          onMouseEnter={current ? () => showPopup('current', slot, current) : undefined}
          onMouseLeave={current ? () => setPopup(null) : undefined}
        >
          {current ? itemLabelWithLv(current) : t('buildPlanner.equipLevelBulk.empty')}
        </span>
        <button
          type="button"
          className="equip-level-bulk-dialog__reset"
          title={resetLabel}
          aria-label={`${slotLabel}: ${resetLabel}`}
          disabled={selectedId === null}
          onClick={() => setPlan((prev) => ({ ...prev, [slot]: null }))}
        >
          →
        </button>
        <SelectDropdown
          className="equip-level-bulk-dialog__target"
          listClassName="equip-level-bulk-dialog__target-list"
          value={selectedId}
          options={options}
          onChange={(id) => setPlan((prev) => ({ ...prev, [slot]: id }))}
          onOptionHover={(id) => {
            const item = id != null ? candidates.find((c) => c.id === id) : undefined;
            if (item) showPopup('candidate', slot, item);
            else setPopup(null);
          }}
        />
      </div>
    );
  };

  return (
    <DraggableDialog
      title={t('buildPlanner.equipLevelBulk.title')}
      onClose={onClose}
      className="equip-level-bulk-dialog"
    >
      <div className="equip-level-bulk-dialog__grid" ref={gridRef}>
        <span className="equip-level-bulk-dialog__tier-label">
          {t('buildPlanner.equipLevelBulk.tierLabel')}
        </span>
        <SelectDropdown
          className="equip-level-bulk-dialog__tier"
          value={tier}
          options={tierOptions}
          onChange={selectTier}
        />
        <CollapsibleSection
          className="filter-panel equip-level-bulk-dialog__filters"
          open={filterExpanded}
          onToggle={() => setFilterExpanded((v) => !v)}
          label={t('buildPlanner.candidateFilter.toggle')}
        >
          <div className="equipment-dialog__candidate-filters">
            <ToggleButtonGroup
              options={CANDIDATE_GS_FILTERS}
              value={candidateGsFilter}
              getLabel={(filter) => t(`buildPlanner.candidateFilter.${filter}`)}
              onChange={onSetCandidateGsFilter}
            />
            <ToggleButtonGroup
              options={CANDIDATE_KIND_FILTERS}
              value={candidateKindFilter}
              getLabel={(filter) => t(`buildPlanner.candidateFilter.${filter}`)}
              onChange={onSetCandidateKindFilter}
            />
          </div>
        </CollapsibleSection>
        {ALL_EQUIPMENT_SLOTS.map(renderSlotRow)}
      </div>
      <div className="equip-level-bulk-dialog__footer">
        <button
          type="button"
          className="refine-bulk-dialog__apply"
          disabled={changes.length === 0}
          onClick={apply}
        >
          {t('buildPlanner.equipLevelBulk.apply')}
        </button>
      </div>
      {popup &&
        createPortal(
          popup.kind === 'current' ? (
            <EquipmentItemPopup
              mouseX={popup.x}
              mouseY={popup.y}
              gap={0}
              slot={popup.slot}
              item={popup.item}
              equippedItems={equipped}
              refineLevel={refineLevels[popup.slot]}
              perfectline={perfectlines[popup.slot]}
              profession={profession}
              professionTypeKey={professionTypeKey}
              evolutionStats={evolutionStats[popup.slot] ?? []}
              selectedLegendaryAffix={legendaryAffixState[popup.slot]}
              selectedLegendaryAffixGroup={legendaryAffixGroupState[popup.slot]}
              selectedEnchant={slotEnchants[popup.slot] ?? undefined}
            />
          ) : (
            // 候補は装備選択ダイアログの候補ホバーと同じく、完成度は最大値で、装着効果・
            // 精錬効果・改鋳/レアステータスの選択内容(部位に設定中の値で候補自身のものではない)
            // は出さずにプレビューする。セット効果は変更後の装備で組んだ場合で数える。
            <EquipmentItemPopup
              mouseX={popup.x}
              mouseY={popup.y}
              align="left"
              gap={POPUP_GAP}
              slot={popup.slot}
              item={popup.item}
              equippedItems={{ ...plannedLoadout, [popup.slot]: popup.item }}
              refineLevel={refineLevels[popup.slot]}
              perfectline={getMaxPerfectline(popup.item)}
              profession={profession}
              professionTypeKey={professionTypeKey}
              evolutionStats={evolutionStats[popup.slot] ?? []}
              selectedLegendaryAffix={undefined}
              selectedEnchant={undefined}
              showEnchantAndRefine={false}
              showReforgeSelection={false}
              showRareStatsDetail={false}
            />
          ),
          document.body,
        )}
      {pendingBulk && (
        <ConfirmDialog
          message={t('buildPlanner.equipLevelBulk.confirmOverwrite')}
          confirmLabel={t('buildPlanner.confirmOk', { defaultValue: 'OK' })}
          onConfirm={() => {
            setTier(pendingBulk.tier);
            setPlan(pendingBulk.plan);
            setPendingBulk(null);
          }}
          cancelLabel={t('buildPlanner.confirmCancel', { defaultValue: 'キャンセル' })}
          onCancel={() => setPendingBulk(null)}
        />
      )}
    </DraggableDialog>
  );
}

export default EquipLevelBulkDialog;
