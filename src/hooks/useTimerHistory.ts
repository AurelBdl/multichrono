import { useState } from 'react';
import type { Timer } from '../components/SortableTimer';

export type TimerTemplate = Pick<Timer, 'name' | 'goalTime' | 'affairId' | 'missionId'>;

export function timerTemplate(timer: TimerTemplate): TimerTemplate {
  const { name, goalTime = null, affairId = null, missionId = null } = timer;
  return { name, goalTime, affairId, missionId };
}

export function sameTemplate(a: TimerTemplate, b: TimerTemplate) {
  return a.name === b.name && a.goalTime === b.goalTime &&
    a.affairId === b.affairId && a.missionId === b.missionId;
}

export function isTimerTemplate(value: unknown): value is TimerTemplate {
  if (!value || typeof value !== 'object') return false;
  const { name, goalTime, affairId, missionId } = value as TimerTemplate;
  const validId = (id: unknown) => id == null || typeof id === 'string' || typeof id === 'number';
  return typeof name === 'string' && (goalTime == null || Number.isFinite(goalTime)) &&
    validId(affairId) && validId(missionId);
}

type Data = { timers: Timer[]; favorites: TimerTemplate[] };
type Change = { before: Data; after: Data; at: number };
type History = {
  current: Data;
  past: Change[];
  future: Change[];
  editing?: string;
};

function sameTimers(a: Timer[], b: Timer[]) {
  return a === b || (a.length === b.length && a.every((timer, i) => {
    const other = b[i];
    return timer === other || (timer.id === other.id && sameTemplate(timer, other) &&
      timer.time === other.time && timer.isRunning === other.isRunning &&
      timer.startTime === other.startTime && timer.isChecked === other.isChecked &&
      String(timer.creationDate) === String(other.creationDate));
  }));
}

function travel(state: History, undo: boolean, now: number): History {
  const stack = undo ? state.past : state.future;
  const change = stack[stack.length - 1];
  if (!change) return state;
  const target = undo ? change.before : change.after;
  const source = undo ? change.after : change.before;
  const currentById = new Map(state.current.timers.map(t => [t.id, t]));
  const sourceById = new Map(source.timers.map(t => [t.id, t]));
  const timers = target.timers.map(timer => {
    const current = currentById.get(timer.id);
    const previous = sourceById.get(timer.id);
    const hasBeenRendered = current?.hasBeenRendered ?? false;
    if (!timer.isRunning) return { ...timer, hasBeenRendered };
    // Keep an uninterrupted clock ticking across edits, including manual time adjustments.
    if (current?.isRunning && previous?.isRunning && previous.startTime === timer.startTime) {
      return { ...timer, hasBeenRendered, startTime: current.startTime,
        time: current.time + timer.time - previous.time };
    }
    // A resumed clock must not count the time spent paused or deleted.
    return { ...timer, hasBeenRendered, startTime: now,
      time: timer.time + change.at - (timer.startTime ?? change.at) };
  });
  return {
    current: { timers, favorites: target.favorites },
    past: undo ? state.past.slice(0, -1) : [...state.past, change],
    future: undo ? [...state.future, change] : state.future.slice(0, -1),
  };
}

export function useTimerHistory(initialTimers: () => Timer[], initialFavorites: () => TimerTemplate[]) {
  const [history, setHistory] = useState<History>(() => ({
    current: { timers: initialTimers(), favorites: initialFavorites() },
    past: [], future: [],
  }));

  function commit(update: (data: Data) => Data, editing?: string) {
    const at = Date.now();
    setHistory(state => {
      const after = update(state.current);
      if (after.favorites === state.current.favorites && sameTimers(after.timers, state.current.timers)) {
        return state;
      }
      const merge = editing && editing === state.editing;
      const past = merge ? state.past.slice(0, -1) : state.past.slice(-99);
      const before = merge ? state.past[state.past.length - 1].before : state.current;
      if (merge && sameTimers(before.timers, after.timers)) {
        return { current: after, past, future: [] };
      }
      past.push({ before, after, at });
      return { current: after, past, future: [], editing };
    });
  }

  function move(undo: boolean) {
    const now = Date.now();
    setHistory(state => travel(state, undo, now));
  }

  return {
    ...history.current,
    setTimers: (update: (timers: Timer[]) => Timer[], editing?: string) =>
      commit(data => ({ ...data, timers: update(data.timers) }), editing),
    toggleFavorite: (template: TimerTemplate) => commit(data => {
      const remaining = data.favorites.filter(item => !sameTemplate(item, template));
      return { ...data, favorites: remaining.length < data.favorites.length
        ? remaining : [...data.favorites, template] };
    }),
    markRendered: (id: string) => setHistory(state => {
      const { timers } = state.current;
      if (!timers.some(t => t.id === id && !t.hasBeenRendered)) return state;
      return { ...state, current: { ...state.current,
        timers: timers.map(t => t.id === id ? { ...t, hasBeenRendered: true } : t) } };
    }),
    finishEditing: () => setHistory(state => state.editing ? { ...state, editing: undefined } : state),
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    undo: () => move(true),
    redo: () => move(false),
  };
}
