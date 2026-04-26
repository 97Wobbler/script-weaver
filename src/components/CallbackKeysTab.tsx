import React, { useMemo, useState } from "react";
import { useEditorStore } from "../store/editorStore";
import {
  filterCallbackKeyInventory,
  inventoryCallbackKeys,
  type CallbackKeyFilterOptions,
  type CallbackKeyInventoryItem,
  type CallbackKeyInventoryType,
} from "../utils/callbackKeys";

interface CallbackKeysTabProps {
  showToast: (message: string, type: "success" | "info" | "warning") => void;
}

interface EditingState {
  rowKey: string;
  originalKey: string;
  nextKey: string;
}

const callbackKeyTypes: Array<CallbackKeyInventoryType | "all"> = [
  "all",
  "event",
  "dialogue.onShow",
  "dialogue.onTrySkip",
  "choice.onSelected",
  "onEnter",
  "onExit",
  "condition.callback",
  "condition.defaultCallback",
];

const getUsageText = (item: CallbackKeyInventoryItem): string =>
  item.usages
    .map((usage) =>
      [usage.nodeKey, usage.field, usage.relatedNodeKey]
        .filter(Boolean)
        .join(" / ")
    )
    .join(", ");

export default function CallbackKeysTab({ showToast }: CallbackKeysTabProps) {
  const nodes = useEditorStore((state) => state.nodes);
  const renameCallbackKey = useEditorStore((state) => state.renameCallbackKey);
  const [filters, setFilters] = useState<CallbackKeyFilterOptions>({
    searchTerm: "",
    type: "all",
  });
  const [editing, setEditing] = useState<EditingState | null>(null);

  const inventory = useMemo(() => inventoryCallbackKeys(nodes), [nodes]);
  const filteredInventory = useMemo(
    () => filterCallbackKeyInventory(inventory, filters),
    [filters, inventory]
  );

  const stats = {
    total: inventory.length,
    visible: filteredInventory.length,
    event: inventory.filter((item) => item.type === "event").length,
    inline: inventory.filter(
      (item) =>
        item.type === "dialogue.onShow" || item.type === "choice.onSelected"
    ).length,
    derived: inventory.filter(
      (item) =>
        item.type === "dialogue.onTrySkip" ||
        item.type === "onEnter" ||
        item.type === "onExit"
    ).length,
  };

  const startEditing = (rowKey: string, key: string) => {
    setEditing({ rowKey, originalKey: key, nextKey: key });
  };

  const saveEditing = () => {
    if (!editing) return;

    const result = renameCallbackKey(editing.originalKey, editing.nextKey);
    if (!result.success) {
      showToast(result.message || "콜백 키 변경에 실패했습니다.", "warning");
      return;
    }

    setEditing(null);
    showToast(result.message || "콜백 키가 변경되었습니다.", "success");
  };

  const blockDelete = (item: CallbackKeyInventoryItem) => {
    showToast(
      `${item.key} 키는 ${item.usages.length}곳에서 사용 중이어서 삭제할 수 없습니다.`,
      "warning"
    );
  };

  return (
    <div className="h-full flex flex-col bg-white">
      <div className="flex-1 overflow-hidden">
        <div className="h-full p-6 pb-16">
          <div className="mb-4 space-y-2">
            <div className="flex items-center space-x-4 text-sm text-gray-600">
              <span>전체: {stats.total}</span>
              <span>표시: {stats.visible}</span>
              <span>이벤트: {stats.event}</span>
              <span>인라인: {stats.inline}</span>
              <span>파생: {stats.derived}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={filters.searchTerm}
                onChange={(event) =>
                  setFilters((prev) => ({
                    ...prev,
                    searchTerm: event.target.value,
                  }))
                }
                className="w-72 px-3 py-2 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="키, 타입, 사용 위치 검색"
                aria-label="콜백 키 검색"
              />
              <select
                value={filters.type}
                onChange={(event) =>
                  setFilters((prev) => ({
                    ...prev,
                    type: event.target.value as CallbackKeyFilterOptions["type"],
                  }))
                }
                className="px-3 py-2 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                aria-label="콜백 키 타입 필터"
              >
                {callbackKeyTypes.map((type) => (
                  <option key={type} value={type}>
                    {type === "all" ? "모든 타입" : type}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg overflow-hidden flex flex-col h-full">
            <div className="bg-gray-50 border-b border-gray-200">
              <table className="min-w-full">
                <thead>
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      키
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      타입
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      사용 위치
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      작업
                    </th>
                  </tr>
                </thead>
              </table>
            </div>

            <div className="flex-1 overflow-y-auto">
              {inventory.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <p>콜백 키가 없습니다.</p>
                  <p className="text-sm">이벤트나 콜백 연결을 추가하면 목록에 표시됩니다.</p>
                </div>
              ) : filteredInventory.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <p>조건에 맞는 콜백 키가 없습니다.</p>
                </div>
              ) : (
                <table className="min-w-full divide-y divide-gray-200">
                  <tbody className="bg-white divide-y divide-gray-200">
                    {filteredInventory.map((item) => {
                      const rowKey = `${item.key}:${item.type}`;
                      const isEditing = editing?.rowKey === rowKey;

                      return (
                        <tr key={rowKey} className="hover:bg-gray-50">
                          <td className="px-4 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                            {isEditing ? (
                              <input
                                type="text"
                                value={editing.nextKey}
                                onChange={(event) =>
                                  setEditing((prev) =>
                                    prev
                                      ? { ...prev, nextKey: event.target.value }
                                      : prev
                                  )
                                }
                                className="w-64 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                                aria-label={`${item.key} 새 콜백 키`}
                              />
                            ) : (
                              <div>{item.key}</div>
                            )}
                            {item.description && (
                              <div className="mt-1 text-xs font-normal text-gray-500">
                                {item.description}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-700">
                            {item.type}
                          </td>
                          <td className="px-4 py-4 text-sm text-gray-700">
                            <div className="max-w-2xl whitespace-pre-wrap">
                              {getUsageText(item)}
                            </div>
                            <div className="mt-1 text-xs text-gray-500">
                              사용 {item.usages.length}곳
                            </div>
                          </td>
                          <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">
                            {isEditing ? (
                              <div className="flex space-x-2">
                                <button
                                  type="button"
                                  onClick={saveEditing}
                                  className="text-green-600 hover:text-green-900 text-xs"
                                >
                                  저장
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditing(null)}
                                  className="text-gray-600 hover:text-gray-900 text-xs"
                                >
                                  취소
                                </button>
                              </div>
                            ) : (
                              <div className="flex space-x-2">
                                <button
                                  type="button"
                                  onClick={() => startEditing(rowKey, item.key)}
                                  className="text-blue-600 hover:text-blue-900 text-xs"
                                >
                                  이름 변경
                                </button>
                                <button
                                  type="button"
                                  onClick={() => blockDelete(item)}
                                  className="text-red-600 hover:text-red-900 text-xs"
                                >
                                  삭제
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
