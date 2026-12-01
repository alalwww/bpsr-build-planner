import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/react/shallow';
import './phantom.css';
import type { TreeStep } from './phantomData';
import {
  buildTreeSteps,
  sortTreeStepsByUnlockLevel,
  getActivePhantomNodeIds,
  getSTAsset,
  getVisibleFactorGroupIds,
  getUnlockLevel,
  iconPathToFile,
  isTemplateLocked,
  stData,
} from './phantomData';
import type { ProfessionKey } from '../profession';
import { PROFESSIONS } from '../profession';
import { useBuildStore } from '../store/useBuildStore';
import CollapsibleSection from '../components/CollapsibleSection';
import { useCollapsiblePanel } from '../components/useCollapsiblePanel';
import Stepper from '../components/Stepper';
import ToggleSwitch from '../components/ToggleSwitch';
import ZoomControls from '../components/ZoomControls';
import { useCtrlWheelZoom } from '../components/useCtrlWheelZoom';
import { useDragScroll } from '../components/useDragScroll';
import { MOBILE_QUERY, SHORT_HEIGHT_QUERY, useIsShortHeight } from '../components/useMediaQuery';
import CustomDropdown, { type DropdownOption } from './CustomDropdown';
import PhantomEffectSummaryDialog from './PhantomEffectSummaryDialog';
import PhantomLevelScheduleHelp from './PhantomLevelScheduleHelp';
import PhantomDock from './PhantomDock';
import PhantomNodeConfig from './PhantomNodeConfig';
import PhantomNodeEffect from './PhantomNodeEffect';
import PhantomTreeSvg from './PhantomTreeSvg';

// 心相投影パネル。ヘッダー(レベル/テンプレート/有効化)とレイアウト、
// テンプレート選択に応じたツリー構造・アクティブノード集合の算出を担い、
// 各領域の描画は PhantomTreeSvg / PhantomNodeEffect / PhantomNodeConfig に委譲する。

const ZOOM_STEP = 0.1;
const ZOOM_MIN = 0.3;
const ZOOM_MAX = 2.5;
// スマホなど画面が狭い場合のツリーの初期ズーム(ツリー全体の形を見渡せるよう縮小しておく)
const ZOOM_MOBILE_INITIAL = 0.5;

interface PhantomPanelProps {
  professionKey: ProfessionKey;
}

export default function PhantomPanel({ professionKey }: PhantomPanelProps) {
  const { t } = useTranslation();
  const { t: tg } = useTranslation('game-data');
  const professionId = PROFESSIONS[professionKey].professionId;
  const {
    phantomEnabled,
    phantomLevel,
    phantomTemplateId,
    phantomNodeSelections,
    phantomFactorSlots,
  } = useBuildStore(
    useShallow((s) => ({
      phantomEnabled: s.phantomEnabled,
      phantomLevel: s.phantomLevel,
      phantomTemplateId: s.phantomTemplateId,
      phantomNodeSelections: s.phantomNodeSelections,
      phantomFactorSlots: s.phantomFactorSlots,
    })),
  );
  // 未開放のツリー選択中はONへの切り替えを禁止する(store側のsetPhantomEnabledガードと対応)。
  const currentTemplateLocked = isTemplateLocked(phantomTemplateId, phantomLevel);
  const onPhantomEnabledChange = useBuildStore((s) => s.setPhantomEnabled);
  const onPhantomLevelChange = useBuildStore((s) => s.setPhantomLevel);
  const onPhantomTemplateIdChange = useBuildStore((s) => s.setPhantomTemplateId);
  const onPhantomNodeSelection = useBuildStore((s) => s.setPhantomNodeSelection);
  const onPhantomFactorSlot = useBuildStore((s) => s.setPhantomFactorSlot);
  const [selectedNodeId, setSelectedNodeId] = useState<number | null>(null);
  const [effectSummaryOpen, setEffectSummaryOpen] = useState(false);
  // 因子設定ダイアログを開いているスロット(groupId)。ノード設定の因子スロットに加え、
  // 縦幅が足りない画面では右端のバーからも開くため、ここで持つ。
  const [factorDialogGroupId, setFactorDialogGroupId] = useState<number | null>(null);
  // ノード効果の開閉状態は右ペインと同様にlocalStorageへ保存する。縦幅が足りない画面では
  // 固定表示のノード効果が下のノード設定(スクロール領域)の高さを圧迫するため、初回は閉じておく。
  const [descCollapsed, toggleDescCollapsed] = useCollapsiblePanel(
    'bpsr-phantom-node-effect-collapsed',
    SHORT_HEIGHT_QUERY,
  );
  // 縦幅が足りない画面では、ヘッダー(2行分の高さを固定で消費する)を表示せず、パネル右端に
  // 装備・モジュールパネルのDock(SideDock)と同じ見た目のバーを常に置き、レベル・心相投影
  // (+有効/無効)・効果一覧のボタン(PhantomDock)と右ペインの開閉ボタンをそこにまとめる。
  // ツリー(と右ペイン)はヘッダー分の高さも使えるようになる。心相投影が未選択の場合も同じ。
  const sideBar = useIsShortHeight();
  const [rightPaneCollapsed, toggleRightPaneCollapsed, openRightPane] = useCollapsiblePanel(
    'bpsr-phantom-right-collapsed',
  );
  // ツリー側のノード選択とノード設定側の該当行は同じ selectedNodeId を共有し、相互に強調表示する。
  const toggleSelectedNode = (nodeId: number) =>
    setSelectedNodeId((prev) => (prev === nodeId ? null : nodeId));
  // 選択操作がツリー/設定リストどちらで行われたかを記録し、選択が変わるたびに
  // 「操作していない側」だけを自動スクロールして選択中の行/ノードを画面内に収める。
  const selectionOriginRef = useRef<'tree' | 'config' | null>(null);
  const onToggleNodeFromTree = (nodeId: number) => {
    selectionOriginRef.current = 'tree';
    toggleSelectedNode(nodeId);
    // 詳細ペインを閉じたままだとノード効果が見えないため、タップに連動して開く
    // (スマホでは折りたたみが既定のため、特に重要)。
    openRightPane();
  };
  const onToggleNodeFromConfig = (nodeId: number) => {
    selectionOriginRef.current = 'config';
    toggleSelectedNode(nodeId);
  };
  // ツリーの背景(ノード以外)をクリックした際、開いている詳細ペインを閉じる
  // (スマホではオーバーレイ表示のため、ツリー側を操作したい時の導線として必要)。
  // ノード自体のクリックはバブリングしてここにも届くため、closestで除外する。
  const onTreeAreaClick = (e: React.MouseEvent) => {
    if (rightPaneCollapsed) return;
    if ((e.target as HTMLElement).closest('.phantom-tree-node')) return;
    toggleRightPaneCollapsed();
  };
  useEffect(() => {
    if (selectedNodeId == null) return;
    const scrollToSelection = () => {
      if (selectionOriginRef.current === 'tree') {
        document
          .querySelector('.phantom-node-config .phantom-config-row--highlight')
          ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      } else if (selectionOriginRef.current === 'config') {
        document
          .querySelector('.phantom-tree-area .phantom-tree-node[data-selected="true"]')
          ?.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
      }
    };
    // ツリー側のノードタップで詳細ペイン(phantom-right)を初めて開く場合、
    // .phantom-right の width transition(0.18s、32px→展開幅)が完了する前に
    // scrollIntoView すると、まだ折りたたみ状態の幅(32px、テキストが縦に折り返された
    // 状態)でレイアウト計算されてしまい、選択行が画面外まで飛んでしまうことがあった。
    // transition時間より余裕を持たせて遅延させ、レイアウトが確定してから実行することで
    // この問題を避けつつ、behavior:'smooth' のスクロールアニメーションを維持する。
    const timer = setTimeout(scrollToSelection, 200);
    return () => clearTimeout(timer);
  }, [selectedNodeId]);
  const {
    zoom,
    setZoom,
    ref: treeAreaZoomRef,
  } = useCtrlWheelZoom({
    min: ZOOM_MIN,
    max: ZOOM_MAX,
    step: ZOOM_STEP,
    initial: () => (window.matchMedia(MOBILE_QUERY).matches ? ZOOM_MOBILE_INITIAL : 1.0),
  });
  // 背景ドラッグでのスクロール。ズームrefと同じ要素(.phantom-tree-area)に付けるため合成する。
  const { ref: treeAreaDragRef } = useDragScroll('.phantom-tree-node');
  const treeAreaElRef = useRef<HTMLDivElement | null>(null);
  const treeAreaRef = (node: HTMLDivElement | null) => {
    treeAreaElRef.current = node;
    treeAreaZoomRef(node);
    treeAreaDragRef(node);
  };
  // パネルを開いた時(心相投影が未選択だった場合は、選択してツリーが表示された時)に、
  // ツリーのルートノードが表示領域の中央に来るようスクロールしておく。
  const hasTree = phantomTemplateId != null;
  useLayoutEffect(() => {
    const area = treeAreaElRef.current;
    const root = area?.querySelector('.phantom-tree-node[data-root]');
    if (!area || !root) return;
    const a = area.getBoundingClientRect();
    const r = root.getBoundingClientRect();
    area.scrollLeft += r.left + r.width / 2 - (a.left + a.width / 2);
    area.scrollTop += r.top + r.height / 2 - (a.top + a.height / 2);
  }, [hasTree]);

  const sortedTemplates = useMemo(
    () =>
      Object.entries(stData.templates)
        .map(([id, tmpl]) => ({ id: parseInt(id), ...tmpl }))
        .sort((a, b) => a.sortId - b.sortId),
    [],
  );

  const templateOptions: DropdownOption[] = useMemo(
    () =>
      sortedTemplates.map((tmpl) => {
        const requiredLevel = getUnlockLevel(tmpl.unlockCondition);
        const locked = requiredLevel > phantomLevel;
        return {
          value: String(tmpl.id),
          label: tg(`seasonTalents.templates.${tmpl.id}`),
          icon: getSTAsset(iconPathToFile(tmpl.icon)),
          ...(locked && {
            sublabel: t('buildPlanner.phantom.templateLockedSuffix', {
              level: requiredLevel,
              defaultValue: `（Lv.${requiredLevel}で開放）`,
            }),
          }),
        };
      }),
    [sortedTemplates, tg, t, phantomLevel],
  );

  const currentTemplateIcon =
    phantomTemplateId != null
      ? templateOptions.find((o) => o.value === String(phantomTemplateId))?.icon
      : undefined;

  const treeSteps = useMemo((): TreeStep[] => {
    if (phantomTemplateId == null) return [];
    const tmpl = stData.templates[String(phantomTemplateId)];
    if (!tmpl) return [];
    return buildTreeSteps(tmpl.rootNodeId, phantomTemplateId);
  }, [phantomTemplateId]);
  // 表示用(ノード設定一覧・効果一覧)の行順。開放Lv順に並べ、ノード番号もこの順で振る。
  const displayTreeSteps = useMemo(() => sortTreeStepsByUnlockLevel(treeSteps), [treeSteps]);

  const activeNodeIds = useMemo(() => {
    if (phantomTemplateId == null) return new Set<number>();
    const tmpl = stData.templates[String(phantomTemplateId)];
    if (!tmpl) return new Set<number>();
    return getActivePhantomNodeIds(tmpl.rootNodeId, phantomTemplateId, phantomNodeSelections);
  }, [phantomTemplateId, phantomNodeSelections]);

  // ノード設定に表示中の因子スロット(行の並び順)。右端のバーの因子設定ボタンは、選択中の
  // ノードがこの中にあればそのスロットを、無ければ先頭のスロットを開く(ダイアログ内で切り替え可能)。
  const visibleFactorGroupIds = useMemo(
    () => getVisibleFactorGroupIds(displayTreeSteps, phantomNodeSelections, activeNodeIds),
    [displayTreeSteps, phantomNodeSelections, activeNodeIds],
  );
  const openFactorDialogFromBar =
    visibleFactorGroupIds.length > 0
      ? () =>
          setFactorDialogGroupId(
            selectedNodeId != null && visibleFactorGroupIds.includes(selectedNodeId)
              ? selectedNodeId
              : visibleFactorGroupIds[0],
          )
      : undefined;

  // path-factor で複数アクティブになる場合、ユーザーが選択していない方を視覚的に非アクティブ扱い
  const visuallyActiveNodeIds = useMemo(() => {
    const result = new Set(activeNodeIds);
    for (const step of treeSteps) {
      if (step.kind !== 'path-factor') continue;
      const activeStepIds = step.nodeIds.filter((id) => activeNodeIds.has(id));
      if (activeStepIds.length <= 1) continue;
      const storedSel = phantomNodeSelections[step.sameGroupId];
      const chosen =
        storedSel !== undefined && activeStepIds.includes(storedSel) ? storedSel : activeStepIds[0];
      for (const id of activeStepIds) {
        if (id !== chosen) result.delete(id);
      }
    }
    return result;
  }, [activeNodeIds, treeSteps, phantomNodeSelections]);

  // ノード個別の開放Lv(潜在Lv)に達しているノードの集合。選択/因子装着自体は制限しないが、
  // 未達のノードは不活性表示にし、効果は反映されない(calculateRawStats.ts側の同判定と対応)。
  // ツリー(テンプレート)自体が未開放の場合はphantomEnabledが自動的にfalseになる(store側)ため、
  // ここではノード個別の開放Lvのみ判定すればよい。
  const levelUnlockedNodeIds = useMemo(() => {
    const result = new Set<number>();
    for (const step of treeSteps) {
      for (const nodeId of step.nodeIds) {
        const node = stData.treeNodes[String(nodeId)];
        if (node && phantomLevel >= getUnlockLevel(node.unlockCondition)) result.add(nodeId);
      }
    }
    return result;
  }, [treeSteps, phantomLevel]);

  // ヘッダーの各操作部品。縦幅が足りない画面で右ペインを折りたたんでいる間は、右端のバー
  // (PhantomDock)からも同じ部品を開いて操作できるようにするため、個別に組み立てておく。
  // 祈願レベルの入力欄と、上限解放スケジュールの「?」ボタン(日本語表示のときのみ)。
  // ヘッダーでは入力欄の右端、右端のバーのポップオーバーではラベルの右に置く。
  const levelInput = (
    <Stepper
      className="stepper-inline"
      layout="inline"
      value={phantomLevel}
      min={1}
      max={100}
      onChange={onPhantomLevelChange}
    />
  );
  const levelHelp = <PhantomLevelScheduleHelp />;
  const levelStepper = (
    <>
      {levelInput}
      {levelHelp}
    </>
  );
  const templateDropdown = (
    <CustomDropdown
      className="phantom-template-dropdown"
      options={templateOptions}
      value={phantomTemplateId != null ? String(phantomTemplateId) : ''}
      placeholder={t('buildPlanner.phantom.templatePlaceholder')}
      onChange={(v) => onPhantomTemplateIdChange(v === '' ? null : parseInt(v))}
    />
  );
  // ツリーが未選択・未開放の間はONにできない(store側の setPhantomEnabled と同じ判定)。
  // OFFにする操作は常にできるよう、ONの間は無効化しない。
  const enableBlocked = !phantomEnabled && (phantomTemplateId == null || currentTemplateLocked);
  const enabledSwitch = (
    <ToggleSwitch
      checked={phantomEnabled}
      onChange={onPhantomEnabledChange}
      disabled={enableBlocked}
      label={
        phantomEnabled ? t('buildPlanner.phantom.enabledOn') : t('buildPlanner.phantom.enabledOff')
      }
      title={
        enableBlocked
          ? phantomTemplateId == null
            ? t('buildPlanner.phantom.enabledNoTemplateTitle')
            : t('buildPlanner.phantom.enabledLockedTitle', {
                defaultValue: '選択中のツリーが未開放のためONにできません',
              })
          : phantomEnabled
            ? t('buildPlanner.phantom.enabledOn')
            : t('buildPlanner.phantom.enabledOff')
      }
    />
  );

  // ヘッダー 2行(祈願レベル / 心相投影の選択・有効化・効果一覧)
  const header = (
    <div className="phantom-header">
      <div className="phantom-header-row">
        <span className="phantom-header-label">{t('buildPlanner.phantom.level')}</span>
        {levelStepper}
      </div>
      <div className="phantom-header-row">
        <span className="phantom-header-label">{t('buildPlanner.phantom.template')}</span>
        {templateDropdown}
        {enabledSwitch}
        {phantomTemplateId != null && (
          <div className="phantom-header-actions">
            {/* 右端のバー(PhantomDock)の因子設定ボタンと同じ動作。因子スロットが無ければ押せない。 */}
            <button
              type="button"
              className="phantom-header-btn"
              onClick={openFactorDialogFromBar}
              disabled={!openFactorDialogFromBar}
            >
              {t('buildPlanner.phantom.factorSettingsButton')}
            </button>
            <button
              type="button"
              className="phantom-header-btn"
              onClick={() => setEffectSummaryOpen(true)}
            >
              {t('buildPlanner.phantom.effectSummaryButton')}
            </button>
          </div>
        )}
      </div>
    </div>
  );

  // ノード設定(右ペインのスクロール領域)。rowsHidden は、右ペインを折りたたんだまま
  // 因子設定ダイアログを開いた場合に、行を描かずダイアログだけを描画するために使う。
  const renderNodeConfig = (templateId: number, rowsHidden = false) => (
    <PhantomNodeConfig
      treeSteps={displayTreeSteps}
      activeNodeIds={activeNodeIds}
      levelUnlockedNodeIds={levelUnlockedNodeIds}
      selectedNodeId={selectedNodeId}
      phantomTemplateId={templateId}
      phantomNodeSelections={phantomNodeSelections}
      phantomFactorSlots={phantomFactorSlots}
      professionId={professionId}
      onToggleNode={onToggleNodeFromConfig}
      onPhantomNodeSelection={onPhantomNodeSelection}
      onPhantomFactorSlot={onPhantomFactorSlot}
      dialogGroupId={factorDialogGroupId}
      onDialogGroupIdChange={setFactorDialogGroupId}
      rowsHidden={rowsHidden}
    />
  );

  // 右ペインの開閉ボタン。通常は右ペイン自体の左上(折りたたみ時は細いバーの上端)に置き、
  // 右端のバー(sideBar)がある画面ではバーのボタン群の下に置く。
  const collapseToggle = (
    <button
      type="button"
      className="phantom-right__collapse-toggle"
      onClick={toggleRightPaneCollapsed}
      title={t(
        rightPaneCollapsed
          ? 'buildPlanner.phantom.expandPane'
          : 'buildPlanner.phantom.collapsePane',
      )}
      aria-label={t(
        rightPaneCollapsed
          ? 'buildPlanner.phantom.expandPane'
          : 'buildPlanner.phantom.collapsePane',
      )}
    >
      {rightPaneCollapsed ? '‹' : '›'}
    </button>
  );

  return (
    <div className="phantom-panel">
      {!sideBar && header}

      {/* ボディ(+縦幅が足りない画面では右端のバー)。画面の回転等でバーの有無が切り替わっても
          ツリー側が作り直されない(ズーム・スクロール位置が失われない)よう、常にこの行で包む。 */}
      <div className="phantom-main">
        {phantomTemplateId == null ? (
          <div className="phantom-empty">{t('buildPlanner.phantom.templateSelectPrompt')}</div>
        ) : (
          <div
            className="phantom-body"
            style={{ backgroundImage: `url(${getSTAsset('virtual_scene_bg_28.png')})` }}
          >
            {/* 左: ツリー描画 */}
            <div className="phantom-tree-wrapper">
              {/* ヘッダー（スクロール外に固定）: 無効時の注意書き(左詰め) + ズームコントロール */}
              <div className="phantom-tree-header">
                {!phantomEnabled && (
                  <span className="phantom-tree-header__notice">
                    {t('buildPlanner.phantom.disabledNotice')}
                  </span>
                )}
                <ZoomControls
                  zoom={zoom}
                  min={ZOOM_MIN}
                  max={ZOOM_MAX}
                  step={ZOOM_STEP}
                  onChange={setZoom}
                  resetTitle={t('buildPlanner.phantom.resetTooltip')}
                  className="phantom-zoom-controls"
                  buttonClassName="phantom-zoom-btn"
                  percentClassName="phantom-zoom-pct"
                />
              </div>
              <div className="phantom-tree-area" ref={treeAreaRef} onClick={onTreeAreaClick}>
                <PhantomTreeSvg
                  treeSteps={treeSteps}
                  phantomTemplateId={phantomTemplateId}
                  visuallyActiveNodeIds={visuallyActiveNodeIds}
                  levelUnlockedNodeIds={levelUnlockedNodeIds}
                  selectedNodeId={selectedNodeId}
                  phantomFactorSlots={phantomFactorSlots}
                  zoom={zoom}
                  onToggleNode={onToggleNodeFromTree}
                />
              </div>
            </div>

            {/* 右: ノード効果 + 設定(右端のバーがある画面では、折りたたみ時は描画しない) */}
            {(!sideBar || !rightPaneCollapsed) && (
              <div
                className={`phantom-right${rightPaneCollapsed ? ' phantom-right--collapsed' : ''}${sideBar ? ' phantom-right--no-toggle' : ''}`}
              >
                {!sideBar && collapseToggle}
                {!rightPaneCollapsed && (
                  <>
                    {/* ノード効果は常時表示したい情報のため、下のノード設定側だけを
                    スクロールさせ、ここは固定表示のままにする。 */}
                    <div className="phantom-right__fixed">
                      {/* ノード効果（折り畳み可能） */}
                      <CollapsibleSection
                        className="phantom-desc-area"
                        toggleClassName="phantom-desc-toggle"
                        open={!descCollapsed}
                        onToggle={toggleDescCollapsed}
                        label={t('buildPlanner.phantom.nodeEffect')}
                      >
                        <div className="phantom-desc-content">
                          <PhantomNodeEffect
                            selectedNodeId={selectedNodeId}
                            phantomFactorSlots={phantomFactorSlots}
                            phantomLevel={phantomLevel}
                            phantomTemplateId={phantomTemplateId}
                          />
                        </div>
                      </CollapsibleSection>
                    </div>
                    <div className="phantom-right__scroll">
                      {/* ノード設定 */}
                      {renderNodeConfig(phantomTemplateId)}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}
        {sideBar && (
          <div className="phantom-side-bar">
            <PhantomDock
              level={phantomLevel}
              templateIcon={currentTemplateIcon}
              enabled={phantomEnabled}
              levelControl={levelInput}
              levelLabelExtra={levelHelp}
              templateControl={templateDropdown}
              enabledControl={enabledSwitch}
              onOpenEffectSummary={
                phantomTemplateId != null ? () => setEffectSummaryOpen(true) : undefined
              }
              onOpenFactorDialog={phantomTemplateId != null ? openFactorDialogFromBar : undefined}
            />
            {phantomTemplateId != null && collapseToggle}
          </div>
        )}
      </div>
      {/* 右ペインを折りたたんでいる(ノード設定が描画されていない)間に開いた因子設定ダイアログ */}
      {rightPaneCollapsed &&
        factorDialogGroupId != null &&
        phantomTemplateId != null &&
        renderNodeConfig(phantomTemplateId, true)}
      {effectSummaryOpen && phantomTemplateId != null && (
        <PhantomEffectSummaryDialog
          onClose={() => setEffectSummaryOpen(false)}
          phantomEnabled={phantomEnabled}
          phantomTemplateId={phantomTemplateId}
          phantomLevel={phantomLevel}
          phantomNodeSelections={phantomNodeSelections}
          phantomFactorSlots={phantomFactorSlots}
          treeSteps={displayTreeSteps}
          activeNodeIds={activeNodeIds}
          levelUnlockedNodeIds={levelUnlockedNodeIds}
          professionId={professionId}
        />
      )}
    </div>
  );
}
