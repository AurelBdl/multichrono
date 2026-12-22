import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Play, Pause, RefreshCw, Trash2, GripVertical, Check, Goal, BriefcaseBusiness, Search, ChevronDown, X } from 'lucide-react';
import { useSortable } from '@dnd-kit/sortable';
import TimerNameInput from './TimerNameInput';
import { CSS } from '@dnd-kit/utilities';

export interface Timer {
  id: string;
  name: string;
  time: number;
  isRunning: boolean;
  startTime: number | null;
  creationDate?: Date;
  isChecked: boolean;
  hasBeenRendered?: boolean;
  goalTime?: number | null;
  affairId?: string | number | null;
  missionId?: string | number | null;
}

export interface AffairOption {
  id: string | number;
  code: string | null;
  name: string;
  color?: string | null;
}

export interface MissionOption {
  id: string | number;
  affairId: string | number | null;
  label: string;
}

export interface SortableTimerProps {
  timer: Timer;
  onToggle: (id: string) => void;
  onToggleChecking: (id: string) => void;
  onReset: (id: string) => void;
  onDelete: (id: string) => void;
  onNameChange: (id: string, name: string) => void;
  onHourChange: (id: string, hour: number, prevHour: number) => void;
  onMinuteChange: (id: string, minute: number, prevMinute: number) => void;
  onSecondChange: (id: string, second: number, prevSecond: number) => void;
  onGoalChange: (id: string, goalMs: number | null) => void;
  formatTime: (ms: number) => { hours: number; minutes: number; seconds: number; milliseconds: number };
  onRender?: () => void;
  showMilliseconds: boolean;
  showDecimalTime: boolean;
  showGoals: boolean;
  isCheckingMode: boolean;
  showAffairsAndMissions: boolean;
  affairBackground?: string;
  affairsList: AffairOption[];
  missionsList: MissionOption[];
  onAffairChange: (id: string, affairId: string | number | null) => void;
  onMissionChange: (id: string, missionId: string | number | null) => void;
  shouldAutoFocusName?: boolean;
  onNameFocusHandled?: () => void;
}

interface GoalModalProps {
  timerName: string;
  initialHours: number;
  initialMinutes: number;
  initialSeconds: number;
  hasExistingGoal: boolean;
  onConfirm: (ms: number | null) => void;
  onClose: () => void;
}

interface AffairsAndMissionsModalProps {
  timerName: string;
  affairsList: AffairOption[];
  missionsList: MissionOption[];
  selectedAffairId: string;
  selectedMissionId: string;
  onAffairChange: (affairId: string | number | null) => void;
  onMissionChange: (missionId: string | number | null) => void;
  onClose: () => void;
}

interface PickerOption {
  id: string;
  value: string | number | null;
  label: string;
  searchText: string;
}

interface VirtualSearchSelectProps {
  label: string;
  placeholder: string;
  value: string;
  options: PickerOption[];
  onChange: (value: string | number | null) => void;
  autoFocus?: boolean;
  autoOpenOnMount?: boolean;
  isOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  allowOpen?: boolean;
}

interface LongPressActionButtonProps {
  onHoldComplete: () => void;
  className: string;
  progressClassName: string;
  title: string;
  ariaLabel: string;
  children: React.ReactNode;
}

const LONG_PRESS_DURATION_MS = 500;

const LongPressActionButton = React.memo(function LongPressActionButton({
  onHoldComplete,
  className,
  progressClassName,
  title,
  ariaLabel,
  children,
}: LongPressActionButtonProps) {
  const [isPressing, setIsPressing] = useState(false);
  const frameRef = useRef<number | null>(null);
  const clearProgressTimeoutRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const isActiveRef = useRef(false);
  const hasCompletedRef = useRef(false);
  const onHoldCompleteRef = useRef(onHoldComplete);
  const progressBarRef = useRef<HTMLSpanElement>(null);

  useEffect(() => { onHoldCompleteRef.current = onHoldComplete; }, [onHoldComplete]);

  const blurActiveField = useCallback((currentTarget: HTMLButtonElement) => {
    const activeElement = document.activeElement;
    if (!(activeElement instanceof HTMLElement) || activeElement === currentTarget) {
      return;
    }

    const tagName = activeElement.tagName;
    const isEditableField =
      tagName === 'INPUT' ||
      tagName === 'TEXTAREA' ||
      tagName === 'SELECT' ||
      activeElement.isContentEditable;

    if (isEditableField) {
      activeElement.blur();
    }
  }, []);

  const clearFrame = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
  }, []);

  const clearProgressReset = useCallback(() => {
    if (clearProgressTimeoutRef.current !== null) {
      clearTimeout(clearProgressTimeoutRef.current);
      clearProgressTimeoutRef.current = null;
    }
  }, []);

  const setProgressDOM = useCallback((percent: number) => {
    const el = progressBarRef.current;
    if (!el) return;
    el.style.width = `${percent}%`;
    el.style.opacity = percent > 0 ? '1' : '0';
  }, []);

  const resetHold = useCallback(() => {
    isActiveRef.current = false;
    hasCompletedRef.current = false;
    startTimeRef.current = null;
    clearFrame();
    clearProgressReset();
    setIsPressing(false);
    setProgressDOM(0);
  }, [clearFrame, clearProgressReset, setProgressDOM]);

  const completeHold = useCallback(() => {
    if (hasCompletedRef.current) {
      return;
    }

    hasCompletedRef.current = true;
    isActiveRef.current = false;
    startTimeRef.current = null;
    clearFrame();
    setIsPressing(false);
    setProgressDOM(100);
    onHoldCompleteRef.current();

    clearProgressReset();
    clearProgressTimeoutRef.current = window.setTimeout(() => {
      setProgressDOM(0);
      clearProgressTimeoutRef.current = null;
    }, 180);
  }, [clearFrame, clearProgressReset, setProgressDOM]);

  const startHold = useCallback(() => {
    if (isActiveRef.current) {
      return;
    }

    clearProgressReset();
    clearFrame();
    isActiveRef.current = true;
    hasCompletedRef.current = false;
    startTimeRef.current = null;
    setProgressDOM(0);
    setIsPressing(true);

    const animate = (timestamp: number) => {
      if (!isActiveRef.current) {
        return;
      }

      if (startTimeRef.current === null) {
        startTimeRef.current = timestamp;
      }

      const elapsed = timestamp - startTimeRef.current;
      const nextProgress = Math.min((elapsed / LONG_PRESS_DURATION_MS) * 100, 100);
      setProgressDOM(nextProgress);

      if (elapsed >= LONG_PRESS_DURATION_MS) {
        completeHold();
        return;
      }

      frameRef.current = requestAnimationFrame(animate);
    };

    frameRef.current = requestAnimationFrame(animate);
  }, [clearFrame, clearProgressReset, setProgressDOM, completeHold]);

  const cancelHold = useCallback(() => {
    if (!isActiveRef.current || hasCompletedRef.current) {
      return;
    }

    resetHold();
  }, [resetHold]);

  useEffect(() => () => {
    clearFrame();
    clearProgressReset();
  }, [clearFrame, clearProgressReset]);

  return (
    <button
      type="button"
      onPointerDown={(event) => {
        if (event.button !== 0) {
          return;
        }

        blurActiveField(event.currentTarget);
        event.preventDefault();
        event.currentTarget.setPointerCapture?.(event.pointerId);
        startHold();
      }}
      onPointerUp={cancelHold}
      onPointerCancel={cancelHold}
      onPointerLeave={(event) => {
        if ((event.buttons & 1) === 0) {
          cancelHold();
        }
      }}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if ((event.key === 'Enter' || event.key === ' ') && !isActiveRef.current) {
          event.preventDefault();
          blurActiveField(event.currentTarget);
          startHold();
        }
      }}
      onKeyUp={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          cancelHold();
        }
      }}
      onBlur={cancelHold}
      className={`relative overflow-hidden ${className}`}
      title={title}
      aria-label={ariaLabel}
      data-pressing={isPressing ? 'true' : 'false'}
    >
      <span
        ref={progressBarRef}
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 left-0 rounded-[inherit] ${progressClassName} transition-[width,opacity] duration-150 ease-out`}
        style={{ width: '0%', opacity: 0 }}
      />
      <span className="relative z-10 flex items-center justify-center gap-2">
        {children}
      </span>
    </button>
  );
});

const GoalModal = React.memo(function GoalModal({
  timerName,
  initialHours,
  initialMinutes,
  initialSeconds,
  hasExistingGoal,
  onConfirm,
  onClose,
}: GoalModalProps) {
  const [hours, setHours] = useState(initialHours);
  const [minutes, setMinutes] = useState(initialMinutes);
  const [seconds, setSeconds] = useState(initialSeconds);

  const onConfirmRef = useRef(onConfirm);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onConfirmRef.current = onConfirm; }, [onConfirm]);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  const close = useCallback(() => {
    onCloseRef.current();
  }, []);

  const confirm = useCallback(() => {
    const ms = (hours * 3600 + minutes * 60 + seconds) * 1000;
    if (ms > 0) {
      if (Notification.permission === 'default') Notification.requestPermission();
      onConfirmRef.current(ms);
    } else {
      onConfirmRef.current(null);
    }
    close();
  }, [hours, minutes, seconds, close]);

  const remove = useCallback(() => {
    onConfirmRef.current(null);
    close();
  }, [close]);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center animate-in fade-in-0 duration-150"
      onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}
    >
      <div className="absolute inset-0 bg-black/30 backdrop-blur-[2px] pointer-events-none" />
      <div
        className="relative bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 p-6 w-80 animate-in zoom-in-95 duration-150"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-semibold text-gray-800 dark:text-white flex items-center gap-2">
            <Goal className="w-4 h-4 text-indigo-500" />
            Time goal
            {timerName && <span className="text-gray-400 dark:text-gray-500 font-normal truncate max-w-28" title={timerName}>- {timerName}</span>}
          </h3>
          <button onClick={close} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors text-lg leading-none">✕</button>
        </div>
        <div className="flex items-end gap-2 mb-6">
          <div className="flex flex-col items-center flex-1">
            <label className="text-xs text-gray-500 dark:text-gray-400 mb-1.5">Hours</label>
            <input
              type="number" min={0} max={99} value={hours}
              onChange={(e) => setHours(Math.max(0, parseInt(e.target.value) || 0))}
              onFocus={(e) => e.target.select()}
              className="w-full text-center text-2xl font-mono border border-gray-200 dark:border-gray-600 rounded-xl py-2 bg-gray-50 dark:bg-gray-700/60 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <span className="text-gray-400 dark:text-gray-500 font-bold text-2xl pb-2">:</span>
          <div className="flex flex-col items-center flex-1">
            <label className="text-xs text-gray-500 dark:text-gray-400 mb-1.5">Minutes</label>
            <input
              type="number" min={0} max={59} value={minutes}
              onChange={(e) => setMinutes(Math.min(59, Math.max(0, parseInt(e.target.value) || 0)))}
              onFocus={(e) => e.target.select()}
              className="w-full text-center text-2xl font-mono border border-gray-200 dark:border-gray-600 rounded-xl py-2 bg-gray-50 dark:bg-gray-700/60 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <span className="text-gray-400 dark:text-gray-500 font-bold text-2xl pb-2">:</span>
          <div className="flex flex-col items-center flex-1">
            <label className="text-xs text-gray-500 dark:text-gray-400 mb-1.5">Seconds</label>
            <input
              type="number" min={0} max={59} value={seconds}
              onChange={(e) => setSeconds(Math.min(59, Math.max(0, parseInt(e.target.value) || 0)))}
              onFocus={(e) => e.target.select()}
              className="w-full text-center text-2xl font-mono border border-gray-200 dark:border-gray-600 rounded-xl py-2 bg-gray-50 dark:bg-gray-700/60 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={confirm}
            className="flex items-center justify-center gap-2 flex-1 px-4 py-2.5 rounded-xl transition-colors bg-indigo-600 dark:bg-indigo-500 text-white hover:bg-indigo-700 dark:hover:bg-indigo-600 font-medium"
          >
            Confirm
          </button>
          {hasExistingGoal && (
            <button
              onClick={remove}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl transition-colors bg-red-100 dark:bg-red-900/50 text-red-600 dark:text-red-400 hover:bg-red-200 dark:hover:bg-red-900/70 font-medium"
            >
              <Trash2 className="w-4 h-4" />
              Remove
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
});

const VIRTUAL_ITEM_HEIGHT = 48;
const VIRTUAL_MAX_HEIGHT = 240;
const VIRTUAL_OVERSCAN = 4;

const normalizeSearchText = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, '');

const VirtualSearchSelect = React.memo(function VirtualSearchSelect({
  label,
  placeholder,
  value,
  options,
  onChange,
  autoFocus = false,
  autoOpenOnMount = false,
  isOpen: controlledIsOpen,
  onOpenChange,
  allowOpen = true,
}: VirtualSearchSelectProps) {
  const [uncontrolledIsOpen, setUncontrolledIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [scrollTop, setScrollTop] = useState(0);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const triggerButtonRef = useRef<HTMLButtonElement>(null);
  const justClosedRef = useRef(false);
  const isOpen = controlledIsOpen ?? uncontrolledIsOpen;

  const setIsOpen = useCallback((nextOpen: boolean | ((prev: boolean) => boolean)) => {
    const resolvedOpen = typeof nextOpen === 'function' ? nextOpen(isOpen) : nextOpen;
    if (controlledIsOpen === undefined) {
      setUncontrolledIsOpen(resolvedOpen);
    }
    onOpenChange?.(resolvedOpen);
  }, [controlledIsOpen, isOpen, onOpenChange]);

  const selectedOption = options.find(option => option.id === value) ?? null;
  const normalizedQuery = normalizeSearchText(query);
  const filteredOptions = normalizedQuery.length === 0
    ? options
    : options.filter(option => normalizeSearchText(option.searchText).includes(normalizedQuery));

  const totalHeight = filteredOptions.length * VIRTUAL_ITEM_HEIGHT;
  const viewportHeight = Math.min(VIRTUAL_MAX_HEIGHT, Math.max(VIRTUAL_ITEM_HEIGHT, totalHeight || VIRTUAL_ITEM_HEIGHT));
  const startIndex = Math.max(0, Math.floor(scrollTop / VIRTUAL_ITEM_HEIGHT) - VIRTUAL_OVERSCAN);
  const visibleCount = Math.ceil(viewportHeight / VIRTUAL_ITEM_HEIGHT) + VIRTUAL_OVERSCAN * 2;
  const endIndex = Math.min(filteredOptions.length, startIndex + visibleCount);
  const visibleOptions = filteredOptions.slice(startIndex, endIndex);
  const offsetY = startIndex * VIRTUAL_ITEM_HEIGHT;

  const scrollOptionIntoView = useCallback((index: number) => {
    const listElement = listRef.current;
    if (!listElement) {
      return;
    }

    const optionTop = index * VIRTUAL_ITEM_HEIGHT;
    const optionBottom = optionTop + VIRTUAL_ITEM_HEIGHT;
    const viewportTop = listElement.scrollTop;
    const viewportBottom = viewportTop + listElement.clientHeight;

    if (optionTop < viewportTop) {
      listElement.scrollTop = optionTop;
      setScrollTop(optionTop);
      return;
    }

    if (optionBottom > viewportBottom) {
      const nextScrollTop = optionBottom - listElement.clientHeight;
      listElement.scrollTop = nextScrollTop;
      setScrollTop(nextScrollTop);
    }
  }, []);

  const selectOption = useCallback((option: PickerOption | null) => {
    onChange(option ? option.value : null);
    setIsOpen(false);
  }, [onChange, setIsOpen]);

  useEffect(() => {
    if (!autoFocus) {
      return;
    }

    const frameId = requestAnimationFrame(() => {
      labelRef.current?.focus();
    });

    return () => cancelAnimationFrame(frameId);
  }, [autoFocus]);

  useEffect(() => {
    if (!autoOpenOnMount) {
      return;
    }

    setIsOpen(true);
  }, [autoOpenOnMount, setIsOpen]);

  useEffect(() => {
    if (!allowOpen && isOpen) {
      setIsOpen(false);
    }
  }, [allowOpen, isOpen, setIsOpen]);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setScrollTop(0);
      setHighlightedIndex(0);
      justClosedRef.current = true;
      triggerButtonRef.current?.focus();
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown, true);
    const frameId = requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });

    return () => {
      document.removeEventListener('mousedown', handlePointerDown, true);
      cancelAnimationFrame(frameId);
    };
  }, [isOpen]);

  useEffect(() => {
    if (filteredOptions.length === 0) {
      setHighlightedIndex(0);
      return;
    }

    setHighlightedIndex(current => Math.min(current, filteredOptions.length - 1));
  }, [filteredOptions]);

  useEffect(() => {
    if (!isOpen || filteredOptions.length === 0) {
      return;
    }

    scrollOptionIntoView(highlightedIndex);
  }, [filteredOptions.length, highlightedIndex, isOpen, scrollOptionIntoView]);

  return (
    <div className="relative" ref={rootRef}>
      <span
        ref={labelRef}
        tabIndex={-1}
        onClick={() => {
          if (isOpen) {
            setIsOpen(false);
          }
        }}
        className="mb-1.5 block text-sm font-medium text-gray-700 outline-none dark:text-gray-200"
      >
        {label}
      </span>
      <button
        type="button"
        ref={triggerButtonRef}
        title={selectedOption?.label}
        onFocus={(event) => {
          if (justClosedRef.current) {
            justClosedRef.current = false;
            return;
          }
          if (allowOpen && event.currentTarget.matches(':focus-visible')) {
            setIsOpen(true);
          }
        }}
        onClick={() => {
          if (!allowOpen) {
            return;
          }
          setIsOpen(open => !open);
        }}
        className={`group flex w-full items-center justify-between rounded-2xl border px-3 py-3 text-left transition-all ${
          isOpen
            ? 'border-indigo-500 bg-white shadow-lg shadow-indigo-500/10 dark:border-indigo-400 dark:bg-gray-800'
            : 'border-gray-200 bg-gray-50 hover:border-gray-300 hover:bg-white dark:border-gray-600 dark:bg-gray-700/60 dark:hover:bg-gray-700'
        }`}
      >
        <div className="min-w-0">
          <div className="truncate text-sm font-medium text-gray-800 dark:text-white">
            {selectedOption ? selectedOption.label : placeholder}
          </div>
          <div className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            {selectedOption ? 'Selected' : `${options.length} items available`}
          </div>
        </div>
        <ChevronDown className={`h-4 w-4 shrink-0 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute left-0 right-0 top-[calc(100%+0.5rem)] z-20 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl shadow-black/10 dark:border-gray-600 dark:bg-gray-800">
          <div className="border-b border-gray-100 p-3 dark:border-gray-700">
            <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 dark:border-gray-600 dark:bg-gray-900/70">
              <Search className="h-4 w-4 text-gray-400" />
              <input
                ref={searchInputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown') {
                    event.preventDefault();
                    setHighlightedIndex(current => Math.min(current + 1, Math.max(filteredOptions.length - 1, 0)));
                    return;
                  }

                  if (event.key === 'ArrowUp') {
                    event.preventDefault();
                    setHighlightedIndex(current => Math.max(current - 1, 0));
                    return;
                  }

                  if (event.key === 'Enter') {
                    event.preventDefault();
                    if (filteredOptions.length > 0) {
                      selectOption(filteredOptions[highlightedIndex] ?? null);
                    }
                    return;
                  }

                  if (event.key === 'Escape') {
                    event.preventDefault();
                    event.stopPropagation();
                    setIsOpen(false);
                  }
                }}
                placeholder={`Search ${label.toLowerCase()}...`}
                className="w-full bg-transparent text-sm text-gray-800 outline-none placeholder:text-gray-400 dark:text-white"
              />
            </div>
          </div>

          <div
            ref={listRef}
            className="overflow-y-auto"
            style={{ height: `${viewportHeight}px` }}
            onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
          >
            {filteredOptions.length === 0 ? (
              <div className="flex h-full min-h-28 items-center justify-center px-4 text-center text-sm text-gray-500 dark:text-gray-400">
                No results for this search.
              </div>
            ) : (
              <div style={{ height: `${totalHeight}px`, position: 'relative' }}>
                <div style={{ transform: `translateY(${offsetY}px)` }}>
                  {visibleOptions.map((option, visibleIndex) => {
                    const isSelected = option.id === value;
                    const actualIndex = startIndex + visibleIndex;
                    const isHighlighted = actualIndex === highlightedIndex;

                    return (
                      <button
                        key={option.id}
                        type="button"
                        title={option.label}
                        onMouseEnter={() => setHighlightedIndex(actualIndex)}
                        onClick={() => selectOption(option)}
                        className={`flex h-12 w-full items-center px-4 text-left text-sm transition-colors ${
                          isSelected
                            ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                            : isHighlighted
                              ? 'bg-gray-100 text-gray-900 dark:bg-gray-700/70 dark:text-white'
                              : 'text-gray-700 hover:bg-gray-50 dark:text-gray-200 dark:hover:bg-gray-700/60'
                        }`}
                      >
                        <span className="truncate">{option.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-gray-100 px-3 py-2 dark:border-gray-700">
            <span className="text-xs text-gray-400 dark:text-gray-500">{filteredOptions.length} result{filteredOptions.length > 1 ? 's' : ''}</span>
            <button
              type="button"
              onClick={() => {
                selectOption(null);
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-gray-200"
            >
              <X className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>
        </div>
      )}
    </div>
  );
});

const AffairsAndMissionsModal = React.memo(function AffairsAndMissionsModal({
  timerName,
  affairsList,
  missionsList,
  selectedAffairId,
  selectedMissionId,
  onAffairChange,
  onMissionChange,
  onClose,
}: AffairsAndMissionsModalProps) {
  const [openPicker, setOpenPicker] = useState<'affair' | 'mission' | null>(null);

  const affairOptions: PickerOption[] = [
    ...affairsList.map(affair => {
      const label = affair.code ? `${affair.code} - ${affair.name}` : affair.name;
      return {
        id: String(affair.id),
        value: affair.id,
        label,
        searchText: `${affair.code ?? ''} ${affair.name}`.toLowerCase(),
      };
    }),
  ];

  const missionOptions: PickerOption[] = [
    ...missionsList.map(mission => ({
      id: String(mission.id),
      value: mission.id,
      label: mission.label,
      searchText: mission.label.toLowerCase(),
    })),
  ];

  const close = useCallback(() => {
    const activeElement = document.activeElement;
    if (activeElement instanceof HTMLElement) {
      activeElement.blur();
    }
    setOpenPicker(null);
    onClose();
  }, [onClose]);

  const handleModalKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      if (openPicker !== null) {
        setOpenPicker(null);
      } else {
        close();
      }
    }
  }, [openPicker, close]);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center animate-in fade-in-0 duration-150"
      onKeyDown={handleModalKeyDown}
      onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}
    >
      <div className="absolute inset-0 bg-black/30 backdrop-blur-[2px] pointer-events-none" />
      <div
        className="relative w-[26rem] max-w-[calc(100vw-2rem)] rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl animate-in zoom-in-95 duration-150 dark:border-gray-700 dark:bg-gray-800"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between">
          <h3 className="text-base font-semibold text-gray-800 dark:text-white flex items-center gap-2">
            <BriefcaseBusiness className="w-4 h-4 text-indigo-500" />
            Affair and mission
            {timerName && <span className="text-gray-400 dark:text-gray-500 font-normal truncate max-w-28" title={timerName}>- {timerName}</span>}
          </h3>
          <button onClick={close} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors text-lg leading-none">✕</button>
        </div>

        <div className="space-y-4">
          <VirtualSearchSelect
            label="Affair"
            placeholder="Choose an affair"
            value={selectedAffairId}
            options={affairOptions}
            onChange={onAffairChange}
            autoFocus
            isOpen={openPicker === 'affair'}
            onOpenChange={(isOpen) => setOpenPicker(isOpen ? 'affair' : null)}
            allowOpen
          />

          <VirtualSearchSelect
            label="Mission"
            placeholder="Choose a mission"
            value={selectedMissionId}
            options={missionOptions}
            onChange={onMissionChange}
            isOpen={openPicker === 'mission'}
            onOpenChange={(isOpen) => setOpenPicker(isOpen ? 'mission' : null)}
            allowOpen
          />
        </div>

        <div className="mt-6 flex">
          <button
            onClick={close}
            className="rounded-xl w-full bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
          >
            Confirm
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
});

function SortableTimer({
  timer,
  onToggle,
  onToggleChecking,
  onReset,
  onDelete,
  onNameChange,
  onHourChange,
  onMinuteChange,
  onSecondChange,
  onGoalChange,
  formatTime,
  onRender,
  showMilliseconds,
  showDecimalTime,
  showGoals,
  isCheckingMode,
  showAffairsAndMissions,
  affairBackground,
  affairsList,
  missionsList,
  onAffairChange,
  onMissionChange,
  shouldAutoFocusName,
  onNameFocusHandled,
}: SortableTimerProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: timer.id });
  const [isHovered, setIsHovered] = useState(false);
  const [isHourEditing, setIsHourEditing] = useState(false);
  const [isMinuteEditing, setIsMinuteEditing] = useState(false);
  const [isSecondEditing, setIsSecondEditing] = useState(false);
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [showAffairsAndMissionsModal, setShowAffairsAndMissionsModal] = useState(false);
  const [goalInitial, setGoalInitial] = useState({ hours: 0, minutes: 0, seconds: 0 });
  const hasNotifiedRef = useRef(false);
  const onGoalChangeRef = useRef(onGoalChange);
  useEffect(() => { onGoalChangeRef.current = onGoalChange; }, [onGoalChange]);

  // When running, displayTime updates every frame via local rAF.
  // When stopped, effectiveTime falls back directly to timer.time (no setState needed).
  const [displayTime, setDisplayTime] = useState(0);
  useEffect(() => {
    if (!timer.isRunning || !timer.startTime) return;
    const baseTime = timer.time;
    const startTime = timer.startTime;
    let rafId: number;
    const tick = () => {
      setDisplayTime(baseTime + (Date.now() - startTime));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [timer.isRunning, timer.startTime, timer.time]);

  const effectiveTime = timer.isRunning ? displayTime : timer.time;

  const stableConfirm = useCallback((ms: number | null) => {
    onGoalChangeRef.current(timer.id, ms);
  }, [timer.id]);

  const stableClose = useCallback(() => {
    setShowGoalModal(false);
  }, []);

  const focusTimeInput = (unit: 'hour' | 'minute' | 'second') => {
    setTimeout(() => {
      document.getElementById(`${unit}-${timer.id}`)?.focus();
    });
  };

  const parseInputValue = (value: string, fallbackValue: string) => {
    const parsedValue = Number.parseInt(value, 10);
    if (!Number.isNaN(parsedValue)) {
      return parsedValue;
    }
    const parsedFallback = Number.parseInt(fallbackValue, 10);
    return Number.isNaN(parsedFallback) ? 0 : parsedFallback;
  };

  const commitHourInput = (input: HTMLInputElement) => {
    onHourChange(timer.id, parseInputValue(input.value, input.defaultValue), Number.parseInt(input.defaultValue, 10));
  };

  const commitMinuteInput = (input: HTMLInputElement) => {
    onMinuteChange(timer.id, parseInputValue(input.value, input.defaultValue), Number.parseInt(input.defaultValue, 10));
  };

  const commitSecondInput = (input: HTMLInputElement) => {
    onSecondChange(timer.id, parseInputValue(input.value, input.defaultValue), Number.parseInt(input.defaultValue, 10));
  };

  const style = {
    backgroundColor: affairBackground,
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  useEffect(() => {
    if (onRender) {
      setTimeout(() => {
        onRender();
      }, 300);
    }
  }, []);

  const formatGoalDisplay = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000);
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    if (h > 0) return `${h}h ${m.toString().padStart(2, '0')}m ${s.toString().padStart(2, '0')}s`;
    if (m > 0) return `${m}m ${s.toString().padStart(2, '0')}s`;
    return `${s}s`;
  };

  useEffect(() => {
    if (!timer.goalTime) return;
    // Compute live time fresh from props to avoid triggering on stale displayTime
    // (e.g. right after a reset + restart, displayTime may still hold the old value)
    const liveTime = timer.isRunning && timer.startTime
      ? timer.time + (Date.now() - timer.startTime)
      : timer.time;
    if (liveTime >= timer.goalTime && !hasNotifiedRef.current) {
      hasNotifiedRef.current = true;
      if (Notification.permission === 'granted') {
        new Notification(`🎯 Goal reached: ${timer.name}`, {
          body: `The timer has reached its goal of ${formatGoalDisplay(timer.goalTime)}.`,
        });
      }
    }
    if (liveTime < timer.goalTime) {
      hasNotifiedRef.current = false;
    }
  }, [effectiveTime, timer.goalTime, timer.name, timer.isRunning, timer.startTime, timer.time]);

  const openGoalModal = () => {
    if (timer.goalTime) {
      const totalSeconds = Math.floor(timer.goalTime / 1000);
      setGoalInitial({
        hours: Math.floor(totalSeconds / 3600),
        minutes: Math.floor((totalSeconds % 3600) / 60),
        seconds: totalSeconds % 60,
      });
    } else {
      setGoalInitial({ hours: 0, minutes: 0, seconds: 0 });
    }
    setShowGoalModal(true);
  };

  const goalProgressRaw = timer.goalTime ? (effectiveTime / timer.goalTime) * 100 : 0;
  const goalProgress = Math.min(100, goalProgressRaw);
  const goalReached = timer.goalTime ? effectiveTime >= timer.goalTime : false;
  const selectedAffairId = timer.affairId == null ? '' : String(timer.affairId);
  const selectedMissionId = timer.missionId == null ? '' : String(timer.missionId);

  const convertToDecimalTime = ({ hour, minutes }: { hour: number; minutes: number }) => {
    if (typeof hour !== 'number' || typeof minutes !== 'number') {
      throw new Error('Les propriétés hour et minutes doivent être des nombres.');
    }

    let decimalTime = hour + minutes / 60;
    decimalTime = Math.round(decimalTime * 20) / 20;

    return decimalTime;
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`relative overflow-hidden bg-white dark:bg-gray-800 rounded-lg shadow-md flex flex-col ${timer.isChecked ? 'ring-2 ring-green-300 dark:ring-green-700 bg-green-50/50 dark:bg-green-900/20' : ''} ${!timer.hasBeenRendered ? 'animate-in fade-in-0 duration-300 zoom-in' : ''}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="p-4 sm:p-6">
        <div className="flex items-center gap-1 mb-10">
          {isCheckingMode && (
            <div className={`shrink-0 overflow-hidden transition-all duration-200 ease-out ${isHovered || timer.isChecked ? 'w-7 opacity-100' : 'w-0 opacity-0 -ml-2'}`}>
              <label className="flex items-center cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={timer.isChecked}
                  onChange={() => onToggleChecking(timer.id)}
                  className="peer sr-only"
                  aria-label={`Cocher le timer ${timer.name}`}
                  title='Check timer'
                />
                <span className="flex h-5 w-5 items-center justify-center rounded-md border-2 border-gray-300 bg-white text-transparent shadow-sm transition-all duration-200 ease-out peer-hover:scale-105 peer-checked:border-indigo-500 peer-checked:bg-indigo-500 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-400 peer-focus-visible:ring-offset-1 peer-focus-visible:ring-offset-white dark:border-gray-600 dark:bg-gray-700 dark:peer-checked:border-indigo-500 dark:peer-checked:bg-indigo-500 dark:peer-focus-visible:ring-indigo-500 dark:peer-focus-visible:ring-offset-gray-800">
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                </span>
              </label>
            </div>
          )}
          <div
            {...attributes}
            {...listeners}
            className="cursor-grab active:cursor-grabbing p-1"
            title="Drag timer"
          >
            <GripVertical className="w-5 h-5 text-gray-400 dark:text-gray-500" />
          </div>
          <TimerNameInput
            id={`name-${timer.id}`}
            type="text"
            timer={timer}
            onNameChange={onNameChange}
            title={timer.name}
            autoFocus={shouldAutoFocusName}
            onFocus={(e) => {
              e.target.select();
              if (shouldAutoFocusName) {
                onNameFocusHandled?.();
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Tab') {
                e.preventDefault();
                if (e.shiftKey) {
                  setIsHourEditing(false);
                  setIsMinuteEditing(false);
                  setIsSecondEditing(true);
                  focusTimeInput('second');
                  return;
                }
                setIsHourEditing(true);
                setIsMinuteEditing(false);
                setIsSecondEditing(false);
                focusTimeInput('hour');
              }
            }}
            className={`flex-1 text-lg font-semibold bg-transparent border-b border-gray-200 dark:border-gray-700 focus:border-indigo-600 dark:focus:border-indigo-500 focus:outline-none pb-1 dark:text-white ${timer.isChecked ? 'line-through opacity-70' : ''}`}
          />
        </div>
        <div className="flex flex-col h-20">
          <div className={`text-4xl font-mono text-center flex justify-center dark:text-white`}>
            <div onClick={() => { setIsHourEditing(true); setTimeout(() => document.getElementById('hour-' + timer.id)?.focus()) }} className={`${isHourEditing ? 'hidden' : 'block'}`}>
              {formatTime(effectiveTime).hours.toString().padStart(2, '0')}
            </div>
            {isHourEditing && (
              <input
                id={`hour-${timer.id}`}
                type="number"
                min={0}
                defaultValue={formatTime(effectiveTime).hours.toString().padStart(2, '0')}
                onFocus={(e) => e.target.select()}
                onKeyDown={(e) => {
                  if (e.key === 'Tab') {
                    e.preventDefault();
                    commitHourInput(e.currentTarget);
                    if (e.shiftKey) {
                      setIsHourEditing(false);
                      setIsMinuteEditing(false);
                      setIsSecondEditing(false);
                      document.getElementById(`name-${timer.id}`)?.focus();
                      return;
                    }
                    setIsHourEditing(false);
                    setIsMinuteEditing(true);
                    setIsSecondEditing(false);
                    focusTimeInput('minute');
                  }
                }}
                onBlur={(e) => { commitHourInput(e.currentTarget); setIsHourEditing(false); }}
                style={{ width: `${Math.max(2, formatTime(effectiveTime).hours.toString().length)}ch` }}
                className={`text-4xl font-mono text-center border-b dark:border-gray-700 focus:border-indigo-600 dark:focus:border-indigo-500 focus:outline-none bg-transparent dark:text-white`}
              />
            )}
            :
            <div onClick={() => { setIsMinuteEditing(true); setTimeout(() => document.getElementById('minute-' + timer.id)?.focus()) }} className={`${isMinuteEditing ? 'hidden' : 'block'}`}>
              {(formatTime(effectiveTime).minutes % 60).toString().padStart(2, '0')}
            </div>
            {isMinuteEditing && (
              <input
                type="number"
                id={`minute-${timer.id}`}
                max={59}
                min={0}
                defaultValue={(formatTime(effectiveTime).minutes % 60).toString().padStart(2, '0')}
                onFocus={(e) => e.target.select()}
                onKeyDown={(e) => {
                  if (e.key === 'Tab') {
                    e.preventDefault();
                    commitMinuteInput(e.currentTarget);
                    if (e.shiftKey) {
                      setIsHourEditing(true);
                      setIsMinuteEditing(false);
                      setIsSecondEditing(false);
                      focusTimeInput('hour');
                      return;
                    }
                    setIsHourEditing(false);
                    setIsMinuteEditing(false);
                    setIsSecondEditing(true);
                    focusTimeInput('second');
                  }
                }}
                onBlur={(e) => { commitMinuteInput(e.currentTarget); setIsMinuteEditing(false); }}
                className={`text-4xl font-mono text-center border-b dark:border-gray-700 focus:border-indigo-600 dark:focus:border-indigo-500 focus:outline-none w-[2ch] bg-transparent dark:text-white`}
              />
            )}
            :
            <div onClick={() => { setIsSecondEditing(true); setTimeout(() => document.getElementById('second-' + timer.id)?.focus()) }} className={`${isSecondEditing ? 'hidden' : 'block'}`}>
              {(formatTime(effectiveTime).seconds % 60).toString().padStart(2, '0')}
            </div>
            {isSecondEditing && (
              <input
                type="number"
                id={`second-${timer.id}`}
                max={59}
                min={0}
                defaultValue={(formatTime(effectiveTime).seconds % 60).toString().padStart(2, '0')}
                onFocus={(e) => e.target.select()}
                onKeyDown={(e) => {
                  if (e.key === 'Tab' && e.shiftKey) {
                    e.preventDefault();
                    commitSecondInput(e.currentTarget);
                    setIsHourEditing(false);
                    setIsMinuteEditing(true);
                    setIsSecondEditing(false);
                    focusTimeInput('minute');
                  }
                }}
                onBlur={(e) => { commitSecondInput(e.currentTarget); setIsSecondEditing(false); }}
                className={`text-4xl font-mono text-center border-b dark:border-gray-700 focus:border-indigo-600 dark:focus:border-indigo-500 focus:outline-none w-[2ch] bg-transparent dark:text-white`}
              />
            )}
            {showMilliseconds && (
              <>
                :
                <div>
                  {formatTime(effectiveTime).milliseconds.toString().padStart(3, '0')}
                </div>
              </>
            )}
          </div>
          {showDecimalTime && (
            <div className="top-0 right-0 text-xl font-mono text-center flex justify-center dark:text-white">
              <div>
                {convertToDecimalTime({ hour: formatTime(effectiveTime).hours, minutes: formatTime(effectiveTime).minutes % 60 }) + 'h'}
              </div>
            </div>
          )}
        </div>
        <div className="flex justify-between">
          <button
            onClick={() => onToggle(timer.id)}
            onKeyDown={(e) => {
              if (e.key === 'Tab' && e.shiftKey) {
                e.preventDefault();
                setIsHourEditing(false);
                setIsMinuteEditing(false);
                setIsSecondEditing(true);
                focusTimeInput('second');
              }
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${timer.isRunning
              ? 'bg-red-100 dark:bg-red-900/50 text-red-600 dark:text-red-400 hover:bg-red-200 dark:hover:bg-red-900/70'
              : 'bg-green-100 dark:bg-green-900/50 text-green-600 dark:text-green-400 hover:bg-green-200 dark:hover:bg-green-900/70'
              }`}
          >
            {timer.isRunning ? (
              <>
                <Pause className="w-4 h-4" />
                Pause
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                Start
              </>
            )}
          </button>
          <div className="flex gap-2">
            {showGoals && (
              <>
                <button
                  onClick={openGoalModal}
                  className={`p-2 rounded-lg transition-colors ${timer.goalTime
                    ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30 hover:bg-indigo-100 dark:hover:bg-indigo-900/50'
                    : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
                    }`}
                  title={timer.goalTime ? `Goal: ${formatGoalDisplay(timer.goalTime)}` : 'Set a time goal'}
                >
                  <Goal className="w-5 h-5" />
                </button>
                {showGoalModal && (
                  <GoalModal
                    timerName={timer.name}
                    initialHours={goalInitial.hours}
                    initialMinutes={goalInitial.minutes}
                    initialSeconds={goalInitial.seconds}
                    hasExistingGoal={!!timer.goalTime}
                    onConfirm={stableConfirm}
                    onClose={stableClose}
                  />
                )}
              </>
            )}
            {showAffairsAndMissions && (
              <>
                <button
                  onClick={() => setShowAffairsAndMissionsModal(true)}
                  className={`p-2 rounded-lg transition-colors ${
                    timer.affairId != null && timer.missionId != null
                      ? 'text-green-600 dark:text-green-400 hover:bg-gray-100 dark:hover:bg-gray-700'
                      : timer.affairId != null || timer.missionId != null
                        ? 'text-indigo-600 dark:text-indigo-400 hover:bg-gray-100 dark:hover:bg-gray-700'
                        : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
                  }`}
                  title="Set affair and mission"
                >
                  <BriefcaseBusiness className="w-5 h-5" />
                </button>
                {showAffairsAndMissionsModal && (
                  <AffairsAndMissionsModal
                    timerName={timer.name}
                    affairsList={affairsList}
                    missionsList={missionsList}
                    selectedAffairId={selectedAffairId}
                    selectedMissionId={selectedMissionId}
                    onAffairChange={(affairId) => onAffairChange(timer.id, affairId)}
                    onMissionChange={(missionId) => onMissionChange(timer.id, missionId)}
                    onClose={() => setShowAffairsAndMissionsModal(false)}
                  />
                )}
              </>
            )}
            <LongPressActionButton
              onHoldComplete={() => onReset(timer.id)}
              className="p-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              progressClassName="bg-gray-200 dark:bg-gray-600"
              title="Hold for 1.5 seconds to reset timer"
              ariaLabel={`Hold for 1.5 seconds to reset ${timer.name || 'timer'}`}
            >
              <RefreshCw className="w-5 h-5" />
            </LongPressActionButton>
            <LongPressActionButton
              onHoldComplete={() => {
                const element = document.getElementById(`timer-${timer.id}`);
                if (element) {
                  element.classList.add('animate-out', 'fade-out-0', 'zoom-out', 'duration-300');
                  setTimeout(() => onDelete(timer.id), 300);
                } else {
                  onDelete(timer.id);
                }
              }}
              className="p-2 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 rounded-lg transition-colors"
              progressClassName="bg-red-200 dark:bg-red-800/80"
              title="Hold for 1.5 seconds to delete timer"
              ariaLabel={`Hold for 1.5 seconds to delete ${timer.name || 'timer'}`}
            >
              <Trash2 className="w-5 h-5" />
            </LongPressActionButton>
          </div>
        </div>
      </div>

      {showGoals && timer.goalTime && (
        <div className="group relative -mt-1.5 h-1.5 hover:h-9 overflow-hidden bg-gray-200 dark:bg-gray-700 transition-[height] duration-200 ease-out cursor-default">
          <div
            className={`absolute inset-0 ${goalReached ? 'bg-green-400 dark:bg-green-500' : 'bg-indigo-400 dark:bg-indigo-500'}`}
            style={{ transform: `scaleX(${goalProgress / 100})`, transformOrigin: 'left', willChange: 'transform' }}
          />
          <div className="absolute inset-x-0 top-0 h-2 bg-gradient-to-b from-black/25 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none" />
          <div className="relative flex items-center justify-between h-full px-3 opacity-0 group-hover:opacity-100 transition-opacity duration-150 delay-75 pointer-events-none">
            {goalReached ? (
              <>
                {/* Left: goal reached message */}
                <span className="text-xs font-semibold text-white drop-shadow-sm relative">
                  {(() => {
                    const totalSec = Math.floor(timer.goalTime / 1000);
                    const h = Math.floor(totalSec / 3600);
                    const m = Math.floor((totalSec % 3600) / 60);
                    const s = totalSec % 60;
                    const label = h > 0 && m > 0 ? `${h}h${m}min` : h > 0 ? `${h}h` : m > 0 && s > 0 ? `${m}min${s}s` : m > 0 ? `${m}min` : `${s}s`;
                    return `🎯 The goal of ${label} has been reached!`;
                  })()}
                </span>
                {/* Right: percentage */}
                <span className="text-xs font-semibold text-white drop-shadow-sm relative">{Math.round(goalProgressRaw)}%</span>
              </>
            ) : (
              <>
                {/* Center: percentage (absolute so it's always truly centered) */}
                <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold text-white drop-shadow-sm">{Math.round(goalProgressRaw)}%</span>
                {/* Left: goal */}
                <span className="text-xs font-semibold text-white drop-shadow-sm relative">
                  {(() => {
                    const totalSec = Math.floor(timer.goalTime / 1000);
                    const h = Math.floor(totalSec / 3600);
                    const m = Math.floor((totalSec % 3600) / 60);
                    const s = totalSec % 60;
                    if (h > 0 && m > 0) return `Goal : ${h}h${m}min`;
                    if (h > 0) return `Goal : ${h}h`;
                    if (m > 0 && s > 0) return `Goal : ${m}min${s}s`;
                    if (m > 0) return `Goal : ${m}min`;
                    return `Goal : ${s}s`;
                  })()}
                </span>
                {/* Right: remaining */}
                <span className="text-xs font-semibold text-white drop-shadow-sm relative">
                  {(() => {
                    const diffMs = timer.goalTime - effectiveTime;
                    const totalSec = Math.floor(diffMs / 1000);
                    const h = Math.floor(totalSec / 3600);
                    const m = Math.floor((totalSec % 3600) / 60);
                    const s = totalSec % 60;
                    if (h > 0 && m > 0) return `-${h}h${m}min`;
                    if (h > 0) return `-${h}h`;
                    if (m > 0 && s > 0) return `-${m}min${s}s`;
                    if (m > 0) return `-${m}min`;
                    return `-${s}s`;
                  })()}
                </span>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default React.memo(SortableTimer, (prev, next) =>
  prev.timer.id === next.timer.id &&
  prev.timer.isRunning === next.timer.isRunning &&
  prev.timer.startTime === next.timer.startTime &&
  prev.timer.time === next.timer.time &&
  prev.timer.name === next.timer.name &&
  prev.timer.isChecked === next.timer.isChecked &&
  prev.timer.goalTime === next.timer.goalTime &&
  prev.timer.affairId === next.timer.affairId &&
  prev.timer.missionId === next.timer.missionId &&
  prev.timer.hasBeenRendered === next.timer.hasBeenRendered &&
  prev.showMilliseconds === next.showMilliseconds &&
  prev.showDecimalTime === next.showDecimalTime &&
  prev.showGoals === next.showGoals &&
  prev.isCheckingMode === next.isCheckingMode &&
  prev.showAffairsAndMissions === next.showAffairsAndMissions &&
  prev.affairBackground === next.affairBackground &&
  prev.affairsList === next.affairsList &&
  prev.missionsList === next.missionsList &&
  prev.shouldAutoFocusName === next.shouldAutoFocusName
);
