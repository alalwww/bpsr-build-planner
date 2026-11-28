import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import ConfirmDialog from '../components/ConfirmDialog';
import Stepper from '../components/Stepper';
import FactorSlot from './FactorSlot';
import PhantomFactorDialog from './PhantomFactorDialog';
import {
  countAffixesLostByLevelChange,
  getDuplicatedNonStackingGroups,
  withFactorLevel,
} from './phantomAffixData';
import type { PhantomFactorSlotValue, TreeStep } from './phantomData';
import {
  getActivePhantomNodeIds,
  getDefaultFactorLevel,
  getVisibleFactorGroupIds,
  MAX_FACTOR_LEVEL,
  stData,
} from './phantomData';
import { factorShortName, getNodeIcon } from './phantomView';

// ノード設定リスト(ツリーの各ステップに対応する行)。PhantomPanel から分離。
// 行の種類: 固定ノード / 効果選択 / 因子スロット(単独・タイプ選択・経路依存)。

interface PhantomNodeConfigProps {
  treeSteps: TreeStep[];
  /** 選択状態から算出したアクティブノード集合(path-factor の行種別判定に使用)。 */
  activeNodeIds: ReadonlySet<number>;
  /** 潜在Lvがノード個別の開放Lvに達しているノードの集合。未達なら不活性表示にする。 */
  levelUnlockedNodeIds: ReadonlySet<number>;
  selectedNodeId: number | null;
  phantomTemplateId: number;
  phantomNodeSelections: Record<number, number>;
  phantomFactorSlots: Record<number, PhantomFactorSlotValue | null>;
  professionId: number;
  onToggleNode: (nodeId: number) => void;
  onPhantomNodeSelection: (sameGroupId: number, nodeId: number) => void;
  onPhantomFactorSlot: (groupId: number, value: PhantomFactorSlotValue | null) => void;
  /** 因子設定ダイアログを開いているスロット(groupId)。右端のバーからも開けるよう親が持つ。 */
  dialogGroupId: number | null;
  onDialogGroupIdChange: (groupId: number | null) => void;
  /**
   * ノード設定の行を描画せず、因子設定ダイアログ(と付随する確認ダイアログ)だけを描画する。
   * 右ペインを折りたたんだまま右端のバーから因子設定ダイアログを開く場合に使う。
   */
  rowsHidden?: boolean;
}

// 因子タイプの選択(2択等)の切り替え操作。selected は切り替え前、nodeId は切り替え先のノード。
interface FactorTypeChange {
  selected: number;
  nodeId: number;
  sameGroupId: number;
  fromDialog: boolean;
}

export default function PhantomNodeConfig({
  treeSteps,
  activeNodeIds,
  levelUnlockedNodeIds,
  selectedNodeId,
  phantomTemplateId,
  phantomNodeSelections,
  phantomFactorSlots,
  professionId,
  onToggleNode,
  onPhantomNodeSelection,
  onPhantomFactorSlot,
  dialogGroupId,
  onDialogGroupIdChange: setDialogGroupId,
  rowsHidden = false,
}: PhantomNodeConfigProps) {
  const { t } = useTranslation();
  const { t: tg } = useTranslation('game-data');

  // 選択/因子装着自体は妨げないため、クリックハンドラは変更せずスタイルのみ不活性化する。
  const isLocked = (nodeId: number) => !levelUnlockedNodeIds.has(nodeId);

  // onToggleNode はツリー側と共有しており、同じノードを渡すと選択解除(トグルOFF)される。
  // 行全体がクリック領域になったことで、ドロップダウンやStepperの操作のたびに
  // 選択/解除が交互に切り替わってしまうため、設定側では「選択追従」のみ行い
  // 解除はしない(すでに選択中のノードへの操作は無視する)。ツリー側の選択解除機能は
  // そのまま残す。
  const selectNode = (nodeId: number) => {
    if (selectedNodeId !== nodeId) onToggleNode(nodeId);
  };

  // スロット名(intermediateSlots由来)はタイプが同じスロット同士で重複する(例: 「極性」が
  // 複数箇所に出る)ため、確認ダイアログではノード番号(行番号)を前置して一意に区別する。
  const nodeStepNum = new Map<number, number>();
  treeSteps.forEach((step, idx) => {
    for (const nodeId of step.nodeIds) nodeStepNum.set(nodeId, idx + 1);
  });
  const numberedSlotName = (groupId: number) =>
    `${nodeStepNum.get(groupId) ?? '?'}:${tg(`seasonTalents.intermediateSlots.${groupId}`)}`;

  // 同一ツリー内では同じ因子(classKey)を複数スロットに装着できない。既に他スロットで
  // 使用中の因子を選択した場合は即座に上書きせず、どちらを残すか確認ダイアログで決めさせる
  // (候補リストからの単純なフィルター除外だと、入れ替えたいだけの場合に不便なため)。
  const [pendingFactorSwap, setPendingFactorSwap] = useState<{
    groupId: number;
    value: PhantomFactorSlotValue;
    conflictGroupId: number;
    /** 操作中スロット(groupId)の変更前の値。入れ替え確定時にconflictGroupId側へ移す。 */
    previousValue: PhantomFactorSlotValue | null;
  } | null>(null);

  // phantomFactorSlots はツリーをまたいでキー(groupId)を保持するため(store側コメント参照)、
  // 重複判定は現在表示中のツリーに属するgroupIdのみを対象にする(他ツリーの因子装着は無視)。
  const currentTreeGroupIds = new Set(treeSteps.flatMap((step) => step.nodeIds));

  // 重複不可の映痕は全因子を通じて1つしか効果が出ないため、現在のツリーで有効なノードの因子を
  // まとめて重複を調べ、因子設定ダイアログの該当スロットすべてに警告を出す。
  const duplicatedNonStackingGroups = getDuplicatedNonStackingGroups(
    [...currentTreeGroupIds]
      .filter((gid) => activeNodeIds.has(gid))
      .map((gid) => phantomFactorSlots[gid]),
  );

  const handleSetFactor = (groupId: number, value: PhantomFactorSlotValue | null) => {
    if (value) {
      const conflict = Object.entries(phantomFactorSlots).find(
        ([gid, v]) =>
          Number(gid) !== groupId &&
          currentTreeGroupIds.has(Number(gid)) &&
          v?.classKey === value.classKey,
      );
      if (conflict) {
        setPendingFactorSwap({
          groupId,
          value,
          conflictGroupId: Number(conflict[0]),
          previousValue: phantomFactorSlots[groupId] ?? null,
        });
        return;
      }
    }
    onPhantomFactorSlot(groupId, value);
  };

  // 未装着スロットの表示レベル(groupId単位)。FactorSlot自身はcontrolledにし、
  // 因子レベル一括変更から未装着スロットの表示も上書きできるようにする。
  // 保存対象(store)ではないため、リロードごとにリセットされる。
  const [pendingLevels, setPendingLevels] = useState<Record<number, number>>({});

  // 因子レベル一括変更(ルートノード行の右端)の表示値。各ノードの現在のレベルとは
  // 独立したこのコントロール自身のローカル状態で、store に保存されないためリロード
  // 毎にデフォルト値へ戻る。個別ノードのレベルStepper操作ではこの値を変更しない。
  const [bulkLevel, setBulkLevel] = useState(getDefaultFactorLevel);

  // renderRow の各factor系kindが「現在表示中のスロット」として選ぶgroupIdと同じロジック。
  // 一括変更の対象を、画面に見えているスロットだけに絞るために使う。
  const visibleFactorGroupIds = getVisibleFactorGroupIds(
    treeSteps,
    phantomNodeSelections,
    activeNodeIds,
  );

  // 一括変更時は、画面に見えている因子スロットすべてを個々の現在値を無視してこの値に
  // 統一する(装着済みは store 経由、未装着は pendingLevels 経由)。相対的な差分ではなく
  // 絶対値での統一である点に注意。
  // 一括でレベルを下げて映痕が外れる因子がある場合は確認ダイアログを挟む(確認待ちのレベルと外れる数の合計)。
  const [pendingBulkLevelDown, setPendingBulkLevelDown] = useState<{
    level: number;
    lost: number;
  } | null>(null);

  const handleBulkLevelChange = (newValue: number) => {
    const lost = visibleFactorGroupIds.reduce(
      (sum, gid) => sum + countAffixesLostByLevelChange(phantomFactorSlots[gid], newValue),
      0,
    );
    if (lost > 0) setPendingBulkLevelDown({ level: newValue, lost });
    else applyBulkLevel(newValue);
  };

  const applyBulkLevel = (newValue: number) => {
    setBulkLevel(newValue);
    for (const gid of visibleFactorGroupIds) {
      const current = phantomFactorSlots[gid] ?? null;
      if (current) {
        if (current.grade !== newValue)
          onPhantomFactorSlot(gid, withFactorLevel(current, newValue));
      } else {
        setPendingLevels((prev) => (prev[gid] === newValue ? prev : { ...prev, [gid]: newValue }));
      }
    }
  };
  const renderBulkLevelControl = () => (
    <div className="phantom-bulk-level">
      <span className="phantom-bulk-level__label">{t('buildPlanner.phantom.bulkLevelLabel')}</span>
      <Stepper
        className="phantom-level-stepper"
        value={bulkLevel}
        min={1}
        max={MAX_FACTOR_LEVEL}
        formatValue={(v) => `G${v}`}
        onChange={handleBulkLevelChange}
      />
    </div>
  );

  // 因子スロット本体(全factor系行で共通)。クリックで因子設定ダイアログを開く固定枠。
  // 行のクリック(ノード選択)はバブルさせたままにし、開いたスロットのノードも選択状態にする。
  const renderFactorSlot = (groupId: number) => (
    <FactorSlot
      current={phantomFactorSlots[groupId] ?? null}
      pendingLevel={pendingLevels[groupId] ?? getDefaultFactorLevel()}
      onOpen={() => setDialogGroupId(groupId)}
    />
  );

  // スロット名ヘッダー付きの因子スロット(solo-factor / path-factor 単一アクティブ)。
  // クリック選択は行全体(phantom-config-row)側が担うため、ここでは表示のみ行う。
  const renderFactorSlotWithHeader = (groupId: number) => {
    const iconSrc = getNodeIcon(groupId, 2);
    const slotName = tg(`seasonTalents.intermediateSlots.${groupId}`);
    return (
      <div
        className={`phantom-factor-with-label${isLocked(groupId) ? ' phantom-config-locked' : ''}`}
      >
        <div className="phantom-factor-slot-header">
          {iconSrc && <img src={iconSrc} className="phantom-config-node-icon" alt="" />}
          <span className="phantom-factor-label">{slotName}</span>
        </div>
        {renderFactorSlot(groupId)}
      </div>
    );
  };

  // 因子タイプの選択(2択等)の切り替え。切り替え前のスロットに装着していた因子(埋め込んだ映痕を
  // 含む)は外すため、装着中の場合は確認ダイアログを挟む。fromDialog は因子設定ダイアログの
  // 切り替えボタンからの操作で、切り替え後はダイアログを切り替え先のスロットの表示に移す
  // (ノード設定の行のボタンからの操作では、切り替え先のノードを選択状態にする)。
  const [pendingFactorTypeChange, setPendingFactorTypeChange] = useState<FactorTypeChange | null>(
    null,
  );
  const applyFactorTypeChange = ({
    selected,
    nodeId,
    sameGroupId,
    fromDialog,
  }: FactorTypeChange) => {
    if (nodeId !== selected && phantomFactorSlots[selected]) {
      onPhantomFactorSlot(selected, null);
    }
    onPhantomNodeSelection(sameGroupId, nodeId);
    if (fromDialog) setDialogGroupId(nodeId);
    else selectNode(nodeId);
  };
  const requestFactorTypeChange = (change: FactorTypeChange) => {
    if (change.nodeId !== change.selected && phantomFactorSlots[change.selected]) {
      setPendingFactorTypeChange(change);
    } else {
      applyFactorTypeChange(change);
    }
  };

  // 因子スロット(groupId)が因子タイプ選択(choice-factor-type、または path-factor の複数アクティブ)の
  // 選択肢の1つであれば、その選択肢一覧と sameGroupId を返す(行の描画 renderRow と同じ判定)。
  const findFactorTypeChoice = (groupId: number) => {
    for (const step of treeSteps) {
      if (!step.nodeIds.includes(groupId)) continue;
      if (step.kind === 'choice-factor-type') {
        return { nodeIds: step.nodeIds, sameGroupId: step.sameGroupId };
      }
      if (step.kind === 'path-factor') {
        const activeIds = step.nodeIds.filter((id) => activeNodeIds.has(id));
        if (activeIds.length > 1 && activeIds.includes(groupId)) {
          return { nodeIds: activeIds, sameGroupId: step.sameGroupId };
        }
      }
      return null;
    }
    return null;
  };

  // 因子設定ダイアログの「もう一方の因子タイプへ切り替え」ボタン。選択肢の次のノードへ切り替え、
  // ダイアログもそのスロットの表示に移る(選択肢が3つ以上あれば順番に巡回する)。
  const dialogTypeChoice = dialogGroupId != null ? findFactorTypeChoice(dialogGroupId) : null;
  const dialogTypeSwitch =
    dialogGroupId != null && dialogTypeChoice
      ? (() => {
          const { nodeIds, sameGroupId } = dialogTypeChoice;
          const next = nodeIds[(nodeIds.indexOf(dialogGroupId) + 1) % nodeIds.length];
          return {
            name: tg(`seasonTalents.intermediateSlots.${next}`),
            onSwitch: () =>
              requestFactorTypeChange({
                selected: dialogGroupId,
                nodeId: next,
                sameGroupId,
                fromDialog: true,
              }),
          };
        })()
      : undefined;

  // 因子タイプ選択ボタン群 + 選択中タイプの因子スロット
  // (choice-factor-type / path-factor 複数アクティブ)。選択変更時は旧スロットの因子をクリアする
  // (装着中なら確認してから)。
  // ボタン自体は行全体のクリック(選択中タイプのノードを選択)とは別に、クリックしたタイプへの
  // 切り替えを担うため stopPropagation で行のクリックハンドラへのバブルを止める。
  const renderFactorTypeChoice = (nodeIds: number[], selected: number, sameGroupId: number) => (
    <div
      className={`phantom-factor-with-label${isLocked(selected) ? ' phantom-config-locked' : ''}`}
    >
      <div className="phantom-factor-type-btns">
        {nodeIds.map((nodeId) => {
          const slotName = tg(`seasonTalents.intermediateSlots.${nodeId}`);
          const iconSrc = getNodeIcon(nodeId, 2);
          return (
            <button
              key={nodeId}
              type="button"
              className={`phantom-choice-btn${selected === nodeId ? ' phantom-choice-btn--active' : ''}${selectedNodeId === nodeId ? ' phantom-choice-btn--highlight' : ''}${isLocked(nodeId) ? ' phantom-config-locked' : ''}`}
              onClick={(e) => {
                e.stopPropagation();
                requestFactorTypeChange({ selected, nodeId, sameGroupId, fromDialog: false });
              }}
            >
              {iconSrc && <img src={iconSrc} className="phantom-choice-btn-icon" alt="" />}
              {slotName}
            </button>
          );
        })}
      </div>
      {renderFactorSlot(selected)}
    </div>
  );

  // 行1つ分の描画に必要な情報。行番号を含む行全体をクリック領域・強調表示の対象とするため、
  // 各行種別(kind)は「クリックで選択するノード(clickNodeId)」と「ツリー側選択との一致判定に
  // 使うノード集合(highlightIds)」を用意し、実際の枠・クリックハンドラは renderRow 側で共通化する。
  // choice系(2択/因子タイプ選択)は、選択中の項目(chosen)を切り替えるボタン操作と、行の
  // 「どのノードを見ているか」の選択状態を別々に持つため、clickNodeId には常に現在の
  // chosen ノードを充てる(行内の余白等をクリックした場合はchosenノードを選択したとみなす)。
  const renderRow = (step: TreeStep, stepIdx: number) => {
    const rowKey = `step-${stepIdx}`;
    const num = <span className="phantom-step-num">{stepIdx + 1}</span>;

    let rowKindClassName = '';
    let clickNodeId: number | null = null;
    let highlightIds: number[] = [];
    let content: ReactNode;

    if (step.kind === 'fixed-ordinary') {
      const nodeId = step.nodeIds[0];
      const node = stData.treeNodes[String(nodeId)];
      const iconSrc = node ? getNodeIcon(nodeId, node.nodeType as 1 | 2) : '';
      rowKindClassName = ' phantom-config-row--fixed';
      clickNodeId = nodeId;
      highlightIds = [nodeId];
      content = (
        <>
          <div
            className={`phantom-config-node-content${isLocked(nodeId) ? ' phantom-config-locked' : ''}`}
          >
            {iconSrc && <img src={iconSrc} className="phantom-config-node-icon" alt="" />}
            <span className="phantom-node-name">
              {tg(`seasonTalents.ordinaryEffects.${nodeId}`)}
            </span>
          </div>
          {stepIdx === 0 && renderBulkLevelControl()}
        </>
      );
    } else if (step.kind === 'choice-ordinary') {
      const selected = phantomNodeSelections[step.sameGroupId];
      const handleChoiceOrdinary = (nodeId: number) => {
        // 選択変更により非アクティブになるノードの因子をクリア
        if (nodeId !== selected) {
          const tmpl = stData.templates[String(phantomTemplateId)];
          if (tmpl) {
            const newSels = { ...phantomNodeSelections, [step.sameGroupId]: nodeId };
            const newActive = getActivePhantomNodeIds(tmpl.rootNodeId, phantomTemplateId, newSels);
            for (const s of treeSteps) {
              for (const sid of s.nodeIds) {
                if (activeNodeIds.has(sid) && !newActive.has(sid) && phantomFactorSlots[sid]) {
                  onPhantomFactorSlot(sid, null);
                }
              }
            }
          }
        }
        onPhantomNodeSelection(step.sameGroupId, nodeId);
      };
      clickNodeId = selected;
      highlightIds = step.nodeIds;
      content = (
        <div className="phantom-choice-btns">
          {step.nodeIds.map((nodeId) => {
            const iconSrc = getNodeIcon(nodeId, 1);
            return (
              <button
                key={nodeId}
                type="button"
                className={`phantom-choice-btn${selected === nodeId ? ' phantom-choice-btn--active' : ''}${selectedNodeId === nodeId ? ' phantom-choice-btn--highlight' : ''}${isLocked(nodeId) ? ' phantom-config-locked' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  handleChoiceOrdinary(nodeId);
                  selectNode(nodeId);
                }}
              >
                {iconSrc && <img src={iconSrc} className="phantom-choice-btn-icon" alt="" />}
                {tg(`seasonTalents.ordinaryEffects.${nodeId}`)}
              </button>
            );
          })}
        </div>
      );
    } else if (step.kind === 'solo-factor') {
      const nodeId = step.nodeIds[0];
      rowKindClassName = ' phantom-config-row--factor';
      clickNodeId = nodeId;
      highlightIds = [nodeId];
      content = renderFactorSlotWithHeader(nodeId);
    } else if (step.kind === 'choice-factor-type') {
      const selected = phantomNodeSelections[step.sameGroupId] ?? step.nodeIds[0];
      rowKindClassName = ' phantom-config-row--factor';
      clickNodeId = selected;
      highlightIds = step.nodeIds;
      content = renderFactorTypeChoice(step.nodeIds, selected, step.sameGroupId);
    } else if (step.kind === 'path-factor') {
      const activeIds = step.nodeIds.filter((id) => activeNodeIds.has(id));
      if (activeIds.length === 0) {
        rowKindClassName = ' phantom-config-row--inactive';
        content = (
          <span className="phantom-inactive-label">{t('buildPlanner.phantom.pathUndecided')}</span>
        );
      } else if (activeIds.length === 1) {
        rowKindClassName = ' phantom-config-row--factor';
        clickNodeId = activeIds[0];
        highlightIds = activeIds;
        content = renderFactorSlotWithHeader(activeIds[0]);
      } else {
        // 複数アクティブ（例: 虚妄断罪で「断罪・癒」を選択）: choice-factor-type と同じ選択ボタン UI
        const storedSel = phantomNodeSelections[step.sameGroupId];
        const selected =
          storedSel !== undefined && activeIds.includes(storedSel) ? storedSel : activeIds[0];
        rowKindClassName = ' phantom-config-row--factor';
        clickNodeId = selected;
        highlightIds = activeIds;
        content = renderFactorTypeChoice(activeIds, selected, step.sameGroupId);
      }
    } else {
      return null;
    }

    const isRowSelected = selectedNodeId != null && highlightIds.includes(selectedNodeId);
    const rowClassName =
      `phantom-config-row${rowKindClassName}` +
      (clickNodeId != null ? ' phantom-config-row--clickable' : '') +
      (isRowSelected ? ' phantom-config-row--highlight' : '');

    return (
      <div
        key={rowKey}
        className={rowClassName}
        onClick={clickNodeId != null ? () => selectNode(clickNodeId!) : undefined}
      >
        {num}
        {content}
      </div>
    );
  };

  const dialogs = (
    <>
      {dialogGroupId != null && (
        <PhantomFactorDialog
          groupId={dialogGroupId}
          current={phantomFactorSlots[dialogGroupId] ?? null}
          pendingLevel={pendingLevels[dialogGroupId] ?? getDefaultFactorLevel()}
          onPendingLevelChange={(level) =>
            setPendingLevels((prev) => ({ ...prev, [dialogGroupId]: level }))
          }
          professionId={professionId}
          duplicatedNonStackingGroups={duplicatedNonStackingGroups}
          onSet={handleSetFactor}
          onClose={() => setDialogGroupId(null)}
          switchSlots={visibleFactorGroupIds.map((gid) => ({
            groupId: gid,
            title: numberedSlotName(gid),
            factor: phantomFactorSlots[gid] ?? null,
          }))}
          onSwitch={setDialogGroupId}
          typeSwitch={dialogTypeSwitch}
        />
      )}
      {pendingFactorSwap && (
        <ConfirmDialog
          message={t('buildPlanner.phantom.factorDuplicateMsg', {
            factor: factorShortName(tg, pendingFactorSwap.value.classKey),
            slot: numberedSlotName(pendingFactorSwap.conflictGroupId),
          })}
          confirmLabel={t('buildPlanner.phantom.factorDuplicateConfirm')}
          onConfirm={() => {
            const { groupId, value, conflictGroupId, previousValue } = pendingFactorSwap;
            // 真の入れ替え: 操作中スロットには選んだ因子を、重複先には操作中スロットの
            // 変更前の因子(未装着なら未装着)をそのまま移す。選んだ因子は重複先の因子を
            // 移してくるものとして、重複先に埋め込まれていた映痕を引き継ぐ(レベルは選択時の値)。
            const conflictValue = phantomFactorSlots[conflictGroupId];
            onPhantomFactorSlot(
              groupId,
              conflictValue ? withFactorLevel(conflictValue, value.grade) : value,
            );
            onPhantomFactorSlot(conflictGroupId, previousValue);
            setPendingFactorSwap(null);
          }}
          cancelLabel={t('buildPlanner.confirmCancel', { defaultValue: 'キャンセル' })}
          onCancel={() => setPendingFactorSwap(null)}
        />
      )}
      {pendingFactorTypeChange && (
        <ConfirmDialog
          message={t('buildPlanner.phantom.factorTypeSwitchResetMsg', {
            from: tg(`seasonTalents.intermediateSlots.${pendingFactorTypeChange.selected}`),
            factor: factorShortName(
              tg,
              phantomFactorSlots[pendingFactorTypeChange.selected]?.classKey ?? '',
            ),
            to: tg(`seasonTalents.intermediateSlots.${pendingFactorTypeChange.nodeId}`),
          })}
          confirmLabel={t('buildPlanner.phantom.factorTypeSwitchConfirm')}
          onConfirm={() => {
            applyFactorTypeChange(pendingFactorTypeChange);
            setPendingFactorTypeChange(null);
          }}
          cancelLabel={t('buildPlanner.confirmCancel')}
          onCancel={() => setPendingFactorTypeChange(null)}
        />
      )}
      {pendingBulkLevelDown && (
        <ConfirmDialog
          message={t('buildPlanner.phantom.affixLossOnLevelDownMsg', {
            level: pendingBulkLevelDown.level,
            count: pendingBulkLevelDown.lost,
          })}
          confirmLabel={t('buildPlanner.phantom.affixLossOnLevelDownConfirm')}
          onConfirm={() => {
            applyBulkLevel(pendingBulkLevelDown.level);
            setPendingBulkLevelDown(null);
          }}
          cancelLabel={t('buildPlanner.confirmCancel')}
          onCancel={() => setPendingBulkLevelDown(null)}
        />
      )}
    </>
  );

  if (rowsHidden) return dialogs;
  return (
    <div className="phantom-node-config">
      {treeSteps.map((step, idx) => renderRow(step, idx))}
      {dialogs}
    </div>
  );
}
