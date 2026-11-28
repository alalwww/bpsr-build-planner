import { useTranslation } from 'react-i18next';
import { isTauri } from '../../platform';
import { useFullscreen } from './useFullscreen';
import { useIsMobile } from './useMediaQuery';

// スマートフォン向けの全画面表示切り替えボタン(ヘッダー右上に常時表示)。
// 全画面表示はページの再読み込み等で解除されるため、閉じられるお知らせバナー内ではなく
// 常に押せる位置に置く。Fullscreen API非対応(iPhoneのSafari等)・ホーム画面から起動済み・
// デスクトップ版(Tauri)・PC幅では表示しない。
function FullscreenButton() {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const { supported, isFullscreen, isInstalled, toggle } = useFullscreen();

  if (isTauri || !isMobile || !supported || isInstalled) return null;

  const label = isFullscreen ? t('mobileNotice.exitFullscreen') : t('mobileNotice.enterFullscreen');

  return (
    <button
      type="button"
      className="build-planner__nav-lang"
      onClick={toggle}
      title={label}
      aria-label={label}
      aria-pressed={isFullscreen}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {isFullscreen ? (
          <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
        ) : (
          <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
        )}
      </svg>
    </button>
  );
}

export default FullscreenButton;
