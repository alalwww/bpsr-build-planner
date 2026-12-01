import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import factorIconUrl from '../../assets/ui/com_icon_tab_343.png';
import { swallowClickAfterOutsideClose } from '../components/swallowClickAfterOutsideClose';

interface PhantomDockProps {
  level: number;
  /** 選択中の心相投影のアイコン(未選択の場合は無し)。 */
  templateIcon?: string;
  enabled: boolean;
  /** 祈願レベルの入力部品(ヘッダーと同じもの)。 */
  levelControl: ReactNode;
  /** 祈願レベルのポップオーバーで、ラベルの右に添える部品(上限解放スケジュールのボタン等)。 */
  levelLabelExtra?: ReactNode;
  /** 心相投影の選択ドロップダウン(ヘッダーと同じもの)。 */
  templateControl: ReactNode;
  /** 有効/無効の切り替えスイッチ(ヘッダーと同じもの)。 */
  enabledControl: ReactNode;
  /** 効果一覧を開く。心相投影が未選択の場合は渡さない(ボタン自体を表示しない)。 */
  onOpenEffectSummary?: () => void;
  /** 因子設定ダイアログを開く。開ける因子スロットが無い場合は渡さない(ボタン自体を表示しない)。 */
  onOpenFactorDialog?: () => void;
}

type PopoverKind = 'level' | 'template';

// 本体側(body直下)へportalされるドロップダウン・ボトムシート・ツールチップの中の操作は、DOM上はDockの外に
// なるが、Dock内の部品の操作の続きなので「外側の操作」とはみなさない。
const PORTALED_POPUP_SELECTOR = '.dropdown-panel-anim, .dropdown-sheet, .floating-tooltip';

// 縦幅が足りない画面で心相投影パネルの右端に置くバーの、右ペインの開閉ボタンの上に並べる
// ボタン群(ヘッダーの代わり)。祈願レベル・心相投影(+有効/無効)はタップでバーの左側にポップオーバーを
// 開いてヘッダーと同じ部品で操作し、因子設定・効果一覧は直接ダイアログを開く。見た目は装備・モジュール
// パネルのDock(components/SideDock.tsx)に揃える。
function PhantomDock({
  level,
  templateIcon,
  enabled,
  levelControl,
  levelLabelExtra,
  templateControl,
  enabledControl,
  onOpenEffectSummary,
  onOpenFactorDialog,
}: PhantomDockProps) {
  const { t } = useTranslation();
  const [popover, setPopover] = useState<PopoverKind | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!popover) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Element;
      if (rootRef.current?.contains(target)) return;
      if (target.closest?.(PORTALED_POPUP_SELECTOR)) return;
      setPopover(null);
      swallowClickAfterOutsideClose();
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [popover]);

  const toggle = (kind: PopoverKind) => setPopover((prev) => (prev === kind ? null : kind));

  const levelLabel = t('buildPlanner.phantom.level');
  const templateLabel = t('buildPlanner.phantom.template');
  const effectSummaryLabel = t('buildPlanner.phantom.effectSummaryButton');
  const factorLabel = t('buildPlanner.phantom.factorSettingsButton');

  return (
    <div className="phantom-dock" ref={rootRef}>
      <div className="phantom-dock__item">
        <button
          type="button"
          className={`phantom-dock__btn${popover === 'level' ? ' phantom-dock__btn--open' : ''}`}
          onClick={() => toggle('level')}
          title={levelLabel}
          aria-label={levelLabel}
          aria-expanded={popover === 'level'}
        >
          <span className="phantom-dock__lv">
            <span className="phantom-dock__lv-label">Lv</span>
            <span className="phantom-dock__lv-value">{level}</span>
          </span>
        </button>
        {popover === 'level' && (
          <div className="phantom-dock__popover">
            <span className="phantom-dock__popover-label-row">
              <span className="phantom-dock__popover-label">{levelLabel}</span>
              {levelLabelExtra}
            </span>
            {levelControl}
          </div>
        )}
      </div>
      <div className="phantom-dock__item">
        <button
          type="button"
          className={`phantom-dock__btn${popover === 'template' ? ' phantom-dock__btn--open' : ''}`}
          onClick={() => toggle('template')}
          title={templateLabel}
          aria-label={templateLabel}
          aria-expanded={popover === 'template'}
        >
          {/* 潜在タブのアイコンと同じ表現: 有効=青・無効=暗い灰色の丸の上にアイコン、未選択=破線の丸 */}
          <span
            className={`phantom-dock__template-icon${templateIcon ? (enabled ? '' : ' phantom-dock__template-icon--off') : ' phantom-dock__template-icon--empty'}`}
          >
            {templateIcon && <img src={templateIcon} alt="" />}
          </span>
        </button>
        {popover === 'template' && (
          <div className="phantom-dock__popover">
            <span className="phantom-dock__popover-label">{templateLabel}</span>
            {templateControl}
            {enabledControl}
          </div>
        )}
      </div>
      {onOpenFactorDialog && (
        <div className="phantom-dock__item">
          <button
            type="button"
            className="phantom-dock__btn"
            onClick={() => {
              setPopover(null);
              onOpenFactorDialog();
            }}
            title={factorLabel}
            aria-label={factorLabel}
          >
            <img src={factorIconUrl} alt="" />
          </button>
        </div>
      )}
      {onOpenEffectSummary && (
        <div className="phantom-dock__item">
          <button
            type="button"
            className="phantom-dock__btn"
            onClick={() => {
              setPopover(null);
              onOpenEffectSummary();
            }}
            title={effectSummaryLabel}
            aria-label={effectSummaryLabel}
          >
            {/* 一覧を表す記号(行頭の点+横線3行) */}
            <svg className="phantom-dock__list-icon" viewBox="0 0 16 16" aria-hidden="true">
              <circle cx="2.5" cy="3.5" r="1.3" />
              <circle cx="2.5" cy="8" r="1.3" />
              <circle cx="2.5" cy="12.5" r="1.3" />
              <rect x="5.5" y="2.6" width="9" height="1.8" rx="0.9" />
              <rect x="5.5" y="7.1" width="9" height="1.8" rx="0.9" />
              <rect x="5.5" y="11.6" width="9" height="1.8" rx="0.9" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}

export default PhantomDock;
