import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { flushSync } from 'react-dom';
import type { Timer } from './SortableTimer';

type Props = Omit<ComponentProps<'input'>, 'onChange' | 'value'> & {
  timer: Timer;
  onNameChange: (id: string, name: string) => void;
};

export default function TimerNameInput({ timer, onNameChange, onKeyDown, ...props }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const timeout = useRef<number | undefined>(undefined);

  const commit = (name: string) => {
    window.clearTimeout(timeout.current);
    if (name !== timer.name) onNameChange(timer.id, name);
    setDraft(null);
  };

  // Keep a pending rename safe if the tab or picture-in-picture window closes.
  const editing = draft !== null;
  useEffect(() => {
    if (!editing) return;
    const element = input.current!;
    const owner = element.ownerDocument;
    const flush = () => flushSync(() => element.blur());
    const onVisibilityChange = () => {
      if (owner.hidden) flush();
    };
    // Commit before the parent flushes the timer list on the same event.
    owner.defaultView?.addEventListener('beforeunload', flush, true);
    owner.defaultView?.addEventListener('pagehide', flush, true);
    owner.addEventListener('visibilitychange', onVisibilityChange, true);
    return () => {
      window.clearTimeout(timeout.current);
      owner.defaultView?.removeEventListener('beforeunload', flush, true);
      owner.defaultView?.removeEventListener('pagehide', flush, true);
      owner.removeEventListener('visibilitychange', onVisibilityChange, true);
    };
  }, [editing]);

  return (
    <input {...props} ref={input} value={draft ?? timer.name}
      onChange={event => {
        const name = event.target.value;
        setDraft(name);
        window.clearTimeout(timeout.current);
        timeout.current = window.setTimeout(() => commit(name), 500);
      }}
      onBlur={event => commit(event.currentTarget.value)}
      onKeyDown={event => {
        if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.currentTarget.blur();
        else onKeyDown?.(event);
      }}
    />
  );
}
