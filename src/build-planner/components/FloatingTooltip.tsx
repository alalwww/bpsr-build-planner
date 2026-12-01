import { type ReactNode, useEffect, useLayoutEffect, useRef } from 'react';
import { swallowClickAfterOutsideClose } from './swallowClickAfterOutsideClose';

interface FloatingTooltipProps {
  x: number;
  y: number;
  className: string;
  /** 画面端でのはみ出しを防ぐよう描画後に位置を補正する。既定 false。 */
  clamp?: boolean;
  /** 'right'(既定): xを要素の左端として右側に表示。'left': xを要素の右端として左側に表示。clamp=true時のみ有効。 */
  align?: 'right' | 'left';
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  /** 指定時、この要素の外側を mousedown したら呼び出す(ピン留め/クリック開閉ポップアップ用)。 */
  onRequestClose?: () => void;
  children: ReactNode;
}

// マウス位置/対象要素の矩形を基準に固定位置で浮かせる説明ツールチップの共通シェル。
// 表示/非表示のタイミング制御(遅延クローズ等)は呼び出し側の責務とし、
// このコンポーネントは位置決め・クランプ・外側クリックでの close のみを担う。
// 見た目のベースは floating-tooltip クラスとして自動付与し、呼び出し元の className は
// サイズ等のモディファイア用途に限定する。
function FloatingTooltip({
  x,
  y,
  className,
  clamp = false,
  align = 'right',
  onMouseEnter,
  onMouseLeave,
  onRequestClose,
  children,
}: FloatingTooltipProps) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!clamp) return;
    const el = ref.current;
    if (!el) return;
    const EDGE = 8;
    // 前回の計測結果(特にmaxHeight)を引きずらないよう、再計測前にリセットする。
    el.style.maxHeight = '';
    const width = el.getBoundingClientRect().width;
    const left = align === 'left' ? x - width : x;
    el.style.left = `${left}px`;
    el.style.top = `${y}px`;
    const rect = el.getBoundingClientRect();
    const overflowY = rect.bottom - (window.innerHeight - EDGE);
    const overflowX = rect.right - (window.innerWidth - EDGE);
    const underflowX = EDGE - rect.left;
    const top = overflowY > 0 ? Math.max(EDGE, y - overflowY) : y;
    el.style.top = `${top}px`;
    if (overflowX > 0) el.style.left = `${Math.max(EDGE, left - overflowX)}px`;
    else if (underflowX > 0) el.style.left = `${left + underflowX}px`;
    // 枠自体が画面高さより大きい場合、topを画面内に収めるだけでは下端が画面外に
    // はみ出てしまう(スクロールもできず操作不能になる)。使える最大高さで
    // 頭打ちにし、超える分はツールチップ内スクロール(floating-tooltipのCSS側で
    // overflow-y: auto)に任せる。
    const maxAvailableHeight = window.innerHeight - top - EDGE;
    if (rect.height > maxAvailableHeight) {
      el.style.maxHeight = `${maxAvailableHeight}px`;
    }
  }, [x, y, clamp, align]);

  useEffect(() => {
    if (!onRequestClose) return;
    const handler = (e: MouseEvent) => {
      if (ref.current?.contains(e.target as Node)) return;
      onRequestClose();
      swallowClickAfterOutsideClose();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onRequestClose]);

  return (
    <div
      ref={ref}
      className={`floating-tooltip ${className}`}
      style={clamp ? { position: 'fixed' } : { position: 'fixed', left: x, top: y }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {children}
    </div>
  );
}

export default FloatingTooltip;
