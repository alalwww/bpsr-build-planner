// ポップアップ(小窓・ツールチップ・ドロップダウン等)を「外側のタップ」で閉じたとき、
// そのタップで外側のUIまで操作してしまわないようにする。
//
// 外側の pointerdown/mousedown で閉じる作りでは、閉じた後に続く click がそのまま背後の
// ボタン等に届く。マウス操作では「別の場所をクリックしたらそのまま操作できる」方が自然なため
// 従来どおりとし、タッチ・ペン操作(主にスマホ)のときだけ、閉じた直後の click を1回だけ
// 握りつぶす。

// 直近の pointerdown の入力種別。mousedown(タッチ操作ではタップ完了後に互換イベントとして
// 発火する)で閉じる処理からも入力種別を判定できるよう、キャプチャフェーズで常に記録しておく。
let lastPointerType = 'mouse';
if (typeof window !== 'undefined') {
  window.addEventListener(
    'pointerdown',
    (e) => {
      lastPointerType = e.pointerType;
    },
    true,
  );
}

/** タップ後に click が来なかった場合(スクロール等)に握りつぶしを解除するまでの時間(ms)。 */
const SWALLOW_TIMEOUT_MS = 1000;

/**
 * 外側の操作でポップアップを閉じたときに呼ぶ。タッチ・ペン操作なら、続く click を1回だけ
 * 背後のUIに届かないようにする。
 */
export function swallowClickAfterOutsideClose(): void {
  if (lastPointerType === 'mouse') return;
  const handler = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    cleanup();
  };
  const timer = window.setTimeout(() => cleanup(), SWALLOW_TIMEOUT_MS);
  const cleanup = () => {
    window.clearTimeout(timer);
    window.removeEventListener('click', handler, true);
  };
  window.addEventListener('click', handler, true);
}
