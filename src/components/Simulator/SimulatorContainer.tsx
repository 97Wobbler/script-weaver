/**
 * STORY-002: 플로우 시뮬레이터 컨테이너
 * 
 * 플레이 모드를 관리하고 dialogue.html iframe을 통합합니다.
 */

import React, { useState, useCallback, useEffect, useRef } from "react";
import { useEditorStore } from "../../store/editorStore";
import { useLocalizationStore } from "../../store/localizationStore";
import DialogueIframe from "./DialogueIframe";
import EventSnackbar from "./EventSnackbar";
import SimulatorToolbar from "./SimulatorToolbar";
import ConditionSelector from "./ConditionSelector";
import type { EditorNodeWrapper, EventNodeWrapper, NodeWrapper, ConditionRouterNodeWrapper, SceneNodeWrapper } from "../../types/dialogue";
import { normalizeOnShowChips } from "../../utils/onShowChips";

// 시뮬레이터용 onEnter 이벤트 계산 (이벤트 노드 연결 기반)
function getOnEnterEvent(
  dialogueNode: EditorNodeWrapper,
  allNodes: { [nodeKey: string]: NodeWrapper }
): { eventKey: string; eventNodeKey: string } | null {
  // 이벤트 노드의 childNodeKey가 이 대화 노드를 가리키는 경우
  for (const node of Object.values(allNodes || {})) {
    if (node.nodeType === "event") {
      const eventNode = node as EventNodeWrapper;
      if (eventNode.childNodeKey === dialogueNode.nodeKey) {
        return {
          eventKey: eventNode.event?.eventKey || "(이벤트 키 없음)",
          eventNodeKey: eventNode.nodeKey,
        };
      }
    }
  }
  return null;
}

// 시뮬레이터용 onExit 이벤트 계산 (이벤트 노드 연결 기반)
function getOnExitEvent(
  dialogueNode: EditorNodeWrapper,
  allNodes: { [nodeKey: string]: NodeWrapper }
): { eventKey: string; eventNodeKey: string } | null {
  // TextDialogue의 경우: nextNodeKey가 이벤트 노드를 가리키고, 그 이벤트에 자식이 없는 경우
  if (dialogueNode.dialogue.type === "text" && dialogueNode.dialogue.nextNodeKey) {
    const nextNode = allNodes[dialogueNode.dialogue.nextNodeKey];
    if (nextNode?.nodeType === "event") {
      const eventNode = nextNode as EventNodeWrapper;
      if (!eventNode.childNodeKey) {
        return {
          eventKey: eventNode.event?.eventKey || "(이벤트 키 없음)",
          eventNodeKey: eventNode.nodeKey,
        };
      }
    }
  }

  // ChoiceDialogue의 경우: 첫 번째 선택지만 확인 (단순화)
  if (dialogueNode.dialogue.type === "choice" && dialogueNode.dialogue.choices) {
    const firstChoice = Object.values(dialogueNode.dialogue.choices)[0];
    if (firstChoice?.nextNodeKey) {
      const nextNode = allNodes[firstChoice.nextNodeKey];
      if (nextNode?.nodeType === "event") {
        const eventNode = nextNode as EventNodeWrapper;
        if (!eventNode.childNodeKey) {
          return {
            eventKey: eventNode.event?.eventKey || "(이벤트 키 없음)",
            eventNodeKey: eventNode.nodeKey,
          };
        }
      }
    }
  }

  return null;
}

interface SimulatorContainerProps {
  startNodeKey: string;
  onClose: () => void;
}

interface PendingEvent {
  type: "onEnter" | "onExit" | "onTrySkip" | "onSubmit";
  eventKey: string;
  onConfirm: () => void;
}

interface SimulatorDialogueData {
  type: "text" | "choice" | "input";
  speakerKey?: string;
  textKey?: string;
  nextNodeKey?: string;
  isSkippable?: boolean;
  speed?: string;
  choices?: Record<
    string,
    {
      textKey: string;
      nextNodeKey: string;
      onSelectCallbackKey?: string;
      params?: unknown[];
    }
  >;
  shuffle?: boolean;
  placeholder?: string;
  maxLength?: number;
  pattern?: string;
  characterImages?: {
    left?: { imageUrl: string };
    right?: { imageUrl: string };
  };
}

export default function SimulatorContainer({ startNodeKey, onClose }: SimulatorContainerProps) {
  const { nodes } = useEditorStore();
  const localizationStore = useLocalizationStore();
  
  const [currentNodeKey, setCurrentNodeKey] = useState<string | null>(startNodeKey);
  const [pendingEvent, setPendingEvent] = useState<PendingEvent | null>(null);
  const [showToast, setShowToast] = useState<{ message: string; visible: boolean }>({ message: "", visible: false });
  const [isHidden, setIsHidden] = useState(true); // 대화창 초기 상태: 숨김 (첫 대화 로드 후 표시)
  const [pendingCondition, setPendingCondition] = useState<{
    routerWrapper: ConditionRouterNodeWrapper;
    conditionOptions: Array<{ key: string; description: string; nextTarget: import("../../types/dialogue").DialogueTarget }>;
    hasDefaultTarget: boolean;
    inputValue?: string;
  } | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const isInitializedRef = useRef(false); // 초기 로드 완료 여부
  const showDialogueRef = useRef<(nodeKey: string, skipOnEnter?: boolean) => void>(() => {}); // showDialogue 참조

  // 콘솔 로그 출력
  const logHistory = useCallback((message: string) => {
    console.log(`[시뮬레이션] ${message}`);
  }, []);

  // 노드에서 대화 데이터 추출 및 변환
  const getDialogueData = useCallback((nodeKey: string) => {
    const node = nodes[nodeKey];
    if (!node || node.nodeType !== "dialogue") {
      console.warn(`[시뮬레이션] 노드가 없거나 대화 노드가 아닙니다: ${nodeKey}`);
      return null;
    }

    const dialogueNode = node as EditorNodeWrapper;
    const dialogue = dialogueNode.dialogue;
    const localizationData = localizationStore.localizationData;

    // dialogue.html 형식으로 변환
    const dialogueData: SimulatorDialogueData = {
      type: dialogue.type,
    };

    // speakerKey, textKey 설정 (키가 있으면 설정, 없으면 빈 문자열)
    if (dialogue.speakerKeyRef) {
      dialogueData.speakerKey = dialogue.speakerKeyRef;
      if (!localizationData[dialogue.speakerKeyRef]) {
        console.warn(`[시뮬레이션] speakerKey에 대한 로컬라이징 데이터가 없습니다: ${dialogue.speakerKeyRef}`);
      }
    }

    if (dialogue.textKeyRef) {
      dialogueData.textKey = dialogue.textKeyRef;
      if (!localizationData[dialogue.textKeyRef]) {
        console.warn(`[시뮬레이션] textKey에 대한 로컬라이징 데이터가 없습니다: ${dialogue.textKeyRef}`);
      }
    } else {
      console.warn(`[시뮬레이션] textKeyRef가 없습니다: ${nodeKey}`);
    }

    // TextDialogue
    if (dialogue.type === "text") {
      if (dialogue.nextNodeKey) {
        dialogueData.nextNodeKey = dialogue.nextNodeKey;
      }
      if (dialogue.isSkippable !== undefined) {
        dialogueData.isSkippable = dialogue.isSkippable;
      }
      if ("speed" in dialogue && dialogue.speed) {
        dialogueData.speed = dialogue.speed;
      }
    }

    // ChoiceDialogue
    if (dialogue.type === "choice" && dialogue.choices) {
      const choices: SimulatorDialogueData["choices"] = {};
      Object.entries(dialogue.choices).forEach(([choiceKey, choice]) => {
        const choiceWithParams = choice as typeof choice & { params?: unknown[] };
        choices[choiceKey] = {
          textKey: choice.textKeyRef || "",
          nextNodeKey: choice.nextNodeKey,
          onSelectCallbackKey: choice.onSelectedCallbackKey,
          params: choiceWithParams.params,
        };
      });
      dialogueData.choices = choices;
      if ("shuffle" in dialogue && dialogue.shuffle !== undefined) {
        dialogueData.shuffle = dialogue.shuffle;
      }
      if ("speed" in dialogue && dialogue.speed) {
        dialogueData.speed = dialogue.speed;
      }
    }

    // InputDialogue (v3.0)
    if (dialogue.type === "input") {
      // 입력 필드 속성
      if (dialogue.placeholder) {
        dialogueData.placeholder = dialogue.placeholder;
      }
      if (dialogue.maxLength) {
        dialogueData.maxLength = dialogue.maxLength;
      }
      if (dialogue.pattern) {
        dialogueData.pattern = dialogue.pattern;
      }
      // nextTarget은 시뮬레이터에서 직접 처리 (submit 메시지에서)
      if (dialogue.isSkippable !== undefined) {
        dialogueData.isSkippable = dialogue.isSkippable;
      }
      if ("speed" in dialogue && dialogue.speed) {
        dialogueData.speed = dialogue.speed;
      }
    }

    // characterImages
    if ("characterImages" in dialogue && dialogue.characterImages) {
      dialogueData.characterImages = dialogue.characterImages;
    }

    return dialogueData;
  }, [nodes, localizationStore.localizationData]);

  // onEnter 이벤트 처리
  // onEnter는 대화 표시 전에 발생하므로, 대화창은 아직 표시되지 않은 상태에서 스낵바 표시
  const handleOnEnter = useCallback((dialogueNode: EditorNodeWrapper, onContinue: () => void) => {
    const onEnterInfo = getOnEnterEvent(dialogueNode, nodes);
    if (onEnterInfo && onEnterInfo.eventKey && onEnterInfo.eventKey !== "(이벤트 키 없음)") {
      // 대화창은 아직 표시되지 않은 상태이므로 fadeOut 불필요
      setPendingEvent({
        type: "onEnter",
        eventKey: onEnterInfo.eventKey,
        onConfirm: () => {
          // 스낵바 확인 → fadeIn → 대화 표시
          setPendingEvent(null); // 스낵바 클리어
          setIsHidden(false);
          onContinue();
        },
      });
      logHistory(`onEnter 이벤트: ${onEnterInfo.eventKey}`);
    } else {
      onContinue();
    }
  }, [nodes, logHistory]);

  // onExit 이벤트 처리
  // onExit는 대화 종료 후 발생하므로, 대화창 fadeOut → 스낵바 → 확인 → 종료
  const handleOnExit = useCallback((dialogueNode: EditorNodeWrapper, onContinue: () => void) => {
    const onExitInfo = getOnExitEvent(dialogueNode, nodes);
    if (onExitInfo && onExitInfo.eventKey && onExitInfo.eventKey !== "(이벤트 키 없음)") {
      // 대화창 fadeOut
      setIsHidden(true);
      // fadeOut 후 스낵바 표시
      setTimeout(() => {
        setPendingEvent({
          type: "onExit",
          eventKey: onExitInfo.eventKey,
          onConfirm: () => {
            onClose();
          },
        });
      }, 300); // fadeOut 애니메이션 시간 (0.3초)
      logHistory(`onExit 이벤트: ${onExitInfo.eventKey}`);
    } else {
      onContinue();
    }
  }, [nodes, logHistory, onClose]);

  // onShow 이벤트 처리 (토스트)
  const handleOnShow = useCallback((dialogueNode: EditorNodeWrapper) => {
    const chips = normalizeOnShowChips(dialogueNode.dialogue.onShow);
    chips.forEach((chip, index) => {
      if (!chip.eventKey) {
        logHistory(`onShow 이벤트[${index + 1}/${chips.length}]: 빈 이벤트 키 건너뜀`);
        return;
      }
      const message =
        chips.length > 1
          ? `onShow 이벤트[${index + 1}/${chips.length}]: ${chip.eventKey}`
          : `onShow 이벤트: ${chip.eventKey}`;
      setShowToast({ message, visible: true });
      setTimeout(() => {
        setShowToast((prev) => ({ ...prev, visible: false }));
      }, 3000);
      logHistory(message);
    });
  }, [logHistory]);

  const completeAtEndNode = useCallback((endNodeKey: string, fromKey?: string) => {
    setPendingEvent(null);
    setPendingCondition(null);
    setIsHidden(true);
    logHistory(`End node reached: ${endNodeKey}${fromKey ? ` (from ${fromKey})` : ""}`);
    onClose();
  }, [logHistory, onClose]);

  // onTrySkip 케이스 판별 및 처리
  // onTrySkip는 스킵 시도 시 발생하므로, 대화창 fadeOut → 스낵바 → 확인 → 다음 동작
  const handleOnTrySkip = useCallback((dialogueNode: EditorNodeWrapper, onContinue: () => void) => {
    if (!dialogueNode.dialogue.onTrySkipTarget) {
      // onTrySkip 연결이 없으면 시뮬레이션 종료
      onClose();
      return;
    }

    const { targetType, targetKey } = dialogueNode.dialogue.onTrySkipTarget;
    const targetNode = nodes[targetKey];

    // 대화창 숨김 (즉시)
    setIsHidden(true);

    if (targetType === "event") {
      const eventNode = targetNode as EventNodeWrapper;
      const eventKey = eventNode.event?.eventKey || "(이벤트 키 없음)";

      if (!eventNode.childNodeKey) {
        // 케이스 1: 이벤트만 연결
        setPendingEvent({
          type: "onTrySkip",
          eventKey,
          onConfirm: () => {
            onClose();
          },
        });
        logHistory(`onTrySkip 이벤트 (이벤트만): ${eventKey}`);
      } else {
        // 케이스 2: 이벤트 + 대사 연결
        const currentKey = currentNodeKey; // 클로저 문제 방지
        setPendingEvent({
          type: "onTrySkip",
          eventKey,
          onConfirm: () => {
            setPendingEvent(null); // 스낵바 클리어
            const nextNodeKey = eventNode.childNodeKey;
            if (nextNodeKey && nodes[nextNodeKey]?.nodeType === "end") {
              completeAtEndNode(nextNodeKey, eventNode.nodeKey);
            } else if (nextNodeKey) {
              setCurrentNodeKey(nextNodeKey);
              showDialogueRef.current(nextNodeKey, true); // 새 대화 로드 (내부에서 setIsHidden(false) 호출)
              logHistory(`노드 이동: ${currentKey} → ${nextNodeKey} (onTrySkip)`);
            }
          },
        });
        logHistory(`onTrySkip 이벤트 (이벤트+대사): ${eventKey}`);
      }
    } else if (targetType === "dialogue") {
      // 케이스 3: 대사만 연결 (스낵바 없이 바로 다음 대사로)
      const currentKey = currentNodeKey; // 클로저 문제 방지
      const nextNodeKey = targetKey;
      setCurrentNodeKey(nextNodeKey);
      showDialogueRef.current(nextNodeKey, true); // 새 대화 로드 (내부에서 setIsHidden(false) 호출)
      logHistory(`노드 이동: ${currentKey} → ${nextNodeKey} (onTrySkip - 대사만)`);
      onContinue();
    } else if (targetType === "end") {
      completeAtEndNode(targetKey, currentNodeKey || dialogueNode.nodeKey);
    }
  }, [nodes, currentNodeKey, logHistory, onClose, completeAtEndNode]);

  // Target으로 이동하는 헬퍼 함수
  const navigateToTarget = useCallback((target: import("../../types/dialogue").DialogueTarget, fromKey: string) => {
    if (target.targetType === "dialogue") {
      // 대화 노드로 이동
      const targetNode = nodes[target.targetKey];
      if (targetNode && targetNode.nodeType === "dialogue") {
        setCurrentNodeKey(target.targetKey);
        showDialogueRef.current(target.targetKey, true);
        logHistory(`노드 이동: ${fromKey} → ${target.targetKey} (ConditionRouter → Dialogue)`);
      } else {
        logHistory(`경고: 대상 노드를 찾을 수 없습니다: ${target.targetKey}`);
      }
    } else if (target.targetType === "event") {
      // 이벤트 노드 처리
      const eventNode = nodes[target.targetKey];
      if (eventNode && eventNode.nodeType === "event") {
        const eventWrapper = eventNode as EventNodeWrapper;
        const eventKey = eventWrapper.event?.eventKey || "(이벤트 키 없음)";

        if (!eventWrapper.childNodeKey) {
          // 이벤트만 있고 종료
          setPendingEvent({
            type: "onSubmit",
            eventKey,
            onConfirm: () => {
              onClose();
            },
          });
          logHistory(`ConditionRouter → 이벤트 (이벤트만): ${eventKey}`);
        } else {
          // 이벤트 + 대사 연결
          setPendingEvent({
            type: "onSubmit",
            eventKey,
            onConfirm: () => {
              setPendingEvent(null);
              const nextNodeKey = eventWrapper.childNodeKey;
              if (nextNodeKey) {
                setCurrentNodeKey(nextNodeKey);
                showDialogueRef.current(nextNodeKey, true);
                logHistory(`노드 이동: ${fromKey} → ${nextNodeKey} (ConditionRouter → 이벤트 → 대사)`);
              }
            },
          });
          logHistory(`ConditionRouter → 이벤트 (이벤트+대사): ${eventKey}`);
        }
      } else {
        logHistory(`경고: 대상 이벤트 노드를 찾을 수 없습니다: ${target.targetKey}`);
      }
    } else if (target.targetType === "condition-router") {
      // ConditionRouterNode → ConditionRouterNode 연결은 금지되어 있지만, 시뮬레이터에서는 경고만 표시
      logHistory(`경고: ConditionRouterNode → ConditionRouterNode 연결은 금지되어 있습니다: ${target.targetKey}`);
    } else if (target.targetType === "end") {
      completeAtEndNode(target.targetKey, fromKey);
    }
  }, [nodes, logHistory, onClose, completeAtEndNode]);

  // ConditionRouterNode 처리 (v3.0)
  const handleConditionRouter = useCallback((routerWrapper: ConditionRouterNodeWrapper, inputValue?: string) => {
    const router = routerWrapper.router;
    const conditionKeys = Object.keys(router.conditions);
    const currentKey = routerWrapper.nodeKey;

    logHistory(`ConditionRouterNode 도달: ${currentKey}${inputValue ? ` (입력값: "${inputValue}")` : ""}`);

    if (conditionKeys.length === 0) {
      // 조건이 없으면 defaultNextTarget으로 이동
      if (router.defaultNextTarget) {
        const target = router.defaultNextTarget;
        navigateToTarget(target, currentKey);
      } else {
        logHistory(`경고: ConditionRouterNode에 조건이 없고 defaultNextTarget도 없습니다: ${currentKey}`);
        onClose();
      }
      return;
    }

    // 조건 판별 시뮬레이션: 사용자에게 조건 선택하게 하기
    // 실제 게임에서는 개발자가 구현한 로직으로 판별하지만, 시뮬레이터에서는 description 기반으로 선택
    const conditionOptions = conditionKeys.map((key) => {
      const condition = router.conditions[key];
      return {
        key,
        description: condition.description || `조건`,
        nextTarget: condition.nextTarget,
      };
    });

    // 조건 선택 UI 표시
    setPendingCondition({
      routerWrapper,
      conditionOptions,
      hasDefaultTarget: !!router.defaultNextTarget,
      inputValue,
    });
  }, [logHistory, onClose, navigateToTarget]);

  // 조건 선택 핸들러
  const handleConditionSelect = useCallback((selectedIndex: number) => {
    if (!pendingCondition) return;

    const { routerWrapper, conditionOptions } = pendingCondition;
    const router = routerWrapper.router;
    const currentKey = routerWrapper.nodeKey;

    setPendingCondition(null);

    if (selectedIndex < conditionOptions.length) {
      // 선택된 조건의 nextTarget으로 이동
      const selectedCondition = conditionOptions[selectedIndex];
      if (selectedCondition.nextTarget) {
        logHistory(`조건 선택: ${selectedCondition.description}`);
        navigateToTarget(selectedCondition.nextTarget, currentKey);
      } else {
        logHistory(`경고: 선택된 조건에 nextTarget이 없습니다: ${selectedCondition.key}`);
      }
    } else {
      // 기본 연결 (모든 조건 불일치)
      if (router.defaultNextTarget) {
        logHistory(`기본 연결 선택 (모든 조건 불일치)`);
        navigateToTarget(router.defaultNextTarget, currentKey);
      } else {
        logHistory(`경고: 기본 연결이 설정되지 않았습니다: ${currentKey}`);
        onClose();
      }
    }
  }, [pendingCondition, navigateToTarget, logHistory, onClose]);

  // 조건 선택 취소 핸들러
  const handleConditionCancel = useCallback(() => {
    logHistory(`조건 선택 취소됨`);
    setPendingCondition(null);
    onClose();
  }, [logHistory, onClose]);

  // 대화 노드 표시
  const showDialogue = useCallback((nodeKey: string, skipOnEnter = false) => {
    const node = nodes[nodeKey];
    if (!node || node.nodeType !== "dialogue") {
      console.warn(`[시뮬레이션] 노드가 없거나 대화 노드가 아닙니다: ${nodeKey}`);
      return;
    }

    const dialogueNode = node as EditorNodeWrapper;
    const dialogueData = getDialogueData(nodeKey);
    if (!dialogueData) {
      console.warn(`[시뮬레이션] 대화 데이터를 생성할 수 없습니다: ${nodeKey}`);
      return;
    }

    console.log(`[시뮬레이션] 대화 표시: ${nodeKey}`, dialogueData);
    console.log(`[시뮬레이션] 로컬라이징 데이터:`, localizationStore.localizationData);

    // onEnter 처리 (skipOnEnter가 true이면 스킵 - 이미 처리된 경우)
    const proceedWithDialogue = () => {
      // iframe이 로드될 때까지 대기
      const sendMessage = () => {
        if (iframeRef.current?.contentWindow) {
          try {
            const message = {
              type: "init",
              localizeContainer: localizationStore.localizationData,
              playerName: "테스트 플레이어",
              isMobile: false,
              isTablet: false,
              dialogue: dialogueData,
            };
            console.log(`[시뮬레이션] postMessage 전송:`, message);
            iframeRef.current.contentWindow.postMessage(message, "*");
            // setIsHidden(false)는 WidgetRearrange 메시지를 받으면 호출됨
          } catch (error) {
            console.error(`[시뮬레이션] postMessage 전송 실패:`, error);
            // 재시도
            setTimeout(sendMessage, 200);
          }
        } else {
          console.warn(`[시뮬레이션] iframe contentWindow가 없습니다. 재시도...`);
          setTimeout(sendMessage, 200);
        }
      };

      // iframe 로드 대기 (최대 5초)
      let retryCount = 0;
      const maxRetries = 25; // 5초 (200ms * 25)
      
      const checkAndSend = () => {
        if (iframeRef.current?.contentWindow) {
          // contentWindow가 있고, document.readyState가 'complete'인지 확인
          try {
            const iframeDoc = iframeRef.current.contentWindow.document;
            if (iframeDoc.readyState === 'complete') {
              sendMessage();
            } else {
              iframeRef.current.contentWindow.addEventListener('load', sendMessage, { once: true });
            }
          } catch {
            // cross-origin 에러 무시하고 그냥 전송 시도
            sendMessage();
          }
        } else {
          retryCount++;
          if (retryCount < maxRetries) {
            setTimeout(checkAndSend, 200);
          } else {
            console.error(`[시뮬레이션] iframe 로드 타임아웃`);
          }
        }
      };

      // 바로 체크 시작 (지연 없음)
      checkAndSend();

      // onShow 처리 (대화 시작 시)
      handleOnShow(dialogueNode);
    };

    if (skipOnEnter) {
      // onEnter가 이미 처리된 경우 바로 대화 표시
      proceedWithDialogue();
    } else {
      // onEnter 처리
      handleOnEnter(dialogueNode, proceedWithDialogue);
    }
  }, [nodes, getDialogueData, handleOnEnter, handleOnShow, localizationStore.localizationData]);

  // showDialogueRef 업데이트 (handleOnTrySkip에서 순환 참조 문제 방지)
  showDialogueRef.current = showDialogue;

  // 다음 노드로 이동
  const handleNext = useCallback(() => {
    if (!currentNodeKey) return;

    const node = nodes[currentNodeKey];
    if (!node || node.nodeType !== "dialogue") return;

    const dialogueNode = node as EditorNodeWrapper;
    const dialogue = dialogueNode.dialogue;
    const currentKey = currentNodeKey; // 클로저 문제 방지를 위해 현재 값 저장

    if (dialogue.type === "text" && dialogue.nextNodeKey) {
      const nextNodeKey = dialogue.nextNodeKey;
      const nextNode = nodes[nextNodeKey];
      
      // 현재 대화의 onExit 이벤트 확인 (마지막 대화가 아닌 경우에도 onExit가 있을 수 있음)
      const onExitInfo = getOnExitEvent(dialogueNode, nodes);
      const hasOnExit = onExitInfo && onExitInfo.eventKey && onExitInfo.eventKey !== "(이벤트 키 없음)";

      // 대화창 숨김 (즉시)
      setIsHidden(true);

      // 다음 노드 처리 함수
        const processNextNode = (targetNextNodeKey: string, targetNextNode: NodeWrapper | undefined) => {
        if (targetNextNode?.nodeType === "event") {
          const eventNode = targetNextNode as EventNodeWrapper;
          if (eventNode.childNodeKey) {
            // 이벤트 노드를 거쳐 다음 대사로: 스낵바 표시 → 확인 → 다음 대화
            const eventKey = eventNode.event?.eventKey || "(이벤트 키 없음)";
            setPendingEvent({
              type: "onEnter", // 두 대화 사이 이벤트는 다음 대화의 onEnter로 취급
              eventKey,
              onConfirm: () => {
                setPendingEvent(null); // 스낵바 클리어
                const targetNodeKey = eventNode.childNodeKey;
                if (targetNodeKey && nodes[targetNodeKey]?.nodeType === "end") {
                  completeAtEndNode(targetNodeKey, eventNode.nodeKey);
                } else if (targetNodeKey) {
                  setCurrentNodeKey(targetNodeKey);
                  showDialogue(targetNodeKey, true); // 새 대화 로드 (내부에서 setIsHidden(false) 호출)
                  logHistory(`노드 이동: ${currentKey} → ${targetNodeKey} (이벤트 경유)`);
                }
              },
            });
            logHistory(`두 대화 사이 이벤트: ${eventKey}`);
          } else {
            // 이벤트만 있고 종료
            onClose();
          }
        } else if (targetNextNode?.nodeType === "dialogue") {
          // 다음 대화 노드로: onEnter 이벤트 확인 → 스낵바 또는 바로 다음 대화
          const nextDialogueNode = targetNextNode as EditorNodeWrapper;
          const onEnterInfo = getOnEnterEvent(nextDialogueNode, nodes);
          
          if (onEnterInfo && onEnterInfo.eventKey && onEnterInfo.eventKey !== "(이벤트 키 없음)") {
            // 다음 대화에 onEnter 이벤트가 있는 경우: 스낵바 표시 → 확인 → 다음 대화
            setPendingEvent({
              type: "onEnter",
              eventKey: onEnterInfo.eventKey,
              onConfirm: () => {
                setPendingEvent(null); // 스낵바 클리어
                setCurrentNodeKey(targetNextNodeKey);
                showDialogue(targetNextNodeKey, true); // 새 대화 로드 (내부에서 setIsHidden(false) 호출)
                logHistory(`노드 이동: ${currentKey} → ${targetNextNodeKey}`);
              },
            });
          } else {
            // 다음 대화에 onEnter 이벤트가 없는 경우: 바로 다음 대화
            setPendingEvent(null); // 스낵바 클리어
            setCurrentNodeKey(targetNextNodeKey);
            showDialogue(targetNextNodeKey, true); // 새 대화 로드 (내부에서 setIsHidden(false) 호출)
            logHistory(`노드 이동: ${currentKey} → ${targetNextNodeKey}`);
          }
        } else if (targetNextNode?.nodeType === "condition-router") {
          // 텍스트 노드에서 바로 ConditionRouterNode로 이어지는 경우
          const routerWrapper = targetNextNode as ConditionRouterNodeWrapper;
          handleConditionRouter(routerWrapper);
        } else if (targetNextNode?.nodeType === "end") {
          completeAtEndNode(targetNextNodeKey, currentKey);
        }
      };

      // 현재 대화에 onExit 이벤트가 있는 경우: 스낵바 표시 → 확인 → 다음 처리
      if (hasOnExit) {
        setPendingEvent({
          type: "onExit",
          eventKey: onExitInfo.eventKey,
          onConfirm: () => {
            // onExit 확인 후 다음 노드 처리
            processNextNode(nextNodeKey, nextNode);
          },
        });
        logHistory(`onExit 이벤트: ${onExitInfo.eventKey}`);
      } else {
        // onExit 이벤트가 없으면 바로 다음 노드 처리
        processNextNode(nextNodeKey, nextNode);
      }
    } else if (dialogue.type === "text" && !dialogue.nextNodeKey) {
      // 다음 노드가 없으면 종료: fadeOut → onExit 스낵바 → 확인 → 종료
      setIsHidden(true);
      handleOnExit(dialogueNode, () => {
        onClose();
      });
    }
  }, [currentNodeKey, nodes, handleOnExit, logHistory, onClose, showDialogue, handleConditionRouter, completeAtEndNode]);

  // 선택지 선택
  const handleSelectOption = useCallback((optionId: string) => {
    if (!currentNodeKey) return;

    const node = nodes[currentNodeKey];
    if (!node || node.nodeType !== "dialogue") return;

    const dialogueNode = node as EditorNodeWrapper;
    const dialogue = dialogueNode.dialogue;
    const currentKey = currentNodeKey; // 클로저 문제 방지를 위해 현재 값 저장

    if (dialogue.type === "choice" && dialogue.choices) {
      const choice = dialogue.choices[optionId];
      if (choice?.nextNodeKey) {
        // onSelectedCallbackKey 토스트 (선택적)
        if (choice.onSelectedCallbackKey) {
          setShowToast({ message: `onSelectedCallbackKey: ${choice.onSelectedCallbackKey}`, visible: true });
          setTimeout(() => {
            setShowToast((prev) => ({ ...prev, visible: false }));
          }, 2000);
          logHistory(`onSelectedCallbackKey: ${choice.onSelectedCallbackKey}`);
        }

        // 현재 대화의 onExit 이벤트 확인
        const onExitInfo = getOnExitEvent(dialogueNode, nodes);
        const hasOnExit = onExitInfo && onExitInfo.eventKey && onExitInfo.eventKey !== "(이벤트 키 없음)";

        // 대화창 숨김 (즉시)
        setIsHidden(true);

        const nextNodeKey = choice.nextNodeKey;
        const nextNode = nodes[nextNodeKey];
        
        // 다음 노드 처리 함수
        const processNextNodeAfterChoice = (targetNextNodeKey: string, targetNextNode: NodeWrapper | undefined) => {
          if (targetNextNode?.nodeType === "event") {
            const eventNode = targetNextNode as EventNodeWrapper;
            if (eventNode.childNodeKey) {
              // 이벤트 노드를 거쳐 다음 대사로: 스낵바 표시 → 확인 → 다음 대화
              const eventKey = eventNode.event?.eventKey || "(이벤트 키 없음)";
              setPendingEvent({
                type: "onEnter",
                eventKey,
                onConfirm: () => {
                  setPendingEvent(null); // 스낵바 클리어
                  const targetNodeKey = eventNode.childNodeKey;
                  if (targetNodeKey && nodes[targetNodeKey]?.nodeType === "end") {
                    completeAtEndNode(targetNodeKey, eventNode.nodeKey);
                  } else if (targetNodeKey) {
                    setCurrentNodeKey(targetNodeKey);
                    showDialogue(targetNodeKey, true); // 새 대화 로드 (내부에서 setIsHidden(false) 호출)
                    logHistory(`노드 이동: ${currentKey} → ${targetNodeKey} (선택지 → 이벤트 → 대사)`);
                  }
                },
              });
              logHistory(`두 대화 사이 이벤트: ${eventKey}`);
            } else {
              onClose();
            }
          } else if (targetNextNode?.nodeType === "dialogue") {
            // 다음 대화 노드로: onEnter 이벤트 확인 → 스낵바 또는 바로 다음 대화
            const nextDialogueNode = targetNextNode as EditorNodeWrapper;
            const onEnterInfo = getOnEnterEvent(nextDialogueNode, nodes);
            
            if (onEnterInfo && onEnterInfo.eventKey && onEnterInfo.eventKey !== "(이벤트 키 없음)") {
              setPendingEvent({
                type: "onEnter",
                eventKey: onEnterInfo.eventKey,
                onConfirm: () => {
                  setPendingEvent(null); // 스낵바 클리어
                  setCurrentNodeKey(targetNextNodeKey);
                  showDialogue(targetNextNodeKey, true); // 새 대화 로드 (내부에서 setIsHidden(false) 호출)
                  logHistory(`노드 이동: ${currentKey} → ${targetNextNodeKey} (선택지)`);
                },
              });
            } else {
              setPendingEvent(null); // 스낵바 클리어
              setCurrentNodeKey(targetNextNodeKey);
              showDialogue(targetNextNodeKey, true); // 새 대화 로드 (내부에서 setIsHidden(false) 호출)
              logHistory(`노드 이동: ${currentKey} → ${targetNextNodeKey} (선택지)`);
            }
          } else if (targetNextNode?.nodeType === "condition-router") {
            // 선택지에서 ConditionRouterNode로 이어지는 경우
            const routerWrapper = targetNextNode as ConditionRouterNodeWrapper;
            handleConditionRouter(routerWrapper);
          } else if (targetNextNode?.nodeType === "end") {
            completeAtEndNode(targetNextNodeKey, currentKey);
          }
        };

        // onExit 이벤트가 있는 경우: 스낵바 표시 → 확인 → 다음 처리
        if (hasOnExit) {
          setPendingEvent({
            type: "onExit",
            eventKey: onExitInfo.eventKey,
            onConfirm: () => {
              processNextNodeAfterChoice(nextNodeKey, nextNode);
            },
          });
          logHistory(`onExit 이벤트: ${onExitInfo.eventKey}`);
        } else {
          // onExit 이벤트가 없으면 바로 다음 노드 처리
          processNextNodeAfterChoice(nextNodeKey, nextNode);
        }
      }
    }
  }, [currentNodeKey, nodes, logHistory, onClose, showDialogue, handleConditionRouter, completeAtEndNode]);

  // 스킵 요청 처리
  const handleRequestSkip = useCallback(() => {
    if (!currentNodeKey) return;

    const node = nodes[currentNodeKey];
    if (!node || node.nodeType !== "dialogue") return;

    const dialogueNode = node as EditorNodeWrapper;
    const dialogue = dialogueNode.dialogue;

    // isSkippable 체크
    if (dialogue.isSkippable === false) {
      // 스킵 불가
      return;
    }

    // onTrySkip 처리
    handleOnTrySkip(dialogueNode, () => {
      // 케이스 3 (대사만)의 경우 이미 handleOnTrySkip에서 처리됨
    });
  }, [currentNodeKey, nodes, handleOnTrySkip]);

  // iframe 메시지 핸들러
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      // 보안: 같은 origin에서만 메시지 수신 (개발 환경에서는 "*" 허용)
      // dialogue.html에서 오는 메시지만 처리 (origin 체크는 개발 환경에서는 생략)
      if (event.data?.type) {
        console.log(`[시뮬레이션] 메시지 수신:`, event.data.type, event.data);
        switch (event.data.type) {
          case "next":
            handleNext();
            break;
          case "selectOption":
            if (event.data.optionId) {
              handleSelectOption(event.data.optionId);
            }
            break;
          case "submit": {
            // InputDialogue 처리 (v3.0)
            if (!currentNodeKey) break;
            const inputNode = nodes[currentNodeKey];
            if (!inputNode || inputNode.nodeType !== "dialogue") break;
            const inputDialogueNode = inputNode as EditorNodeWrapper;
            const inputDialogue = inputDialogueNode.dialogue;
            if (inputDialogue.type !== "input") break;

            const inputContent = event.data.content || "";
            logHistory(`InputDialogue 제출: "${inputContent}"`);

            // nextTarget 처리
            if (inputDialogue.nextTarget) {
              const target = inputDialogue.nextTarget;
              const currentKey = currentNodeKey;

              if (target.targetType === "dialogue") {
                // 대화 노드로 이동
                const targetNode = nodes[target.targetKey];
                if (targetNode && targetNode.nodeType === "dialogue") {
                  setCurrentNodeKey(target.targetKey);
                  showDialogue(target.targetKey, true);
                  logHistory(`노드 이동: ${currentKey} → ${target.targetKey} (InputDialogue → Dialogue)`);
                } else {
                  logHistory(`경고: 대상 노드를 찾을 수 없습니다: ${target.targetKey}`);
                }
              } else if (target.targetType === "event") {
                // 이벤트 노드 처리
                const eventNode = nodes[target.targetKey];
                if (eventNode && eventNode.nodeType === "event") {
                  const eventWrapper = eventNode as EventNodeWrapper;
                  const eventKey = eventWrapper.event?.eventKey || "(이벤트 키 없음)";

                  if (!eventWrapper.childNodeKey) {
                    // 이벤트만 있고 종료
                    setPendingEvent({
                      type: "onSubmit",
                      eventKey,
                      onConfirm: () => {
                        onClose();
                      },
                    });
                    logHistory(`InputDialogue → 이벤트 (이벤트만): ${eventKey}`);
                  } else {
                    // 이벤트 + 대사 연결
                    setPendingEvent({
                      type: "onSubmit",
                      eventKey,
                      onConfirm: () => {
                        setPendingEvent(null);
                        const nextNodeKey = eventWrapper.childNodeKey;
                        if (nextNodeKey && nodes[nextNodeKey]?.nodeType === "end") {
                          completeAtEndNode(nextNodeKey, eventWrapper.nodeKey);
                        } else if (nextNodeKey) {
                          setCurrentNodeKey(nextNodeKey);
                          showDialogue(nextNodeKey, true);
                          logHistory(`노드 이동: ${currentKey} → ${nextNodeKey} (InputDialogue → 이벤트 → 대사)`);
                        }
                      },
                    });
                    logHistory(`InputDialogue → 이벤트 (이벤트+대사): ${eventKey}`);
                  }
                } else {
                  logHistory(`경고: 대상 이벤트 노드를 찾을 수 없습니다: ${target.targetKey}`);
                }
              } else if (target.targetType === "condition-router") {
                // ConditionRouterNode 처리 (v3.0)
                const routerNode = nodes[target.targetKey];
                if (routerNode && routerNode.nodeType === "condition-router") {
                  const routerWrapper = routerNode as ConditionRouterNodeWrapper;
                  handleConditionRouter(routerWrapper, inputContent);
                } else {
                  logHistory(`경고: ConditionRouterNode를 찾을 수 없습니다: ${target.targetKey}`);
                }
              } else if (target.targetType === "end") {
                completeAtEndNode(target.targetKey, currentKey);
              }
            } else {
              logHistory(`InputDialogue에 nextTarget이 설정되지 않았습니다.`);
            }
            break;
          }
          case "requestSkip":
            handleRequestSkip();
            break;
          case "requestInit":
            // dialogue.html이 초기화를 요청하는 경우 (로컬 테스트 모드)
            console.log(`[시뮬레이션] dialogue.html이 초기화를 요청했습니다.`);
            if (currentNodeKey) {
              showDialogue(currentNodeKey);
            }
            break;
          case "WidgetRearrange":
            // dialogue.html이 UI를 표시할 준비가 됨
            console.log(`[시뮬레이션] WidgetRearrange 수신 - 대화창 표시`);
            setIsHidden(false);
            break;
        }
      }
    };

    window.addEventListener("message", handleMessage);
    return () => {
      window.removeEventListener("message", handleMessage);
    };
  }, [handleNext, handleSelectOption, handleRequestSkip, logHistory, currentNodeKey, showDialogue, handleConditionRouter, nodes, onClose, completeAtEndNode]);

  // 시작 노드 표시 (초기 로드 시에만 실행)
  useEffect(() => {
    if (!isInitializedRef.current && startNodeKey) {
      isInitializedRef.current = true;
      
      const startNode = nodes[startNodeKey];
      if (!startNode) {
        logHistory(`경고: 시작 노드를 찾을 수 없습니다: ${startNodeKey}`);
        onClose();
        return;
      }

      // 이벤트 노드인 경우
      if (startNode.nodeType === "event") {
        const eventNode = startNode as EventNodeWrapper;
        const eventKey = eventNode.event?.eventKey || "(이벤트 키 없음)";
        
        if (eventNode.childNodeKey) {
          // onEnter 이벤트: childNodeKey가 있으면 해당 대화로부터 시작
          // 이벤트 스낵바 표시 → 확인 → 대화 시작 (일반 onEnter와 동일한 연출)
          setPendingEvent({
            type: "onEnter",
            eventKey,
            onConfirm: () => {
              setPendingEvent(null);
              if (eventNode.childNodeKey && nodes[eventNode.childNodeKey]?.nodeType === "end") {
                completeAtEndNode(eventNode.childNodeKey, startNodeKey);
              } else {
                setCurrentNodeKey(eventNode.childNodeKey!);
                showDialogue(eventNode.childNodeKey!, true); // onEnter는 이미 처리됨
              }
            },
          });
          logHistory(`이벤트 노드에서 시작 (onEnter): ${eventKey} → ${eventNode.childNodeKey}`);
        } else {
          // onExit 이벤트: childNodeKey가 없으면 스낵바만 표시
          setPendingEvent({
            type: "onExit",
            eventKey,
            onConfirm: () => {
              onClose();
            },
          });
          logHistory(`이벤트 노드에서 시작 (onExit): ${eventKey}`);
        }
        return;
      }

      // 씬 노드인 경우
      if (startNode.nodeType === "scene") {
        const sceneNode = startNode as SceneNodeWrapper;
        const sceneStartNodeKey = sceneNode.scene?.startNodeKey;
        
        if (!sceneStartNodeKey) {
          logHistory(`경고: 씬 노드에 startNodeKey가 없습니다: ${startNodeKey}`);
          setShowToast({ message: "씬 노드에 시작 노드가 설정되지 않았습니다.", visible: true });
          setTimeout(() => {
            setShowToast((prev) => ({ ...prev, visible: false }));
            onClose();
          }, 2000);
          return;
        }

        // 씬의 시작 노드 확인
        const sceneStartNode = nodes[sceneStartNodeKey];
        if (!sceneStartNode) {
          logHistory(`경고: 씬의 시작 노드를 찾을 수 없습니다: ${sceneStartNodeKey}`);
          onClose();
          return;
        }

        // 이벤트 노드인 경우: 이벤트 스낵바 표시 → 확인 → 대화 시작
        if (sceneStartNode.nodeType === "event") {
          const eventNode = sceneStartNode as EventNodeWrapper;
          const eventKey = eventNode.event?.eventKey || "(이벤트 키 없음)";
          
          if (eventNode.childNodeKey) {
            // 이벤트 → 대화 연결: onEnter 이벤트로 처리
            setPendingEvent({
              type: "onEnter",
              eventKey,
              onConfirm: () => {
                setPendingEvent(null);
                if (eventNode.childNodeKey && nodes[eventNode.childNodeKey]?.nodeType === "end") {
                  completeAtEndNode(eventNode.childNodeKey, sceneStartNodeKey);
                } else {
                  setCurrentNodeKey(eventNode.childNodeKey!);
                  showDialogue(eventNode.childNodeKey!, true); // onEnter는 이미 처리됨
                }
              },
            });
            logHistory(`씬 노드에서 시작 (이벤트 경유): ${startNodeKey} → ${sceneStartNodeKey} → ${eventNode.childNodeKey}`);
          } else {
            // 이벤트만 있고 종료
            setPendingEvent({
              type: "onExit",
              eventKey,
              onConfirm: () => {
                onClose();
              },
            });
            logHistory(`씬 노드에서 시작 (이벤트만): ${startNodeKey} → ${sceneStartNodeKey}`);
          }
          return;
        }

        // 대화 노드인 경우
        if (sceneStartNode.nodeType === "dialogue") {
          setCurrentNodeKey(sceneStartNodeKey);
          showDialogue(sceneStartNodeKey, false); // 초기 로드 시 onEnter 처리
          logHistory(`씬 노드에서 시작: ${startNodeKey} → ${sceneStartNodeKey}`);
          return;
        }

        if (sceneStartNode.nodeType === "end") {
          completeAtEndNode(sceneStartNodeKey, startNodeKey);
          return;
        }

        // 기타 노드 타입
        logHistory(`경고: 씬의 시작 노드가 지원되지 않는 타입입니다: ${sceneStartNode.nodeType}`);
        onClose();
        return;
      }

      // 조건 라우터 노드인 경우 (일반적으로 시작 노드로 선택되지 않지만 처리)
      if (startNode.nodeType === "condition-router") {
        const routerWrapper = startNode as ConditionRouterNodeWrapper;
        handleConditionRouter(routerWrapper);
        return;
      }

      // 대화 노드인 경우 (기본 처리)
      if (startNode.nodeType === "dialogue") {
        showDialogue(startNodeKey, false); // 초기 로드 시 onEnter 처리
        return;
      }

      if (startNode.nodeType === "end") {
        completeAtEndNode(startNodeKey);
        return;
      }

      // 알 수 없는 노드 타입
      logHistory("경고: 알 수 없는 노드 타입입니다.");
      onClose();
    }
  }, [startNodeKey, nodes, logHistory, onClose, handleConditionRouter, showDialogue, completeAtEndNode]); // 초기 로드 시에만 실행

  // 스낵바 확인 핸들러
  const handleSnackbarConfirm = useCallback(() => {
    if (pendingEvent) {
      pendingEvent.onConfirm();
      // setPendingEvent(null)은 onConfirm 내부에서 처리됨
    }
  }, [pendingEvent]);

  return (
    <div className="fixed inset-0 z-50 bg-black bg-opacity-50 flex flex-col">
      {/* 툴바 */}
      <SimulatorToolbar currentNodeKey={currentNodeKey} onClose={onClose} />

      {/* iframe 컨테이너 */}
      <div className={`flex-1 relative ${isHidden ? "hidden" : ""}`}>
        <DialogueIframe ref={iframeRef} />
      </div>

      {/* 스낵바 */}
      {pendingEvent && (
        <EventSnackbar
          eventType={pendingEvent.type}
          eventKey={pendingEvent.eventKey}
          onConfirm={handleSnackbarConfirm}
        />
      )}

      {/* 조건 선택 UI */}
      {pendingCondition && (
        <ConditionSelector
          conditionOptions={pendingCondition.conditionOptions}
          hasDefaultTarget={pendingCondition.hasDefaultTarget}
          onSelect={handleConditionSelect}
          onCancel={handleConditionCancel}
        />
      )}

      {/* 토스트 메시지 */}
      {showToast.visible && (
        <div className="fixed top-20 right-4 bg-blue-500 text-white px-4 py-2 rounded-md shadow-lg z-50">
          {showToast.message}
        </div>
      )}
    </div>
  );
}
