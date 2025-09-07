import React from "react";
import { useEditorStore } from "../store/editorStore";
import { useLocalizationStore } from "../store/localizationStore";

interface LocalizationToolsProps {
  showToast: (message: string, type: "success" | "info" | "warning") => void;
}

export default function LocalizationTools({ showToast }: LocalizationToolsProps) {
  const { exportToCSV, exportToJSON } = useEditorStore();
  const { localizationData } = useLocalizationStore();

  // 통계 계산
  const stats = {
    total: Object.keys(localizationData || {}).length,
    speaker: Object.keys(localizationData || {}).filter(k => k.includes("npc_")).length,
    text: Object.keys(localizationData || {}).filter(k => k.includes("line_")).length,
    choice: Object.keys(localizationData || {}).filter(k => k.includes("choice_")).length,
  };

  // 클립보드 복사 함수
  const copyToClipboard = async (text: string, type: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${type} 데이터가 클립보드에 복사되었습니다.`, "success");
    } catch {
      showToast("클립보드 복사에 실패했습니다.", "warning");
    }
  };

  // Localization CSV 복사
  const handleCopyLocalizationCSV = () => {
    try {
      const csvData = exportToCSV();
      copyToClipboard(csvData.localization, "Localization CSV");
    } catch {
      showToast("Localization CSV 생성에 실패했습니다.", "warning");
    }
  };

  // Dialogue CSV 복사
  const handleCopyDialogueCSV = () => {
    try {
      const csvData = exportToCSV();
      copyToClipboard(csvData.dialogue, "Dialogue CSV");
    } catch {
      showToast("Dialogue CSV 생성에 실패했습니다.", "warning");
    }
  };

  // Choices CSV 복사
  const handleCopyChoicesCSV = () => {
    try {
      // Choices CSV는 별도로 생성해야 함
      const choicesCSV = generateChoicesCSV();
      copyToClipboard(choicesCSV, "Choices CSV");
    } catch {
      showToast("Choices CSV 생성에 실패했습니다.", "warning");
    }
  };

  // JSON 출력
  const handleExportJSON = () => {
    try {
      const jsonData = exportToJSON();
      copyToClipboard(JSON.stringify(jsonData, null, 2), "JSON");
    } catch {
      showToast("JSON 생성에 실패했습니다.", "warning");
    }
  };

  // 게임용 JSON 출력
  const handleExportGameJSON = async () => {
    try {
      const { templateData } = useEditorStore.getState();
      const { exportToGameJSON } = await import("../utils/importExport");
      const gameJsonData = exportToGameJSON(templateData, localizationData);
      copyToClipboard(gameJsonData, "게임용 JSON");
    } catch {
      showToast("게임용 JSON 생성에 실패했습니다.", "warning");
    }
  };

  // Choices CSV 생성 함수
  const generateChoicesCSV = (): string => {
    const { templateData, currentTemplate } = useEditorStore.getState();
    const template = templateData[currentTemplate];
    if (!template) return "templateKey\tsceneKey\tchoiceKey\ttextKey\tnextNodeKey\tonSelectCallback\tparams\n";

    const choices: string[] = [];
    choices.push("templateKey\tsceneKey\tchoiceKey\ttextKey\tnextNodeKey\tonSelectCallback\tparams");

    Object.entries(template).forEach(([sceneKey, sceneData]) => {
      if (sceneData && typeof sceneData === 'object') {
        Object.entries(sceneData).forEach(([, nodeWrapper]) => {
          if (nodeWrapper && typeof nodeWrapper === 'object' && 'dialogue' in nodeWrapper) {
            const dialogue = (nodeWrapper as { dialogue: { type?: string; choices?: Record<string, unknown> } }).dialogue;
            if (dialogue?.type === "choice" && dialogue.choices) {
              Object.entries(dialogue.choices).forEach(([choiceKey, choice]) => {
                const choiceData = choice as { textKey?: string; nextNodeKey?: string; onSelectCallback?: string; params?: unknown[] };
                const row = [
                  currentTemplate,
                  sceneKey,
                  choiceKey,
                  choiceData.textKey || "",
                  choiceData.nextNodeKey || "",
                  choiceData.onSelectCallback || "",
                  JSON.stringify(choiceData.params || [])
                ].join("\t");
                choices.push(row);
              });
            }
          }
        });
      }
    });

    return choices.join("\n");
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-medium text-gray-900 mb-2">CSV 출력</h3>
        <div className="space-y-2">
          <button
            onClick={handleCopyLocalizationCSV}
            className="w-full px-3 py-2 text-sm bg-blue-50 text-blue-700 border border-blue-200 rounded-md hover:bg-blue-100 transition-colors">
            Localization CSV 복사
          </button>
          <button
            onClick={handleCopyDialogueCSV}
            className="w-full px-3 py-2 text-sm bg-green-50 text-green-700 border border-green-200 rounded-md hover:bg-green-100 transition-colors">
            Dialogue CSV 복사
          </button>
          <button
            onClick={handleCopyChoicesCSV}
            className="w-full px-3 py-2 text-sm bg-purple-50 text-purple-700 border border-purple-200 rounded-md hover:bg-purple-100 transition-colors">
            Choices CSV 복사
          </button>
        </div>
      </div>

      <div>
        <h3 className="text-sm font-medium text-gray-900 mb-2">JSON 출력</h3>
        <div className="space-y-2">
          <button
            onClick={handleExportJSON}
            className="w-full px-3 py-2 text-sm bg-orange-50 text-orange-700 border border-orange-200 rounded-md hover:bg-orange-100 transition-colors">
            프로젝트 JSON 복사
          </button>
          <button
            onClick={handleExportGameJSON}
            className="w-full px-3 py-2 text-sm bg-purple-50 text-purple-700 border border-purple-200 rounded-md hover:bg-purple-100 transition-colors">
            게임용 JSON 복사
          </button>
        </div>
      </div>

      <div>
        <h3 className="text-sm font-medium text-gray-900 mb-2">통계</h3>
        <div className="space-y-1 text-sm text-gray-600">
          <p>전체 키: {stats.total}개</p>
          <p>화자 키: {stats.speaker}개</p>
          <p>텍스트 키: {stats.text}개</p>
          <p>선택지 키: {stats.choice}개</p>
        </div>
      </div>
    </div>
  );
} 