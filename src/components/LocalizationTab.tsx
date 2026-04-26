import React, { useState, useEffect } from "react";
import { useLocalizationStore } from "../store/localizationStore";
import { exportLocalizationCSV } from "../utils/importExport";

interface LocalizationTabProps {
  showToast: (message: string, type: "success" | "info" | "warning") => void;
}

interface EditableRow {
  key: string;
  text: string;
  isEditing: boolean;
  originalKey: string;
  originalText: string;
}

export type LocalizationKeyType = "all" | "speaker" | "text" | "choice" | "other";
export type LocalizationUsageFilter = "all" | "used" | "unused";
export type LocalizationEntry = [string, string];

export interface LocalizationFilterOptions {
  searchTerm: string;
  keyType: LocalizationKeyType;
  emptyOnly: boolean;
  usage: LocalizationUsageFilter;
}

export const getLocalizationKeyType = (key: string): Exclude<LocalizationKeyType, "all"> => {
  if (/(^|_)npc_\d+$/.test(key)) return "speaker";
  if (/(^|_)line_\d+$/.test(key)) return "text";
  if (/(^|_)choice_\d+$/.test(key)) return "choice";
  return "other";
};

export const filterLocalizationEntries = (
  entries: LocalizationEntry[],
  filters: LocalizationFilterOptions,
  getUsageCount: (key: string) => number = () => 0
): LocalizationEntry[] => {
  const query = filters.searchTerm.trim().toLowerCase();

  return entries.filter(([key, text]) => {
    const value = text || "";

    if (query && !key.toLowerCase().includes(query) && !value.toLowerCase().includes(query)) {
      return false;
    }

    if (filters.keyType !== "all" && getLocalizationKeyType(key) !== filters.keyType) {
      return false;
    }

    if (filters.emptyOnly && value.trim().length > 0) {
      return false;
    }

    const usageCount = getUsageCount(key);
    if (filters.usage === "used" && usageCount === 0) {
      return false;
    }
    if (filters.usage === "unused" && usageCount > 0) {
      return false;
    }

    return true;
  });
};

export const createBulkLocalizationPatch = (
  keys: string[],
  newText: string
): Record<string, string> => {
  return keys.reduce<Record<string, string>>((patch, key) => {
    patch[key] = newText;
    return patch;
  }, {});
};

export default function LocalizationTab({ showToast }: LocalizationTabProps) {
  const [editingRows, setEditingRows] = useState<Record<string, EditableRow>>(
    {}
  );
  const [filters, setFilters] = useState<LocalizationFilterOptions>({
    searchTerm: "",
    keyType: "all",
    emptyOnly: false,
    usage: "all",
  });
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [bulkText, setBulkText] = useState("");
  const { localizationData, bulkUpdateText, getKeyUsageCount, syncFromEditor } =
    useLocalizationStore();

  // 탭 진입 시 자동 동기화
  useEffect(() => {
    syncFromEditor();
  }, [syncFromEditor]);

  useEffect(() => {
    setEditingRows((prev) => {
      const nextRows = { ...prev };
      Object.keys(nextRows).forEach((key) => {
        if (!(key in localizationData)) {
          delete nextRows[key];
        }
      });
      return nextRows;
    });
    setSelectedKeys((prev) => {
      const next = new Set<string>();
      prev.forEach((key) => {
        if (key in localizationData) {
          next.add(key);
        }
      });
      return next;
    });
  }, [localizationData]);

  const cancelAllEditing = React.useCallback(() => {
    setEditingRows({});
    showToast("모든 편집이 취소되었습니다.", "info");
  }, [showToast]);

  // 키보드 단축키 처리
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === "z") {
        e.preventDefault();
        cancelAllEditing();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [cancelAllEditing]);

  // Localization 편집 관련 함수들
  const startEditing = (key: string) => {
    setEditingRows((prev) => ({
      ...prev,
      [key]: {
        key,
        text: localizationData[key] || "",
        isEditing: true,
        originalKey: key,
        originalText: localizationData[key] || "",
      },
    }));
  };

  const stopEditing = (key: string) => {
    setEditingRows((prev) => {
      const newRows = { ...prev };
      delete newRows[key];
      return newRows;
    });
  };

  const handleTextChange = (key: string, newText: string) => {
    setEditingRows((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        text: newText,
      },
    }));
  };

  const saveEditing = (key: string) => {
    const editingRow = editingRows[key];
    if (!editingRow) return;

    const newText = editingRow.text.trim();

    // 유효성 검사
    if (!newText) {
      showToast("텍스트는 비어있을 수 없습니다.", "warning");
      return;
    }

    try {
      bulkUpdateText(key, newText);
      stopEditing(key);
      showToast("텍스트가 업데이트되었습니다.", "success");
    } catch (error) {
      console.error("텍스트 업데이트 중 오류:", error);
      showToast("텍스트 업데이트에 실패했습니다.", "warning");
    }
  };

  const cancelEditing = (key: string) => {
    stopEditing(key);
  };

  const toggleSelectedKey = (key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const clearSelection = () => {
    setSelectedKeys(new Set());
    setBulkText("");
  };

  // 로컬라이제이션 데이터
  const localizationEntries = Object.entries(localizationData || {});
  const filteredEntries = filterLocalizationEntries(
    localizationEntries,
    filters,
    getKeyUsageCount
  );
  const visibleKeys = filteredEntries.map(([key]) => key);
  const selectedVisibleKeys = visibleKeys.filter((key) => selectedKeys.has(key));
  const allVisibleSelected =
    visibleKeys.length > 0 && selectedVisibleKeys.length === visibleKeys.length;

  const toggleAllVisible = () => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        visibleKeys.forEach((key) => next.delete(key));
      } else {
        visibleKeys.forEach((key) => next.add(key));
      }
      return next;
    });
  };

  const applyBulkEdit = () => {
    const keys = Array.from(selectedKeys).filter((key) => key in localizationData);
    const newText = bulkText.trim();

    if (keys.length === 0) {
      showToast("선택된 행이 없습니다.", "warning");
      return;
    }

    if (!newText) {
      showToast("일괄 수정 텍스트를 입력해주세요.", "warning");
      return;
    }

    const patch = createBulkLocalizationPatch(keys, newText);
    Object.entries(patch).forEach(([key, text]) => {
      bulkUpdateText(key, text);
    });

    clearSelection();
    showToast(`${keys.length}개 텍스트가 업데이트되었습니다.`, "success");
  };

  const copySelectedLocalizationCSV = async () => {
    const keys = Array.from(selectedKeys).filter((key) => key in localizationData);
    if (keys.length === 0) {
      showToast("선택된 행이 없습니다.", "warning");
      return;
    }

    try {
      await navigator.clipboard.writeText(exportLocalizationCSV(localizationData, keys));
      showToast(`${keys.length}개 Localization CSV가 복사되었습니다.`, "success");
    } catch {
      showToast("CSV 복사에 실패했습니다.", "warning");
    }
  };

  // 통계 계산
  const stats = {
    total: localizationEntries.length,
    visible: filteredEntries.length,
    speaker: localizationEntries.filter(([key]) => getLocalizationKeyType(key) === "speaker").length,
    text: localizationEntries.filter(([key]) => getLocalizationKeyType(key) === "text").length,
    choice: localizationEntries.filter(([key]) => getLocalizationKeyType(key) === "choice")
      .length,
  };

  return (
    <div className="h-full flex flex-col bg-white">
      {/* 컨텐츠 */}
      <div className="flex-1 overflow-hidden">
        <div className="h-full p-6 pb-16">
          <div className="mb-4 space-y-2">
            {/* 통계 */}
            <div className="flex items-center space-x-4 text-sm text-gray-600">
              <span>전체: {stats.total}</span>
              <span>표시: {stats.visible}</span>
              <span>화자: {stats.speaker}</span>
              <span>텍스트: {stats.text}</span>
              <span>선택지: {stats.choice}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={filters.searchTerm}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, searchTerm: e.target.value }))
                }
                className="w-64 px-3 py-2 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="키 또는 텍스트 검색"
              />
              <select
                value={filters.keyType}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    keyType: e.target.value as LocalizationKeyType,
                  }))
                }
                className="px-3 py-2 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">모든 키</option>
                <option value="speaker">화자</option>
                <option value="text">텍스트</option>
                <option value="choice">선택지</option>
                <option value="other">기타</option>
              </select>
              <select
                value={filters.usage}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    usage: e.target.value as LocalizationUsageFilter,
                  }))
                }
                className="px-3 py-2 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">사용 여부 전체</option>
                <option value="used">사용 중</option>
                <option value="unused">미사용</option>
              </select>
              <label className="inline-flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={filters.emptyOnly}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      emptyOnly: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                빈 값만
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-2 rounded border border-gray-200 bg-gray-50 p-3">
              <span className="text-sm text-gray-700">
                선택: {selectedKeys.size}개
              </span>
              <button
                type="button"
                onClick={toggleAllVisible}
                className="px-3 py-1.5 text-xs border border-gray-300 rounded bg-white text-gray-700 hover:bg-gray-100"
              >
                {allVisibleSelected ? "표시 행 선택 해제" : "표시 행 선택"}
              </button>
              <button
                type="button"
                onClick={clearSelection}
                className="px-3 py-1.5 text-xs border border-gray-300 rounded bg-white text-gray-700 hover:bg-gray-100"
              >
                선택 초기화
              </button>
              <button
                type="button"
                onClick={copySelectedLocalizationCSV}
                className="px-3 py-1.5 text-xs border border-blue-200 rounded bg-blue-50 text-blue-700 hover:bg-blue-100"
              >
                선택 CSV 복사
              </button>
              <input
                type="text"
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                className="min-w-64 flex-1 px-3 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="선택 행에 적용할 텍스트"
              />
              <button
                type="button"
                onClick={applyBulkEdit}
                className="px-3 py-1.5 text-xs border border-green-200 rounded bg-green-50 text-green-700 hover:bg-green-100"
              >
                일괄 적용
              </button>
            </div>
          </div>

          {/* 로컬라이제이션 편집 테이블 */}
          <div className="bg-white border border-gray-200 rounded-lg overflow-hidden flex flex-col h-full">
            {/* 고정 헤더 */}
            <div className="bg-gray-50 border-b border-gray-200">
              <table className="min-w-full">
                <thead>
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      선택
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      키
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      텍스트
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      작업
                    </th>
                  </tr>
                </thead>
              </table>
            </div>

            {/* 스크롤 가능한 바디 */}
            <div className="flex-1 overflow-y-auto">
              {localizationEntries.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <p>로컬라이제이션 데이터가 없습니다.</p>
                  <p className="text-sm">
                    에디터에서 노드를 추가하면 키가 자동으로 생성됩니다.
                  </p>
                </div>
              ) : filteredEntries.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <p>조건에 맞는 로컬라이제이션 데이터가 없습니다.</p>
                </div>
              ) : (
                <table className="min-w-full divide-y divide-gray-200">
                  <tbody className="bg-white divide-y divide-gray-200">
                    {filteredEntries.map(([key, text]) => {
                      const isEditing = editingRows[key]?.isEditing;
                      const editingRow = editingRows[key];
                      const usageCount = getKeyUsageCount(key);

                      return (
                        <tr key={key} className="hover:bg-gray-50">
                          <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">
                            <input
                              type="checkbox"
                              checked={selectedKeys.has(key)}
                              onChange={() => toggleSelectedKey(key)}
                              className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                              aria-label={`${key} 선택`}
                            />
                          </td>
                          <td className="px-4 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                            <div>{key}</div>
                            <div className="mt-1 text-xs font-normal text-gray-500">
                              사용 {usageCount}곳
                            </div>
                          </td>
                          <td className="px-4 py-4 text-sm text-gray-900">
                            {isEditing ? (
                              <textarea
                                value={editingRow.text}
                                onChange={(e) =>
                                  handleTextChange(key, e.target.value)
                                }
                                className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                                rows={3}
                                placeholder="텍스트"
                              />
                            ) : (
                              <div
                                className="max-w-md whitespace-pre-line"
                                title={text}
                              >
                                {text || "-"}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">
                            {isEditing ? (
                              <div className="flex space-x-2">
                                <button
                                  onClick={() => saveEditing(key)}
                                  className="text-green-600 hover:text-green-900 text-xs"
                                >
                                  저장
                                </button>
                                <button
                                  onClick={() => cancelEditing(key)}
                                  className="text-gray-600 hover:text-gray-900 text-xs"
                                >
                                  취소
                                </button>
                              </div>
                            ) : (
                              <div className="flex space-x-2">
                                <button
                                  onClick={() => startEditing(key)}
                                  className="text-blue-600 hover:text-blue-900 text-xs"
                                >
                                  편집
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
