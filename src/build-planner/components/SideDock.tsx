import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useIsShortHeight } from './useMediaQuery';

interface SideDockProps {
  /** 通常時(縦幅に余裕がある場合)に操作行として使うクラス。Dock表示中は付けない。 */
  inlineClassName?: string;
  /** Dockの開閉ボタンに表示するアイコン(中身の操作を表す画像)。 */
  icon: string;
  children: ReactNode;
}

// パネル上部の操作行(精錬Lv一括変更ボタン・プリセット選択等)を、縦幅が足りない画面では
// パネル右端の細いバー(Dock)に折りたたみ、タップで左側へ開くオーバーレイに表示する。
// 縦幅に余裕がある場合は inlineClassName を付けた通常の操作行としてそのまま描画する。
// どちらの表示でも children は同じ位置に描画し続ける(画面回転等で表示が切り替わっても、
// 子の状態(開いている保存ダイアログ等)が作り直されて失われないようにするため)。
// 親パネルは position: relative を持ち、Dock表示中はバーの幅だけ右に余白を確保すること
// (components.css の :has(> .side-dock--docked) 参照)。
function SideDock({ inlineClassName, icon, children }: SideDockProps) {
  const { t } = useTranslation();
  const docked = useIsShortHeight();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  // 開いたままDockの外を操作したら閉じる。子の確認ダイアログ等はDOM上Dockの内側にあるため、
  // そこでの操作では閉じない。
  useEffect(() => {
    if (!docked || !open) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [docked, open]);

  const className = docked
    ? `side-dock side-dock--docked${open ? ' side-dock--open' : ''}`
    : `side-dock${inlineClassName ? ` ${inlineClassName}` : ''}`;
  const label = t(open ? 'buildPlanner.sideDock.collapse' : 'buildPlanner.sideDock.expand');

  return (
    <div className={className} ref={rootRef}>
      {docked ? (
        <button
          type="button"
          className="side-dock__toggle"
          onClick={() => setOpen((v) => !v)}
          title={label}
          aria-label={label}
          aria-expanded={open}
        >
          <span className="side-dock__toggle-icon">
            <img src={icon} alt="" />
          </span>
        </button>
      ) : null}
      <div className="side-dock__panel">{children}</div>
    </div>
  );
}

export default SideDock;
