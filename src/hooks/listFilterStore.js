import { useSyncExternalStore } from "react";

// The list page on screen tells the empty state whether a filter is applied and
// how to clear it (published by useListFilters), so tables need no extra wiring.
const entries = [];
const listeners = new Set();
const emit = () => listeners.forEach((listener) => listener());
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const current = () => entries[entries.length - 1] || null;

export const publishListFilters = (entry) => {
  entries.push(entry);
  emit();
  return () => {
    entries.splice(entries.indexOf(entry), 1);
    emit();
  };
};

export const useListFilterState = () => useSyncExternalStore(subscribe, current);
