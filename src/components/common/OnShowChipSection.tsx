import React from "react";
import EventChip from "../EventChip";

interface OnShowChipSectionProps {
  onShow?: { chipId: string; eventKey: string };
}

export default function OnShowChipSection({ onShow }: OnShowChipSectionProps) {
  if (!onShow) return null;
  return (
    <div className="mt-2 pt-2 border-t border-gray-200">
      <span className="text-xs text-gray-500 uppercase tracking-wide mb-1 block">onShow</span>
      <EventChip
        chipId={onShow.chipId}
        eventKey={onShow.eventKey}
        onSelect={() => {}}
        onEdit={() => {}}
      />
    </div>
  );
}


