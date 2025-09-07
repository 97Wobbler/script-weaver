import React, { useState, useEffect } from "react";
import { useLocalizationStore } from "../store/localizationStore";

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

export default function LocalizationTab({ showToast }: LocalizationTabProps) {
  const [editingRows, setEditingRows] = useState<Record<string, EditableRow>>(
    {}
  );
  const { localizationData, setText, syncFromEditor } = useLocalizationStore();

  // 탭 진입 시 자동 동기화
  useEffect(() => {
    syncFromEditor();
  }, [syncFromEditor]);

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
      // 텍스트만 업데이트 (키는 변경하지 않음)
      setText(key, newText);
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

  // 로컬라이제이션 데이터
  const localizationEntries = Object.entries(localizationData || {});

  // 통계 계산
  const stats = {
    total: localizationEntries.length,
    speaker: localizationEntries.filter(([key]) => key.includes("npc_")).length,
    text: localizationEntries.filter(([key]) => key.includes("line_")).length,
    choice: localizationEntries.filter(([key]) => key.includes("choice_"))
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
              <span>화자: {stats.speaker}</span>
              <span>텍스트: {stats.text}</span>
              <span>선택지: {stats.choice}</span>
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
              ) : (
                <table className="min-w-full divide-y divide-gray-200">
                  <tbody className="bg-white divide-y divide-gray-200">
                    {localizationEntries.map(([key, text]) => {
                      const isEditing = editingRows[key]?.isEditing;
                      const editingRow = editingRows[key];

                      return (
                        <tr key={key} className="hover:bg-gray-50">
                          <td className="px-4 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                            {key}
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
