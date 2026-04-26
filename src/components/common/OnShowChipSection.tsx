import React from "react";
import type { OnShowChip } from "../../types/dialogue";
import { normalizeOnShowChips } from "../../utils/onShowChips";
import EventChip from "../EventChip";

interface OnShowChipSectionProps {
  onShow?: OnShowChip[];
  nodeKey?: string;
}

export default function OnShowChipSection({ onShow, nodeKey }: OnShowChipSectionProps) {
  const chips = normalizeOnShowChips(onShow);
  if (chips.length === 0) return null;
  return (
    <div className="mt-2 pt-2 border-t border-gray-200">
      <span className="text-xs text-gray-500 uppercase tracking-wide mb-1 block">onShow</span>
      <div className="flex flex-wrap gap-1">
        {chips.map((chip, index) => (
          <EventChip
            key={chip.chipId}
            chipId={chip.chipId}
            eventKey={chip.eventKey}
            sourceNodeKey={nodeKey}
            sourceOnShowIndex={index}
            onSelect={() => {}}
            onEdit={() => {}}
          />
        ))}
      </div>
    </div>
  );
}

