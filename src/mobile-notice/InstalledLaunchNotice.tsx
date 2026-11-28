import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import ConfirmDialog from '../build-planner/components/ConfirmDialog';
import { useFullscreen } from '../build-planner/components/useFullscreen';

const SHOWN_KEY = 'bpsr-installed-launch-notice-shown';

function isShown(): boolean {
  try {
    return localStorage.getItem(SHOWN_KEY) === '1';
  } catch {
    return false;
  }
}

function markShown(): void {
  try {
    localStorage.setItem(SHOWN_KEY, '1');
  } catch {
    // localStorageが使えない環境では毎回表示されるだけで、機能自体には支障はない
  }
}

// ホーム画面から初めて起動したときに一度だけ出す案内。
// iPhone等ではホーム画面版のlocalStorageがブラウザ(Safari)と別領域になり、ブラウザで
// 保存したビルドプランが引き継がれないため、エクスポート/インポートでの移行方法を伝える。
// 「ホーム画面に追加」の操作自体はiOSでは検知できない(Androidのappinstalledのような
// イベントが無い)ため、追加時ではなく追加後の初回起動時に表示する。
// 表示済みフラグもホーム画面版側の領域に保存されるので、ブラウザ側の表示には影響しない。
function InstalledLaunchNotice() {
  const { t } = useTranslation();
  const { isInstalled } = useFullscreen();
  const [shown, setShown] = useState(isShown);

  if (!isInstalled || shown) return null;

  return (
    <ConfirmDialog
      message={t('mobileNotice.installedStorageNote')}
      confirmLabel={t('mobileNotice.close')}
      onConfirm={() => {
        markShown();
        setShown(true);
      }}
    />
  );
}

export default InstalledLaunchNotice;
