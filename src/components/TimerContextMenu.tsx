import { useEffect, useLayoutEffect, useRef } from 'react';
import { ArrowDownToLine, ArrowUpToLine, CalendarPlus, ClipboardPaste, Copy, Star, StarOff } from 'lucide-react';
import type { TimerTemplate } from '../hooks/useTimerHistory';

export type MenuTarget = {
  x: number;
  y: number;
  timerId?: string;
  date?: string;
};

interface Props {
  target: MenuTarget;
  template?: TimerTemplate;
  copied: TimerTemplate | null;
  favorite: boolean;
  onClose: () => void;
  onCopy: (template: TimerTemplate) => void;
  onFavorite: (template: TimerTemplate) => void;
  onPaste: (position?: 'before' | 'after') => void;
  onChooseDate: () => void;
  onPasteText: () => void;
}

export default function TimerContextMenu({
  target, template, copied, favorite, onClose, onCopy, onFavorite, onPaste, onChooseDate, onPasteText,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const menu = ref.current!;
    menu.style.left = Math.max(8, Math.min(target.x, window.innerWidth - menu.offsetWidth - 8)) + 'px';
    menu.style.top = Math.max(8, Math.min(target.y, window.innerHeight - menu.offsetHeight - 8)) + 'px';
    menu.querySelector('button')?.focus({ preventScroll: true });
  }, [target]);

  useEffect(() => {
    const outside = (event: Event) => {
      if (!ref.current?.contains(event.target as Node)) onClose();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    window.addEventListener('resize', onClose);
    window.addEventListener('scroll', onClose);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
      window.removeEventListener('resize', onClose);
      window.removeEventListener('scroll', onClose);
    };
  }, [onClose]);

  const item = 'flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left hover:bg-gray-100 focus-visible:bg-indigo-50 dark:hover:bg-gray-700 dark:focus-visible:bg-indigo-900/50';
  return (
    <div ref={ref} role="group" aria-label="Timer actions"
      className="fixed z-[60] max-h-[calc(100dvh-1rem)] w-56 max-w-[calc(100vw-1rem)] overflow-auto rounded-xl border border-gray-200 bg-white p-1 text-sm text-gray-700 shadow-xl dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
      onContextMenu={event => event.preventDefault()} onClick={onClose}>
      {template && <>
        <button className={item} onClick={() => onCopy(template)}><Copy size={16} />Copy timer</button>
        <button className={item} onClick={() => onFavorite(template)}>
          {favorite ? <StarOff size={16} /> : <Star size={16} />}
          {favorite ? 'Remove from favorites' : 'Add to favorites'}
        </button>
        <hr className="my-1 border-gray-200 dark:border-gray-700" />
      </>}
      {copied && <>
        <div className="truncate px-3 py-1 text-xs text-gray-500 dark:text-gray-400" title={copied.name}>
          Copied · {copied.name || 'Untitled timer'}
        </div>
        {template ? <>
          <button className={item} onClick={() => onPaste('before')}><ArrowUpToLine size={16} />Paste before</button>
          <button className={item} onClick={() => onPaste('after')}><ArrowDownToLine size={16} />Paste after</button>
        </> : (
          <button className={item} onClick={() => onPaste()}><ClipboardPaste size={16} />
            {target.date ? 'Paste into this day' : 'Paste timer'}
          </button>
        )}
        <button className={item} onClick={onChooseDate}><CalendarPlus size={16} />Paste on date…</button>
        <hr className="my-1 border-gray-200 dark:border-gray-700" />
      </>}
      <button className={item} onClick={onPasteText}><ClipboardPaste size={16} />Paste text</button>
    </div>
  );
}
