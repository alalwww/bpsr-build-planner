import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useIsShortHeight } from './useMediaQuery';
import { swallowClickAfterOutsideClose } from './swallowClickAfterOutsideClose';

export interface SideDockAction {
  /** Dockに表示するアイコン。 */
  icon: string;
  /** アイコンのツールチップ・読み上げ名。 */
  label: string;
  onClick: () => void;
}

interface SideDockProps {
  /** 通常時(縦幅に余裕がある場合)に操作行として使うクラス。Dock表示中は付けない。 */
  inlineClassName?: string;
  /** Dockの開閉ボタンに表示するアイコン(中身の操作を表す画像)。actions 指定時は不要。 */
  icon?: string;
  /**
   * 指定時、Dock表示中は開閉ボタンの代わりに操作ごとのアイコンボタンを縦に並べ、タップで直接
   * 実行する(中身がダイアログを開くボタンだけの操作行向け)。通常時は children を描画する。
   */
  actions?: SideDockAction[];
  children: ReactNode;
}

// パネル上部の操作行(精錬Lv一括変更ボタン・プリセット選択等)を、縦幅が足りない画面では
// パネル右端の細いバー(Dock)に折りたたみ、タップで左側へ開くオーバーレイに表示する。
// 縦幅に余裕がある場合は inlineClassName を付けた通常の操作行としてそのまま描画する。
// どちらの表示でも children は同じ位置に描画し続ける(画面回転等で表示が切り替わっても、
// 子の状態(開いている保存ダイアログ等)が作り直されて失われないようにするため)。
// 親パネルは position: relative を持ち、Dock表示中はバーの幅だけ右に余白を確保すること
// (components.css の :has(> .side-dock--docked) 参照)。
function SideDock({ inlineClassName, icon, actions, children }: SideDockProps) {
  const { t } = useTranslation();
  const docked = useIsShortHeight();
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  // 開いたまま中身(オーバーレイ)の外を操作したら閉じる。バーの背景(開閉ボタン以外)も外側として
  // 扱う。子の確認ダイアログ等はDOM上オーバーレイの内側にあるため、そこでの操作では閉じない。
  // 開閉ボタン自体はボタン側のクリックで閉じる。
  useEffect(() => {
    if (!docked || !open) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (panelRef.current?.contains(target) || toggleRef.current?.contains(target)) return;
      setOpen(false);
      swallowClickAfterOutsideClose();
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [docked, open]);

  if (docked && actions) {
    return (
      <div className="side-dock side-dock--docked">
        <div className="side-dock__actions">
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              className="side-dock__action"
              onClick={action.onClick}
              title={action.label}
              aria-label={action.label}
            >
              <span className="side-dock__toggle-icon">
                <img src={action.icon} alt="" />
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const className = docked
    ? `side-dock side-dock--docked${open ? ' side-dock--open' : ''}`
    : `side-dock${inlineClassName ? ` ${inlineClassName}` : ''}`;
  const label = t(open ? 'buildPlanner.sideDock.collapse' : 'buildPlanner.sideDock.expand');

  return (
    <div className={className}>
      {docked ? (
        // バーは背景のみで、タップできるのはアイコンのボタンだけにする(バーの余白のタップで
        // 意図せず開閉しないように)。見た目は actions 指定時のバーと揃える。
        <div className="side-dock__actions">
          <button
            ref={toggleRef}
            type="button"
            className="side-dock__action"
            onClick={() => setOpen((v) => !v)}
            title={label}
            aria-label={label}
            aria-expanded={open}
          >
            <span className="side-dock__toggle-icon">{icon && <img src={icon} alt="" />}</span>
          </button>
        </div>
      ) : null}
      <div className="side-dock__panel" ref={panelRef}>
        {children}
      </div>
    </div>
  );
}

export default SideDock;
