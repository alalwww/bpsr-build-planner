import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import helpIconUrl from '../../assets/ui/com_icon_tab_11.png';
import FloatingTooltip from '../components/FloatingTooltip';
import { getPhantomLevelCapSchedule } from '../seasonSchedule';

// 祈願レベルの右端のヘルプボタン。祈願レベルの上限解放スケジュールをツールチップ表示する。
// ポイント中は表示し、クリックするとピン留めして外側をクリックするまで表示し続ける。
// スケジュールは日本サーバーの日程(JST)のため、日本語表示のときだけボタンを出す。

const dateFormat = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

/** ボタン → ツールチップへポインタを移す間に閉じないための猶予(ms)。 */
const HOVER_CLOSE_DELAY = 150;

export default function PhantomLevelScheduleHelp() {
  const { t, i18n } = useTranslation();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  if (!i18n.language.startsWith('ja')) return null;

  const open = hovered || pinned;
  const label = t('buildPlanner.phantom.levelSchedule.button');
  const schedule = getPhantomLevelCapSchedule();
  const now = Date.now();
  // 現在の上限(開始日時を過ぎた最後の段階)。
  const currentIndex = schedule.reduce(
    (cur, step, i) => (step.since === null || now >= step.since ? i : cur),
    0,
  );

  const updatePos = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect) setPos({ x: rect.left, y: rect.bottom + 4 });
  };
  const hoverStart = () => {
    window.clearTimeout(closeTimer.current);
    if (!open) updatePos();
    setHovered(true);
  };
  const hoverEnd = () => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setHovered(false), HOVER_CLOSE_DELAY);
  };
  const togglePin = () => {
    if (pinned) {
      setPinned(false);
      setHovered(false);
      return;
    }
    if (!open) updatePos();
    setPinned(true);
  };
  const unpin = () => {
    setPinned(false);
    setHovered(false);
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={`phantom-level-help${pinned ? ' phantom-level-help--pinned' : ''}`}
        aria-label={label}
        aria-expanded={open}
        onMouseEnter={hoverStart}
        onMouseLeave={hoverEnd}
        // ピン留め中はツールチップの外側クリック判定(mousedown)で外れた直後に click で
        // 付け直さないよう、ボタン自身の mousedown は外側クリックとして扱わせない。
        onMouseDown={(e) => {
          if (pinned) e.stopPropagation();
        }}
        onClick={togglePin}
      >
        <img src={helpIconUrl} alt="" />
      </button>
      {open &&
        pos &&
        createPortal(
          <FloatingTooltip
            x={pos.x}
            y={pos.y}
            clamp
            className="phantom-level-schedule"
            onMouseEnter={hoverStart}
            onMouseLeave={hoverEnd}
            onRequestClose={pinned ? unpin : undefined}
          >
            <div className="phantom-level-schedule__title">
              {t('buildPlanner.phantom.levelSchedule.title')}
            </div>
            <table className="phantom-level-schedule__table">
              <tbody>
                {schedule.map((step, i) => (
                  <tr
                    key={step.level}
                    className={
                      i === currentIndex
                        ? 'phantom-level-schedule__row phantom-level-schedule__row--current'
                        : i < currentIndex
                          ? 'phantom-level-schedule__row phantom-level-schedule__row--past'
                          : 'phantom-level-schedule__row'
                    }
                  >
                    <td>
                      {step.since === null
                        ? t('buildPlanner.phantom.levelSchedule.seasonStart')
                        : dateFormat.format(step.since)}
                    </td>
                    <td className="phantom-level-schedule__level">Lv{step.level}</td>
                    <td className="phantom-level-schedule__badge">
                      {i === currentIndex && t('buildPlanner.phantom.levelSchedule.current')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="phantom-level-schedule__note">
              {t('buildPlanner.phantom.levelSchedule.note')}
            </div>
          </FloatingTooltip>,
          document.body,
        )}
    </>
  );
}
