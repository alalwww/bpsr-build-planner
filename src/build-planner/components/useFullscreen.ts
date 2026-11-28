import { useCallback, useEffect, useState } from 'react';
import { useMediaQuery } from './useMediaQuery';

// ホーム画面から起動された状態(manifestのdisplay指定が効いている状態)の判定用。
// Chrome等ではFullscreen APIでの全画面中も display-mode: fullscreen に一致するため、
// Fullscreen API側の状態と組み合わせて判定する(useFullscreen().isInstalled)。
const INSTALLED_DISPLAY_QUERY = '(display-mode: fullscreen), (display-mode: standalone)';

// Fullscreen APIでページ全体(html要素)を全画面表示にする。
// Android Chrome等では利用できるが、iPhoneのSafariはvideo要素以外の全画面化に
// 対応していない(document.fullscreenEnabledがfalse/未定義になる)。端末名で判定せず、
// APIの可否そのもので判定してボタンの表示可否を決める。
// isInstalledはホーム画面から起動されていてアドレスバーが元々無い状態を表し、
// この場合は全画面ボタンやホーム画面追加の案内は不要になる。
export function useFullscreen(): {
  supported: boolean;
  isFullscreen: boolean;
  isInstalled: boolean;
  toggle: () => void;
} {
  const supported = typeof document !== 'undefined' && document.fullscreenEnabled === true;
  const [isFullscreen, setIsFullscreen] = useState(() => !!document.fullscreenElement);
  const matchesInstalledDisplay = useMediaQuery(INSTALLED_DISPLAY_QUERY);

  useEffect(() => {
    if (!supported) return;
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, [supported]);

  const toggle = useCallback(() => {
    if (!supported) return;
    // ブラウザ側の拒否(ユーザー操作外・設定で禁止等)は通常表示のままにするだけで良い
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    }
  }, [supported]);

  return {
    supported,
    isFullscreen,
    isInstalled: matchesInstalledDisplay && !isFullscreen,
    toggle,
  };
}
