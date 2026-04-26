import type { OnShowChip } from "../types/dialogue";

export type LegacyOnShowChip = OnShowChip;
export type OnShowValue = OnShowChip | OnShowChip[] | null | undefined;

export const normalizeOnShowChips = (onShow: OnShowValue): OnShowChip[] => {
  const chips = Array.isArray(onShow) ? onShow : onShow ? [onShow] : [];
  return chips.filter(
    (chip): chip is OnShowChip =>
      Boolean(chip) &&
      typeof chip.chipId === "string" &&
      typeof chip.eventKey === "string"
  );
};

export const toStoredOnShow = (chips: OnShowChip[]): OnShowChip[] | undefined =>
  chips.length > 0 ? chips : undefined;

export const createOnShowChip = (eventKey?: string): OnShowChip => {
  const timestamp = Date.now();
  return {
    chipId: `chip_${timestamp}_${Math.random().toString(36).slice(2, 8)}`,
    eventKey: eventKey || `event_${timestamp}`,
  };
};
