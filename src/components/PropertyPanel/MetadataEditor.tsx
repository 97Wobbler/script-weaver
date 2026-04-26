import { useEffect, useMemo, useState } from "react";
import type { DialogueMetadataEntry } from "../../types/dialogue";

interface MetadataEditorProps {
  metadata?: DialogueMetadataEntry[];
  onChange: (metadata: DialogueMetadataEntry[] | undefined) => void;
}

interface MetadataEntryEditorProps {
  entry: DialogueMetadataEntry;
  index: number;
  onUpdate: (index: number, entry: DialogueMetadataEntry) => void;
  onRemove: (index: number) => void;
}

const createDefaultMetadataEntry = (metadata: DialogueMetadataEntry[]): DialogueMetadataEntry => {
  const existingKeys = new Set(metadata.map((entry) => entry.key));
  let key = "new_cue";
  let suffix = 2;

  while (existingKeys.has(key)) {
    key = `new_cue_${suffix}`;
    suffix += 1;
  }

  return { type: "emotion", key };
};

const stringifyParams = (params: DialogueMetadataEntry["params"]): string => {
  if (!params || Object.keys(params).length === 0) {
    return "";
  }

  return JSON.stringify(params, null, 2);
};

const parseParams = (value: string): Record<string, unknown> | undefined => {
  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }

  const parsed = JSON.parse(trimmed);
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("params must be a JSON object");
  }

  return parsed as Record<string, unknown>;
};

function MetadataEntryEditor({ entry, index, onUpdate, onRemove }: MetadataEntryEditorProps) {
  const [typeDraft, setTypeDraft] = useState(entry.type);
  const [keyDraft, setKeyDraft] = useState(entry.key);
  const [paramsDraft, setParamsDraft] = useState(stringifyParams(entry.params));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTypeDraft(entry.type);
    setKeyDraft(entry.key);
    setParamsDraft(stringifyParams(entry.params));
    setError(null);
  }, [entry]);

  const commitTextFields = () => {
    const type = typeDraft.trim();
    const key = keyDraft.trim();

    if (!type || !key) {
      setError("type과 key는 비워둘 수 없습니다.");
      return;
    }

    setError(null);
    onUpdate(index, { ...entry, type, key });
  };

  const commitParams = () => {
    try {
      const params = parseParams(paramsDraft);
      setError(null);
      onUpdate(index, { ...entry, params });
    } catch {
      setError("params는 JSON 객체여야 합니다.");
    }
  };

  return (
    <div className="p-3 border border-gray-200 rounded-md bg-gray-50 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-gray-700">메타데이터 {index + 1}</span>
        <button
          type="button"
          onClick={() => onRemove(index)}
          className="px-2 py-1 text-xs bg-red-50 text-red-600 border border-red-200 rounded hover:bg-red-100"
        >
          삭제
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-xs text-gray-600 mb-1" htmlFor={`metadata-type-${index}`}>
            type
          </label>
          <input
            id={`metadata-type-${index}`}
            type="text"
            value={typeDraft}
            onChange={(event) => setTypeDraft(event.target.value)}
            onBlur={commitTextFields}
            placeholder="emotion"
            className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-600 mb-1" htmlFor={`metadata-key-${index}`}>
            key
          </label>
          <input
            id={`metadata-key-${index}`}
            type="text"
            value={keyDraft}
            onChange={(event) => setKeyDraft(event.target.value)}
            onBlur={commitTextFields}
            placeholder="happy"
            className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs text-gray-600 mb-1" htmlFor={`metadata-params-${index}`}>
          params JSON
        </label>
        <textarea
          id={`metadata-params-${index}`}
          value={paramsDraft}
          onChange={(event) => setParamsDraft(event.target.value)}
          onBlur={commitParams}
          placeholder={'{"intensity": 0.8}'}
          rows={3}
          className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono resize-none"
        />
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

export default function MetadataEditor({ metadata, onChange }: MetadataEditorProps) {
  const entries = useMemo(() => metadata || [], [metadata]);

  const updateEntries = (nextEntries: DialogueMetadataEntry[]) => {
    onChange(nextEntries.length > 0 ? nextEntries : undefined);
  };

  const handleAdd = () => {
    updateEntries([...entries, createDefaultMetadataEntry(entries)]);
  };

  const handleUpdate = (index: number, entry: DialogueMetadataEntry) => {
    updateEntries(entries.map((current, currentIndex) => (currentIndex === index ? entry : current)));
  };

  const handleRemove = (index: number) => {
    updateEntries(entries.filter((_, currentIndex) => currentIndex !== index));
  };

  return (
    <div className="space-y-2 pt-4 border-t border-gray-200">
      <div className="flex items-center justify-between">
        <h4 className="text-md font-medium text-gray-900">메타데이터</h4>
        <button
          type="button"
          onClick={handleAdd}
          className="px-3 py-1 text-sm bg-gray-50 text-gray-700 border border-gray-300 rounded-md hover:bg-gray-100 transition-colors"
        >
          + 추가
        </button>
      </div>

      {entries.length === 0 ? (
        <p className="text-xs text-gray-500">등록된 메타데이터가 없습니다.</p>
      ) : (
        <div className="space-y-2">
          {entries.map((entry, index) => (
            <MetadataEntryEditor
              key={index}
              entry={entry}
              index={index}
              onUpdate={handleUpdate}
              onRemove={handleRemove}
            />
          ))}
        </div>
      )}
    </div>
  );
}
