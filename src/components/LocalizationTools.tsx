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
      // v3.0: nodes에서 templateData 형식으로 변환 (레거시 호환)
      const { nodes } = useEditorStore.getState();
      const dialogueNodes = Object.values(nodes).filter(n => n.nodeType === "dialogue") as import("../types/dialogue").EditorNodeWrapper[];
      const legacyTemplateData: import("../types/dialogue").TemplateDialogues = {
        default: {
          main: dialogueNodes.reduce((acc, n) => ({ ...acc, [n.nodeKey]: n }), {})
        }
      };
      const { exportToGameJSON } = await import("../utils/importExport");
      const gameJsonData = exportToGameJSON(legacyTemplateData, localizationData);
      copyToClipboard(gameJsonData, "게임용 JSON");
    } catch {
      showToast("게임용 JSON 생성에 실패했습니다.", "warning");
    }
  };

  // Choices CSV 생성 함수
  const generateChoicesCSV = (): string => {
    // v3.0: nodes에서 선택지 추출
    const { nodes } = useEditorStore.getState();
    const dialogueNodes = Object.values(nodes).filter(n => n.nodeType === "dialogue") as import("../types/dialogue").EditorNodeWrapper[];

    const choices: string[] = [];
    choices.push("nodeKey\tchoiceKey\ttextKey\tnextNodeKey\tonSelectCallback\tparams");

    dialogueNodes.forEach((nodeWrapper) => {
      if (nodeWrapper.dialogue.type === "choice") {
        const dialogue = nodeWrapper.dialogue as import("../types/dialogue").ChoiceDialogue;
        Object.entries(dialogue.choices).forEach(([choiceKey, choice]) => {
          const row = [
            nodeWrapper.nodeKey,
            choiceKey,
            choice.textKeyRef || "",
            choice.nextNodeKey || "",
            choice.onSelectedCallbackKey || "",
            "" // params 필드 제거됨
          ].join("\t");
          choices.push(row);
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