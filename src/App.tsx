import React, { useState, useRef } from "react";
import "./App.css";
import Canvas from "./components/Canvas";
import PropertyPanel from "./components/PropertyPanel";
import LocalizationTab from "./components/LocalizationTab";
import CallbackKeysTab from "./components/CallbackKeysTab";
import { useLocalizationStore } from "./store/localizationStore";
import LocalizationTools from "./components/LocalizationTools";
import { useEditorStore } from "./store/editorStore";
import { globalAsyncOperationManager, type SystemStatus } from "./store/asyncOperationManager";
import { downloadFile, uploadFile } from "./utils/importExport";
import {
  normalizeTemplateKey,
  publishForZepQuiz,
  type ZepQuizPublishProfile,
  type ZepQuizPublishResult,
} from "./utils/zepQuizPublishClient";
import { resetAllData } from "./utils/storageManager";
import iconUrl from "../public/icon.svg";
import SimulatorContainer from "./components/Simulator/SimulatorContainer";
import {
  PlayIcon,
  DocumentArrowDownIcon,
  FolderOpenIcon,
  Squares2X2Icon,
  FilmIcon,
  ChatBubbleLeftIcon,
  QueueListIcon,
  PencilSquareIcon,
  BoltIcon,
  ShareIcon,
  TrashIcon,
  StopCircleIcon,
  KeyIcon,
} from "@heroicons/react/24/outline";

// 전역 토스트 상태 타입
interface ToastState {
  isVisible: boolean;
  message: string;
  type: "success" | "info" | "warning";
}

type MainTabType = "editor" | "localization" | "callbackKeys";

interface PublishState {
  profile: ZepQuizPublishProfile;
  isPublishing: boolean;
  result?: ZepQuizPublishResult;
  error?: string;
}

function App() {
  const [activeTab, setActiveTab] = useState<MainTabType>("editor");
  const [isSimulatorOpen, setIsSimulatorOpen] = useState(false);
  
  // 탭 전환 함수 (동기화 로직 포함)
  const handleTabChange = (newTab: MainTabType) => {
    if (newTab === "localization") {
      // 에디터 → 로컬라이징: 최신 문자열 수집 및 키 부여
      const { syncFromEditor } = useLocalizationStore.getState();
      syncFromEditor();
    } else if (newTab === "editor" && activeTab === "localization") {
      // 로컬라이징 → 에디터: 수정된 텍스트 내용 반영
      // 텍스트 변경사항을 에디터에 반영하는 로직은 이미 LocalizationTab에서 처리됨
    }
    setActiveTab(newTab);
  };
  const [isTemplateNameModalOpen, setIsTemplateNameModalOpen] = useState(false);
  const [templateNameInput, setTemplateNameInput] = useState("");
  const [publishState, setPublishState] = useState<PublishState>({
    profile: "legacy",
    isPublishing: false,
  });
  
  const {
    createTextNode,
    createChoiceNode,
    createInputNode,
    createConditionRouterNode,
    createEndNode,
    createSceneNode,
    createEventNode,
    nodes,
    updateTemplateName,
    exportToJSON,
    importFromJSON,
    validateAllData,
    setSelectedNode,
    selectedNodeKey,
    selectedNodeKeys,
    arrangeAllNodes,
    canCreateNewNode,
  } = useEditorStore();
  
  // 템플릿 이름 구독
  const templateName = useEditorStore((state) => state.templateName || state.currentTemplate);

  // 전역 토스트 상태
  const [toastState, setToastState] = useState<ToastState>({
    isVisible: false,
    message: "",
    type: "info",
  });

  // 시스템 상태 관리
  const [systemStatus, setSystemStatus] = useState<SystemStatus>({
    type: "idle",
    message: "자동 저장됨",
    timestamp: Date.now(),
  });

  // 토스트 타이머 참조
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 전역 토스트 표시 함수
  const showToast = (message: string, type: "success" | "info" | "warning" = "info") => {
    // 이전 타이머가 있다면 취소
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }

    setToastState({ isVisible: true, message, type });

    // 새로운 타이머 설정
    toastTimerRef.current = setTimeout(() => {
      setToastState((prev) => ({ ...prev, isVisible: false }));
      toastTimerRef.current = null;
    }, 3000);
  };

  // editorStore에 showToast 함수 연결
  React.useEffect(() => {
    const editorStore = useEditorStore.getState();
    editorStore.showToast = showToast;
    // LocalizationStore에 최신 상태 접근 가능한 getter 전달
    const locStore = useLocalizationStore.getState();
    if (locStore && typeof locStore._setEditorStore === 'function') {
      locStore._setEditorStore({ getState: useEditorStore.getState });
    }
  }, []);

  // AsyncOperationManager와 상태 콜백 연결
  React.useEffect(() => {
    const handleStatusChange = (status: SystemStatus) => {
      setSystemStatus(status);
    };

    globalAsyncOperationManager.setStatusChangeCallback(handleStatusChange);

    return () => {
      globalAsyncOperationManager.setStatusChangeCallback(undefined);
    };
  }, []);

  // 컴포넌트 언마운트 시 타이머 정리
  React.useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // v3.0: 전체 노드 수 계산 (모든 노드 타입 포함)
  const nodeCount = Object.keys(nodes).length;
  const canCreateNode = canCreateNewNode();
  const maxNodes = 100;

  // 노드 생성 핸들러
  const handleCreateTextNode = () => {
    try {
      const nodeKey = createTextNode("", "");
      setSelectedNode(nodeKey);
    } catch (error) {
      alert(error instanceof Error ? error.message : "노드 생성에 실패했습니다.");
    }
  };

  const handleCreateChoiceNode = () => {
    try {
      const nodeKey = createChoiceNode("", "");
      setSelectedNode(nodeKey);
    } catch (error) {
      alert(error instanceof Error ? error.message : "노드 생성에 실패했습니다.");
    }
  };

  const handleCreateInputNode = () => {
    try {
      const nodeKey = createInputNode("", "");
      setSelectedNode(nodeKey);
    } catch (error) {
      alert(error instanceof Error ? error.message : "노드 생성에 실패했습니다.");
    }
  };

  const handleCreateConditionRouterNode = () => {
    try {
      const nodeKey = createConditionRouterNode();
      setSelectedNode(nodeKey);
    } catch (error) {
      alert(error instanceof Error ? error.message : "노드 생성에 실패했습니다.");
    }
  };

  const handleCreateEndNode = () => {
    try {
      if (!canCreateNewNode()) {
        alert("노드 개수가 최대 100개 제한에 도달했습니다.");
        return;
      }
      const nodeKey = createEndNode("End", "");
      setSelectedNode(nodeKey);
      showToast("종료 노드가 생성되었습니다.", "success");
    } catch (error) {
      alert(error instanceof Error ? error.message : "종료 노드 생성에 실패했습니다.");
    }
  };

  // 씬 노드 생성 핸들러
  const handleCreateSceneNode = () => {
    try {
      if (!canCreateNewNode()) {
        alert("노드 개수가 최대 100개 제한에 도달했습니다.");
        return;
      }

      const description = "";
      // sceneKey는 createSceneNode 내부에서 자동 생성됨
      const nodeKey = createSceneNode("", description);
      setSelectedNode(nodeKey);
      showToast("씬 노드가 생성되었습니다.", "success");
    } catch (error) {
      alert(error instanceof Error ? error.message : "씬 노드 생성에 실패했습니다.");
    }
  };

  // 이벤트 노드 생성 핸들러 (타입 구분 제거)
  const handleCreateEventNode = () => {
    try {
      if (!canCreateNewNode()) {
        alert("노드 개수가 최대 100개 제한에 도달했습니다.");
        return;
      }
      // eventKey는 createEventNode 내부에서 자동 생성됨
      const nodeKey = createEventNode("", "onEnter"); // 내부 저장용 필드는 유지하되 의미적 타입은 사용 안 함
      setSelectedNode(nodeKey);
      showToast(`이벤트 노드가 생성되었습니다.`, "success");
    } catch (error) {
      alert(error instanceof Error ? error.message : "이벤트 노드 생성에 실패했습니다.");
    }
  };

  // 템플릿 이름 편집 모달 핸들러들
  const handleOpenTemplateNameModal = () => {
    setTemplateNameInput(templateName || "Untitled Project");
    setIsTemplateNameModalOpen(true);
  };

  const handleCloseTemplateNameModal = () => {
    setIsTemplateNameModalOpen(false);
    setTemplateNameInput("");
  };

  const handleSaveTemplateName = () => {
    try {
      updateTemplateName(templateNameInput);
      showToast("템플릿 이름이 변경되었습니다.", "success");
      handleCloseTemplateNameModal();
    } catch (error) {
      alert(error instanceof Error ? error.message : "템플릿 이름 변경에 실패했습니다.");
    }
  };

  // 새로운 레이아웃 시스템 핸들러들
  const handleNewLayoutAll = async () => {
    await arrangeAllNodes();
  };

  // Export 핸들러들 (검증 포함)
  const handleExportJSON = () => {
    // 빈 프로젝트 체크
    if (nodeCount === 0) {
      alert("내보낼 노드가 없습니다. 먼저 노드를 추가해주세요.");
      return;
    }

    // Export 시점 검증
    const result = validateAllData();
    if (!result.isValid) {
      const errorMessages = result.errors.map((e) => `${e.nodeKey} - ${e.field}: ${e.message}`);
      const errorText = errorMessages.slice(0, 5).join("\n");
      const remainingCount = errorMessages.length > 5 ? `\n... 외 ${errorMessages.length - 5}개` : "";

      alert(`데이터에 오류가 있어 내보낼 수 없습니다:\n\n${errorText}${remainingCount}`);
      return;
    }

    try {
      // JSON은 동기화 강제 아님(요구사항)
      const jsonContent = exportToJSON();
      const timestamp = new Date().toISOString().slice(0, 19).replace(/[:.]/g, "-");
      downloadFile(jsonContent, `dialogue-${timestamp}.json`, "application/json");
    } catch (error) {
      alert(`JSON 내보내기 실패: ${error instanceof Error ? error.message : "알 수 없는 오류"}`);
    }
  };

  const handlePublishForZepQuiz = async () => {
    if (nodeCount === 0) {
      showToast("게시할 노드가 없습니다.", "warning");
      return;
    }

    const { syncFromEditor, localizationData } = useLocalizationStore.getState();
    syncFromEditor();
    const latestLocalizationData = useLocalizationStore.getState().localizationData || localizationData;
    const templateKey = normalizeTemplateKey(templateName || "untitled_project");

    setPublishState((prev) => ({ ...prev, isPublishing: true, error: undefined }));

    try {
      const result = await publishForZepQuiz({
        templateName: templateName || "Untitled Project",
        templateKey,
        profile: publishState.profile,
        nodes,
        localizationData: latestLocalizationData,
      });

      setPublishState((prev) => ({
        ...prev,
        isPublishing: false,
        result,
      }));
      showToast("ZEP Quiz artifact가 게시되었습니다.", "success");
    } catch (error) {
      const message = error instanceof Error ? error.message : "알 수 없는 오류";
      setPublishState((prev) => ({
        ...prev,
        isPublishing: false,
        error: message,
      }));
      showToast(`게시 실패: ${message}`, "warning");
    }
  };

  // CSV 내보내기는 Localization 탭에서 제공

  // Import 핸들러
  const handleImportJSON = async () => {
    try {
      const content = await uploadFile();
      importFromJSON(content);

      // v3.0: 현재 노드 수 확인
      const state = useEditorStore.getState();
      const newNodeCount = Object.values(state.nodes).filter(n => n.nodeType === "dialogue").length;

      alert(`JSON 파일을 성공적으로 가져왔습니다!\n대화 노드: ${newNodeCount}개`);
    } catch (error) {
      alert(`JSON 가져오기 실패: ${error instanceof Error ? error.message : "알 수 없는 오류"}`);
    }
  };

  // Undo/Redo 핸들러들

  // 시뮬레이션 핸들러
  const handleStartSimulator = () => {
    if (!selectedNodeKey) {
      showToast("노드를 선택한 후 시뮬레이션을 시작해주세요.", "warning");
      return;
    }
    
    // 시뮬레이션 시작 전 로컬라이징 데이터 동기화
    const { syncFromEditor } = useLocalizationStore.getState();
    syncFromEditor();
    
    setIsSimulatorOpen(true);
  };

  const handleCloseSimulator = () => {
    setIsSimulatorOpen(false);
  };

  // 시뮬레이션 버튼 활성화 조건: 정확히 1개의 노드가 선택된 경우
  const canStartSimulator = selectedNodeKey && (!selectedNodeKeys || selectedNodeKeys.size === 0 || (selectedNodeKeys.size === 1 && selectedNodeKeys.has(selectedNodeKey)));

  return (
    <div className="h-screen flex flex-col" style={{ backgroundColor: "var(--sw-color-bg)", color: "var(--sw-color-text)" }}>
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          {/* 좌측: 로고 + 탭 */}
          <div className="flex items-center space-x-8">
            <div className="flex items-center space-x-4">
              <img src={iconUrl} alt="ScriptWeaver Logo" className="w-7 h-7 mr-2" style={{display:'inline-block', verticalAlign:'middle'}} />
              <h1 className="text-2xl font-bold text-gray-900">ScriptWeaver</h1>
              <span className="text-sm text-gray-500">Dialogue Editor</span>
            </div>
            
            {/* 탭 네비게이션 */}
            <nav className="flex space-x-8">
              <button
                onClick={() => handleTabChange("editor")}
                className={`py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === "editor"
                    ? "border-[var(--sw-color-primary)] text-[var(--sw-color-primary)]"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                }`}>
                에디터
              </button>
              <button
                onClick={() => handleTabChange("localization")}
                className={`py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === "localization"
                    ? "border-[var(--sw-color-primary)] text-[var(--sw-color-primary)]"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                }`}>
                로컬라이징
              </button>
              <button
                onClick={() => handleTabChange("callbackKeys")}
                className={`py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === "callbackKeys"
                    ? "border-[var(--sw-color-primary)] text-[var(--sw-color-primary)]"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                }`}>
                콜백 키
              </button>
            </nav>
          </div>

          {/* 우측: 프로젝트 메뉴 + 버전 */}
          <div className="flex items-center space-x-4">
            {/* 템플릿 이름 */}
            <div className="flex items-center space-x-2">
              <span className="text-sm text-gray-600">프로젝트 이름:</span>
              <span className="text-sm font-medium text-gray-900">{templateName}</span>
              <button
                onClick={handleOpenTemplateNameModal}
                className="px-2 py-1 text-xs bg-gray-50 text-gray-600 border border-gray-200 rounded hover:bg-gray-100 transition-colors">
                [수정]
              </button>
            </div>
            
            <div className="flex items-center space-x-2">
              <select
                value={publishState.profile}
                onChange={(event) =>
                  setPublishState((prev) => ({
                    ...prev,
                    profile: event.target.value as ZepQuizPublishProfile,
                  }))
                }
                className="px-2 py-1 text-xs bg-white text-gray-700 border border-gray-200 rounded"
                title="ZEP Quiz publish profile">
                <option value="legacy">Legacy</option>
                <option value="v3-canary">V3 Canary</option>
              </select>
              <button
                onClick={handlePublishForZepQuiz}
                disabled={publishState.isPublishing}
                className="sw-btn flex items-center gap-1.5"
                title="Publish for ZEP Quiz">
                <ShareIcon className="w-4 h-4" />
                {publishState.isPublishing ? "게시 중" : "ZEP 게시"}
              </button>
              <button
                onClick={handleExportJSON}
                className="sw-btn sw-btn--primary flex items-center gap-1.5">
                <DocumentArrowDownIcon className="w-4 h-4" />
                저장
              </button>
              <button
                onClick={handleImportJSON}
                className="sw-btn flex items-center gap-1.5">
                <FolderOpenIcon className="w-4 h-4" />
                열기
              </button>
              <button
                onClick={() => {
                  if (window.confirm("모든 로컬 데이터를 초기화하시겠습니까?\n이 작업은 되돌릴 수 없습니다.")) {
                    resetAllData();
                    showToast("모든 데이터가 초기화되었습니다.", "success");
                    window.location.reload();
                  }
                }}
                className="sw-btn flex items-center gap-1.5 text-red-600 hover:text-red-700"
                title="로컬 저장공간 초기화">
                <TrashIcon className="w-4 h-4" />
                초기화
              </button>
            </div>
            <span className="text-sm text-gray-600">MVP v0.1.0</span>
          </div>
        </div>
        {(publishState.result || publishState.error) && (
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600">
            {publishState.result && (
              <>
                <span className="font-medium text-gray-800">templateKey: {publishState.result.templateKey}</span>
                <span>version: {publishState.result.version}</span>
                <a className="text-[var(--sw-color-primary)] hover:underline" href={publishState.result.legacyUrl} target="_blank" rel="noreferrer">
                  legacy JSON
                </a>
                {publishState.profile === "v3-canary" && publishState.result.v3Url && (
                  <a className="text-[var(--sw-color-primary)] hover:underline" href={publishState.result.v3Url} target="_blank" rel="noreferrer">
                    v3 canary
                  </a>
                )}
                <a className="text-[var(--sw-color-primary)] hover:underline" href={publishState.result.manifestUrl} target="_blank" rel="noreferrer">
                  manifest
                </a>
                {publishState.result.compatibility.warnings.length > 0 && (
                  <span className="text-yellow-700">
                    warnings: {publishState.result.compatibility.warnings.length} ·{" "}
                    {publishState.result.compatibility.warnings
                      .slice(0, 3)
                      .map((warning) => `${warning.nodeKey}${warning.field ? `.${warning.field}` : ""}`)
                      .join(", ")}
                  </span>
                )}
              </>
            )}
            {publishState.error && <span className="text-red-600">publish error: {publishState.error}</span>}
          </div>
        )}
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Toolbar */}
        <aside className="w-40 bg-white border-r border-gray-200 p-3 flex flex-col overflow-y-auto">
          {activeTab === "editor" ? (
            // 에디터 탭용 도구들
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-medium text-gray-900 mb-2">시뮬레이션</h3>
                <div className="space-y-2 mb-4">
                  <button
                    onClick={handleStartSimulator}
                    disabled={!canStartSimulator}
                    className={`w-full sw-btn flex items-center justify-center gap-1.5 ${canStartSimulator ? "sw-btn--primary" : ""}`}
                    title={!canStartSimulator ? "노드를 1개 선택한 후 시뮬레이션을 시작할 수 있습니다." : "선택된 노드부터 시뮬레이션 시작"}>
                    <PlayIcon className="w-4 h-4" />
                    시뮬레이션
                  </button>
                </div>
              </div>
              <div>
                <h3 className="text-sm font-medium text-gray-900 mb-2">노드 추가</h3>
                <div className="space-y-2">
                  <button
                    onClick={handleCreateSceneNode}
                    disabled={!canCreateNode}
                    className="w-full sw-btn flex items-center gap-2 !border-l-[3px] !border-l-[#ff7733]"
                    title={!canCreateNode ? `노드 개수 제한 (${nodeCount}/${maxNodes})` : "새 씬 노드 추가"}>
                    <FilmIcon className="w-4 h-4 text-[#e25f1f]" />
                    씬
                  </button>
                  <button
                    onClick={handleCreateTextNode}
                    disabled={!canCreateNode}
                    className="w-full sw-btn flex items-center gap-2 !border-l-[3px] !border-l-[#38bdf8]"
                    title={!canCreateNode ? `노드 개수 제한 (${nodeCount}/${maxNodes})` : "새 텍스트 노드 추가"}>
                    <ChatBubbleLeftIcon className="w-4 h-4 text-[#0369a1]" />
                    텍스트
                  </button>
                  <button
                    onClick={handleCreateChoiceNode}
                    disabled={!canCreateNode}
                    className="w-full sw-btn flex items-center gap-2 !border-l-[3px] !border-l-[#34d399]"
                    title={!canCreateNode ? `노드 개수 제한 (${nodeCount}/${maxNodes})` : "새 선택지 노드 추가"}>
                    <QueueListIcon className="w-4 h-4 text-[#047857]" />
                    선택지
                  </button>
                  <button
                    onClick={handleCreateInputNode}
                    disabled={!canCreateNode}
                    className="w-full sw-btn flex items-center gap-2 !border-l-[3px] !border-l-[#a78bfa]"
                    title={!canCreateNode ? `노드 개수 제한 (${nodeCount}/${maxNodes})` : "새 입력 노드 추가"}>
                    <PencilSquareIcon className="w-4 h-4 text-[#6d28d9]" />
                    입력
                  </button>
                  <button
                    onClick={handleCreateConditionRouterNode}
                    disabled={!canCreateNode}
                    className="w-full sw-btn flex items-center gap-2 !border-l-[3px] !border-l-[#fbbf24]"
                    title={!canCreateNode ? `노드 개수 제한 (${nodeCount}/${maxNodes})` : "새 조건 노드 추가"}>
                    <ShareIcon className="w-4 h-4 text-[#b45309]" />
                    조건
                  </button>
                  <button
                    onClick={handleCreateEventNode}
                    disabled={!canCreateNode}
                    className="w-full sw-btn flex items-center gap-2 !border-l-[3px] !border-l-[#64748b]"
                    title={!canCreateNode ? `노드 개수 제한 (${nodeCount}/${maxNodes})` : "이벤트 노드 추가"}
                  >
                    <BoltIcon className="w-4 h-4 text-[#334155]" />
                    이벤트
                  </button>
                  <button
                    onClick={handleCreateEndNode}
                    disabled={!canCreateNode}
                    className="w-full sw-btn flex items-center gap-2 !border-l-[3px] !border-l-[#fb7185]"
                    title={!canCreateNode ? `노드 개수 제한 (${nodeCount}/${maxNodes})` : "종료 노드 추가"}
                  >
                    <StopCircleIcon className="w-4 h-4 text-[#be123c]" />
                    종료
                  </button>
                </div>
              </div>


              <div>
                <h3 className="text-sm font-medium text-gray-900 mb-2">정렬</h3>
                <div className="space-y-2">
                  <button
                    onClick={handleNewLayoutAll}
                    className="w-full sw-btn flex items-center gap-1.5"
                    title="전체 캔버스의 모든 노드를 최적 배치합니다">
                    <Squares2X2Icon className="w-4 h-4" />
                    전체 정렬
                  </button>
                </div>
              </div>
            </div>
          ) : activeTab === "localization" ? (
            // 로컬라이징 탭용 도구들
            <LocalizationTools showToast={showToast} />
          ) : (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-medium text-gray-900 mb-2">개발 도구</h3>
                <div className="space-y-2">
                  <div className="w-full sw-btn flex items-center gap-1.5 text-gray-600">
                    <KeyIcon className="w-4 h-4" />
                    콜백 키
                  </div>
                </div>
              </div>
            </div>
          )}
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col">
          {/* Tab Content */}
          <div className="flex-1 overflow-hidden">
            {activeTab === "editor" && (
              <div className="flex h-full">
                {/* Canvas Area */}
                <div className="flex-1 relative">
                  <Canvas onStartSimulation={(nodeKey) => {
                    // 노드 선택
                    setSelectedNode(nodeKey);
                    // 시뮬레이션 시작 전 로컬라이징 데이터 동기화
                    const { syncFromEditor } = useLocalizationStore.getState();
                    syncFromEditor();
                    // 시뮬레이션 시작
                    setIsSimulatorOpen(true);
                  }} />
                </div>

                {/* Property Panel */}
                <PropertyPanel />
              </div>
            )}

            {activeTab === "localization" && (
              <LocalizationTab showToast={showToast} />
            )}

            {activeTab === "callbackKeys" && (
              <CallbackKeysTab showToast={showToast} />
            )}
          </div>
        </div>
      </div>

      {/* Status Bar */}
      <footer className="bg-white border-t border-gray-200 px-6 py-2">
        <div className="flex items-center justify-between text-sm text-gray-600">
          <div className="flex items-center space-x-4">
            <span className={nodeCount >= maxNodes ? "text-red-600 font-medium" : ""}>
              노드: {nodeCount}/{maxNodes}개
            </span>
            {nodeCount >= maxNodes && <span className="text-red-600 text-xs">⚠️ 최대 개수 도달</span>}
            <span>상태: 준비</span>
          </div>
          <div className="flex items-center space-x-2">
            <div
              className={`w-2 h-2 rounded-full ${
                systemStatus.type === "idle"
                  ? "bg-green-400"
                  : systemStatus.type === "working"
                  ? "bg-blue-400 animate-pulse"
                  : systemStatus.type === "success"
                  ? "bg-green-500"
                  : systemStatus.type === "error"
                  ? "bg-red-400"
                  : "bg-gray-400"
              }`}></div>
            <span
              className={
                systemStatus.type === "error" ? "text-red-600" : systemStatus.type === "working" ? "text-blue-600" : systemStatus.type === "success" ? "text-green-600" : ""
              }>
              {systemStatus.message}
            </span>
          </div>
        </div>
      </footer>

      {/* 토스트 알림 */}
      {toastState.isVisible && (
        <div className="fixed top-20 left-1/2 transform -translate-x-1/2 z-50 animate-fadeIn" style={{ marginLeft: "32px" }}>
          <div
            className={`
            px-4 py-3 rounded-lg shadow-lg flex items-center space-x-3 min-w-80
            ${toastState.type === "success" ? "bg-green-50 border border-green-200 text-green-800" : ""}
            ${toastState.type === "info" ? "bg-blue-50 border border-blue-200 text-blue-800" : ""}
            ${toastState.type === "warning" ? "bg-yellow-50 border border-yellow-200 text-yellow-800" : ""}
          `}>
            <div className="flex-shrink-0">
              {toastState.type === "success" && (
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                    clipRule="evenodd"
                  />
                </svg>
              )}
              {toastState.type === "info" && (
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                    clipRule="evenodd"
                  />
                </svg>
              )}
              {toastState.type === "warning" && (
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                    clipRule="evenodd"
                  />
                </svg>
              )}
            </div>
            <div className="flex-1 text-sm font-medium">{toastState.message}</div>
            <button onClick={() => setToastState((prev) => ({ ...prev, isVisible: false }))} className="flex-shrink-0 ml-4 text-gray-400 hover:text-gray-600">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path
                  fillRule="evenodd"
                  d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* 템플릿 이름 편집 모달 */}
      {isTemplateNameModalOpen && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 sw-modal-backdrop">
          <div className="bg-white rounded-lg p-6 w-96 max-w-full sw-modal-panel shadow-lg">
            <h3 className="text-lg font-semibold mb-4">프로젝트 이름 편집</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">프로젝트 이름</label>
                <input
                  type="text"
                  value={templateNameInput}
                  onChange={(e) => setTemplateNameInput(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="template_key"
                  maxLength={48}
                />
                <p className="text-xs text-gray-500 mt-1">
                  영어 소문자, 언더바(_), 숫자만 사용 가능 (최대 48자)
                </p>
              </div>
            </div>

            <div className="flex justify-end space-x-2 mt-6">
              <button
                onClick={handleCloseTemplateNameModal}
                className="px-4 py-2 text-sm text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50 transition-colors">
                취소
              </button>
              <button
                onClick={handleSaveTemplateName}
                className="px-4 py-2 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors">
                저장
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 시뮬레이터 오버레이 */}
      {isSimulatorOpen && selectedNodeKey && (
        <SimulatorContainer
          startNodeKey={selectedNodeKey}
          onClose={handleCloseSimulator}
        />
      )}
    </div>
  );
}

export default App;
