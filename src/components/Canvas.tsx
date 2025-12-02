import React, { useMemo, useCallback, useRef, useEffect } from "react";
import { ReactFlow, Background, Controls, MiniMap, useNodesState, useEdgesState, BackgroundVariant, applyNodeChanges, type Node, type Edge, type NodeChange, type Connection } from "reactflow";
import "reactflow/dist/style.css";
import TextNode from "./nodes/TextNode";
import ChoiceNode from "./nodes/ChoiceNode";
import InputNode from "./nodes/InputNode";
import ConditionRouterNode from "./nodes/ConditionRouterNode";
import SceneNode from "./nodes/SceneNode";
import EventNode from "./nodes/EventNode";
import { useEditorStore } from "../store/editorStore";
import type { EditorNodeWrapper, SceneNodeWrapper, EventNodeWrapper, ConditionRouterNodeWrapper, NodeWrapper } from "../types/dialogue";
import { collectNodes } from "../utils/layoutEngine";
import { convertEventChipToNode } from "../utils/dragDrop";
import {
  DocumentDuplicateIcon,
  TrashIcon,
  ClipboardIcon,
  Squares2X2Icon,
  ArrowsPointingOutIcon,
  PlayIcon,
} from "@heroicons/react/24/outline";

// React Flow nodeTypes는 컴포넌트 외부에서 정의하여 재생성 방지
const nodeTypes = {
  textNode: TextNode,
  choiceNode: ChoiceNode,
  inputNode: InputNode,
  conditionRouterNode: ConditionRouterNode,
  sceneNode: SceneNode,
  eventNode: EventNode,
};

// EditorNodeWrapper를 React Flow Node로 변환
const convertToReactFlowNode = (wrapper: EditorNodeWrapper, selectedKey?: string): Node => {
  let nodeType: string;
  if (wrapper.dialogue.type === "text") {
    nodeType = "textNode";
  } else if (wrapper.dialogue.type === "choice") {
    nodeType = "choiceNode";
  } else if (wrapper.dialogue.type === "input") {
    nodeType = "inputNode";
  } else {
    nodeType = "textNode"; // fallback
  }

  return {
    id: wrapper.nodeKey,
    type: nodeType,
    position: wrapper.position,
    selected: wrapper.nodeKey === selectedKey, // 선택 상태 설정
    className: "sw-node-animated",
    data: {
      nodeKey: wrapper.nodeKey,
      dialogue: wrapper.dialogue,
    },
  };
};

// SceneNodeWrapper를 React Flow Node로 변환
const convertSceneNodeToReactFlowNode = (wrapper: SceneNodeWrapper, selectedKey?: string): Node => {
  return {
    id: wrapper.nodeKey,
    type: "sceneNode",
    position: wrapper.position,
    selected: wrapper.nodeKey === selectedKey,
    className: "sw-node-animated",
    data: {
      nodeKey: wrapper.nodeKey,
      sceneKey: wrapper.scene.key,
      description: wrapper.scene.description,
      startNodeKey: wrapper.scene.startNodeKey,
    },
  };
};

// ConditionRouterNodeWrapper를 React Flow Node로 변환 (v3.0)
const convertConditionRouterNodeToReactFlowNode = (wrapper: ConditionRouterNodeWrapper, selectedKey?: string): Node => {
  return {
    id: wrapper.nodeKey,
    type: "conditionRouterNode",
    position: wrapper.position,
    selected: wrapper.nodeKey === selectedKey,
    className: "sw-node-animated",
    data: {
      nodeKey: wrapper.nodeKey,
      router: wrapper.router,
    },
  };
};

// EventNodeWrapper를 React Flow Node로 변환
const convertEventNodeToReactFlowNode = (wrapper: EventNodeWrapper, selectedKey?: string): Node => {
  return {
    id: wrapper.nodeKey,
    type: "eventNode",
    position: wrapper.position,
    selected: wrapper.nodeKey === selectedKey,
    className: "sw-node-animated",
    data: {
      nodeKey: wrapper.nodeKey,
      eventKey: wrapper.event.eventKey,
      description: wrapper.event.description,
    },
  };
};

// ConditionRouterNode 연결선 생성 (v3.0)
const generateConditionRouterEdges = (conditionRouterWrappers: ConditionRouterNodeWrapper[]): Edge[] => {
  const edges: Edge[] = [];

  conditionRouterWrappers.forEach((wrapper) => {
    const { router, nodeKey } = wrapper;

    // 각 조건별 nextTarget 연결
    Object.entries(router.conditions).forEach(([conditionKey, condition]) => {
      if (condition.nextTarget) {
        edges.push({
          id: `${nodeKey}-condition-${conditionKey}-to-${condition.nextTarget.targetKey}`,
          source: nodeKey,
          target: condition.nextTarget.targetKey,
          sourceHandle: `condition-${conditionKey}`,
          style: { stroke: "#6b7280", strokeWidth: 2 },
        });
      }
    });

    // defaultNextTarget 연결
    if (router.defaultNextTarget) {
      edges.push({
        id: `${nodeKey}-default-to-${router.defaultNextTarget.targetKey}`,
        source: nodeKey,
        target: router.defaultNextTarget.targetKey,
        sourceHandle: "default-next-target",
        style: { stroke: "#9ca3af", strokeWidth: 2, strokeDasharray: "4 2" },
      });
    }
  });

  return edges;
};

// 연결선 생성 (nextNodeKey 기반)
const generateEdges = (nodeWrappers: EditorNodeWrapper[]): Edge[] => {
  const edges: Edge[] = [];

  nodeWrappers.forEach((wrapper) => {
    const { dialogue, nodeKey } = wrapper;

    if (dialogue.type === "text" && dialogue.nextNodeKey) {
      // 텍스트 노드의 연결
      edges.push({
        id: `${nodeKey}-to-${dialogue.nextNodeKey}`,
        source: nodeKey,
        target: dialogue.nextNodeKey,
        sourceHandle: "text-output", // 명시적 source handle ID
        style: { stroke: "#6b7280", strokeWidth: 2 },
      });
    }

    // onTrySkip 연결선 (skippable 전용)
    if (dialogue.onTrySkipTarget) {
      const t = dialogue.onTrySkipTarget;
      edges.push({
        id: `${nodeKey}-trySkip-to-${t.targetKey}`,
        source: nodeKey,
        target: t.targetKey,
        sourceHandle: "onTrySkip",
        style: { stroke: "#9ca3af", strokeDasharray: "4 2", strokeWidth: 2 },
      });
    }

    if (dialogue.type === "choice") {
      // 선택지 노드의 연결들
      Object.entries(dialogue.choices).forEach(([choiceKey, choice]) => {
        if (choice.nextNodeKey) {
          edges.push({
            id: `${nodeKey}-${choiceKey}-to-${choice.nextNodeKey}`,
            source: nodeKey,
            target: choice.nextNodeKey,
            sourceHandle: `choice-${choiceKey}`, // ChoiceNode에서 정의한 핸들 ID와 일치
            style: { stroke: "#6b7280", strokeWidth: 2 },
          });
        }
      });
    }

    // v3.0: InputDialogue의 nextTarget 연결
    if (dialogue.type === "input" && dialogue.nextTarget) {
      edges.push({
        id: `${nodeKey}-to-${dialogue.nextTarget.targetKey}`,
        source: nodeKey,
        target: dialogue.nextTarget.targetKey,
        sourceHandle: "input-output",
        style: { stroke: "#6b7280", strokeWidth: 2 },
      });
    }
  });

  return edges;
};

// 씬 노드 연결선 생성
const generateSceneEdges = (sceneWrappers: SceneNodeWrapper[]): Edge[] => {
  const edges: Edge[] = [];

  sceneWrappers.forEach((wrapper) => {
    const { nodeKey, scene } = wrapper;

    if (scene.startNodeKey) {
      edges.push({
        id: `${nodeKey}-to-${scene.startNodeKey}`,
        source: nodeKey,
        target: scene.startNodeKey,
        sourceHandle: "scene-output",
        style: { stroke: "#6b7280", strokeWidth: 2 },
      });
    }
  });

  return edges;
};

// 이벤트 노드 연결선 생성 (자식 대화 노드가 있으면 edge 표시)
const generateEventEdges = (eventWrappers: EventNodeWrapper[]): Edge[] => {
  const edges: Edge[] = [];
  eventWrappers.forEach((wrapper) => {
    if (wrapper.childNodeKey) {
      edges.push({
        id: `${wrapper.nodeKey}-to-${wrapper.childNodeKey}`,
        source: wrapper.nodeKey,
        target: wrapper.childNodeKey,
        sourceHandle: "event-output",
        style: { stroke: "#9ca3af", strokeWidth: 2 },
      });
    }
  });
  return edges;
};

// 모든 노드 타입에 대해 "우측으로 뻗어나가는" 후손 노드들을 수집
// - 대화 노드: nextNodeKey, choices[*].nextNodeKey, input.nextTarget, onTrySkipTarget
// - 씬 노드: scene.startNodeKey
// - 이벤트 노드: childNodeKey
// - 조건 노드: router.defaultNextTarget, router.conditions[*].nextTarget
const collectAllDescendantNodeKeys = (
  nodesMap: Record<string, NodeWrapper>,
  rootKeys: string[]
): Set<string> => {
  const visited = new Set<string>();
  const result = new Set<string>();
  const queue: string[] = [...rootKeys];

  const enqueue = (key: string | undefined | null) => {
    if (!key) return;
    if (!nodesMap[key]) return;
    if (visited.has(key)) return;
    queue.push(key);
  };

  while (queue.length > 0) {
    const currentKey = queue.shift() as string;
    if (visited.has(currentKey)) continue;
    visited.add(currentKey);
    result.add(currentKey);

    const node = nodesMap[currentKey];
    if (!node) continue;

    if (node.nodeType === "dialogue") {
      const wrapper = node as EditorNodeWrapper;
      const dialogue = wrapper.dialogue;

      if (dialogue.type === "text" && dialogue.nextNodeKey) {
        enqueue(dialogue.nextNodeKey);
      } else if (dialogue.type === "choice") {
        Object.values(dialogue.choices || {}).forEach((choice) => {
          if (choice.nextNodeKey) {
            enqueue(choice.nextNodeKey);
          }
        });
      } else if (dialogue.type === "input" && dialogue.nextTarget?.targetKey) {
        enqueue(dialogue.nextTarget.targetKey);
      }

      // onTrySkipTarget도 "우측"으로 가는 연결로 간주
      if (dialogue.onTrySkipTarget?.targetKey) {
        enqueue(dialogue.onTrySkipTarget.targetKey);
      }
    } else if (node.nodeType === "scene") {
      const sceneNode = node as SceneNodeWrapper;
      enqueue(sceneNode.scene.startNodeKey);
    } else if (node.nodeType === "event") {
      const eventNode = node as EventNodeWrapper;
      enqueue(eventNode.childNodeKey);
    } else if (node.nodeType === "condition-router") {
      const conditionNode = node as ConditionRouterNodeWrapper;
      const router = conditionNode.router;

      if (router.defaultNextTarget?.targetKey) {
        enqueue(router.defaultNextTarget.targetKey);
      }

      Object.values(router.conditions || {}).forEach((condition) => {
        if (condition.nextTarget?.targetKey) {
          enqueue(condition.nextTarget.targetKey);
        }
      });
    }
  }

  return result;
};

type ContextMenuState = {
  visible: boolean;
  x: number;
  y: number;
  targetNodeId: string | null;
};

interface CanvasProps {
  onStartSimulation?: (nodeKey: string) => void;
}

export default function Canvas({ onStartSimulation }: CanvasProps = {}) {
  const {
    nodes: storeNodes,
    moveNode,
    setSelectedNode,
    selectedNodeKey,
    connectNodes,
    selectedNodeKeys,
    toggleNodeSelection,
    clearSelection,
    selectMultipleNodes,
    undo,
    redo,
    canUndo,
    canRedo,
    copySelectedNodes,
    pasteNodes,
    deleteSelectedNodes,
    duplicateNode,
    pushToHistory,
    arrangeSelectedNodeDescendants,
  } = useEditorStore();

  // Canvas 영역 참조
  const canvasRef = useRef<HTMLDivElement>(null);

  // 노드 우클릭 컨텍스트 메뉴 상태
  const [contextMenu, setContextMenu] = React.useState<ContextMenuState>({
    visible: false,
    x: 0,
    y: 0,
    targetNodeId: null,
  });

  const closeContextMenu = useCallback(() => {
    setContextMenu((prev) =>
      prev.visible
        ? {
            ...prev,
            visible: false,
            targetNodeId: null,
          }
        : prev
    );
  }, []);

  // 드래그 선택을 위한 상태
  // 드래그 선택 관련 상태는 현재 미사용

  // v3.0: 모든 노드들을 React Flow 형식으로 변환 (다중 선택 지원)
  const { nodes: reactFlowNodes, edges: reactFlowEdges } = useMemo(() => {
    // selectedNodeKeys가 Set이 아닌 경우 안전하게 처리
    const safeSelectedNodeKeys = selectedNodeKeys instanceof Set ? selectedNodeKeys : new Set(Array.isArray(selectedNodeKeys) ? selectedNodeKeys : []);

    // v3.0: 노드들을 타입별로 분리
    const nodeWrappers = Object.values(storeNodes).filter(n => n.nodeType === "dialogue") as EditorNodeWrapper[];
    const sceneWrappers = Object.values(storeNodes).filter(n => n.nodeType === "scene") as SceneNodeWrapper[];
    const eventWrappers = Object.values(storeNodes).filter(n => n.nodeType === "event") as EventNodeWrapper[];
    const conditionRouterWrappers = Object.values(storeNodes).filter(n => n.nodeType === "condition-router") as ConditionRouterNodeWrapper[];

    // 대화 노드들을 React Flow Node로 변환
    const dialogueNodes = nodeWrappers.map((wrapper) => {
      // 다중 선택이 있는 경우 selectedNodeKeys만 사용, 없으면 selectedNodeKey 사용
      const isSelected = safeSelectedNodeKeys.size > 0 ? safeSelectedNodeKeys.has(wrapper.nodeKey) : wrapper.nodeKey === selectedNodeKey;

      const reactFlowNode = {
        ...convertToReactFlowNode(wrapper, selectedNodeKey),
        selected: isSelected,
      };

      // hidden 노드의 경우 CSS로 숨김 처리
      if (wrapper.hidden) {
        reactFlowNode.style = {
          ...reactFlowNode.style,
          opacity: 0,
          pointerEvents: "none",
        };
      }

      return reactFlowNode;
    });

    // 씬 노드들을 React Flow Node로 변환
    const sceneReactFlowNodes = sceneWrappers.map((wrapper) => {
      const isSelected = safeSelectedNodeKeys.size > 0 ? safeSelectedNodeKeys.has(wrapper.nodeKey) : wrapper.nodeKey === selectedNodeKey;

      const reactFlowNode = {
        ...convertSceneNodeToReactFlowNode(wrapper, selectedNodeKey),
        selected: isSelected,
      };

      // hidden 노드의 경우 CSS로 숨김 처리
      if (wrapper.hidden) {
        reactFlowNode.style = {
          ...reactFlowNode.style,
          opacity: 0,
          pointerEvents: "none",
        };
      }

      return reactFlowNode;
    });

    // 이벤트 노드들을 React Flow Node로 변환
    const eventReactFlowNodes = eventWrappers.map((wrapper) => {
      const isSelected = safeSelectedNodeKeys.size > 0 ? safeSelectedNodeKeys.has(wrapper.nodeKey) : wrapper.nodeKey === selectedNodeKey;

      const reactFlowNode = {
        ...convertEventNodeToReactFlowNode(wrapper, selectedNodeKey),
        selected: isSelected,
      };

      // hidden 노드의 경우 CSS로 숨김 처리
      if (wrapper.hidden) {
        reactFlowNode.style = {
          ...reactFlowNode.style,
          opacity: 0,
          pointerEvents: "none",
        };
      }

      return reactFlowNode;
    });

    // ConditionRouterNode들을 React Flow Node로 변환
    const conditionRouterNodes = conditionRouterWrappers.map((wrapper) => {
      const isSelected = safeSelectedNodeKeys.size > 0 ? safeSelectedNodeKeys.has(wrapper.nodeKey) : wrapper.nodeKey === selectedNodeKey;

      const reactFlowNode = {
        ...convertConditionRouterNodeToReactFlowNode(wrapper, selectedNodeKey),
        selected: isSelected,
      };

      // hidden 노드의 경우 CSS로 숨김 처리
      if (wrapper.hidden) {
        reactFlowNode.style = {
          ...reactFlowNode.style,
          opacity: 0,
          pointerEvents: "none",
        };
      }

      return reactFlowNode;
    });

    // 모든 노드 합치기
    const allNodes = [...dialogueNodes, ...sceneReactFlowNodes, ...eventReactFlowNodes, ...conditionRouterNodes];

    // visible 노드들만으로 연결선 생성
    const visibleNodeWrappers = nodeWrappers.filter((wrapper) => !wrapper.hidden);
    const visibleSceneWrappers = sceneWrappers.filter((wrapper) => !wrapper.hidden);
    const visibleEventWrappers = eventWrappers.filter((wrapper) => !wrapper.hidden);
    const visibleConditionRouterWrappers = conditionRouterWrappers.filter((wrapper) => !wrapper.hidden);
    const dialogueEdges = generateEdges(nodeWrappers);
    const sceneEdges = generateSceneEdges(sceneWrappers);
    const eventEdges = generateEventEdges(eventWrappers);
    const conditionRouterEdges = generateConditionRouterEdges(conditionRouterWrappers);
    const allEdges = [...dialogueEdges, ...sceneEdges, ...eventEdges, ...conditionRouterEdges];
    
    const visibleNodeKeys = new Set([
      ...visibleNodeWrappers.map((w) => w.nodeKey),
      ...visibleSceneWrappers.map((w) => w.nodeKey),
      ...visibleEventWrappers.map((w) => w.nodeKey),
      ...visibleConditionRouterWrappers.map((w) => w.nodeKey)
    ]);
    const edges = allEdges.filter((edge) => visibleNodeKeys.has(edge.source) && visibleNodeKeys.has(edge.target));

    return { nodes: allNodes, edges };
  }, [storeNodes, selectedNodeKey, selectedNodeKeys]);

  const [nodes, setNodes, onNodesChange] = useNodesState(reactFlowNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(reactFlowEdges);

  // 노드 변경 핸들러 (위치 이동 시 스토어 업데이트)
  const handleNodesChange = useCallback(
    (changes: NodeChange[]) => {
      // 드래그 중인 노드 변경은 무시 (무한 루프 방지)
      const nonDraggingChanges = changes.filter(change => {
        if (change.type === "position") {
          return !change.dragging;
        }
        return true;
      });

      nonDraggingChanges.forEach((change) => {
        if (change.type === "position" && change.position) {
          moveNode(change.id, change.position);
        }
        // select 이벤트는 onNodeClick에서 처리하도록 제거
      });

      onNodesChange(changes);
    },
    [moveNode, onNodesChange]
  );

  // 노드 클릭 핸들러 (다중 선택 지원)
  const handleNodeClick = useCallback(
    (event: React.MouseEvent, node: Node) => {
      // 무한루프 방지: 내부에서 선택 변경을 트리거한다고 표시
      isInternalSelectionChangeRef.current = true;
      
      if (event.ctrlKey || event.metaKey) {
        // Ctrl+클릭: 다중 선택 토글
        toggleNodeSelection(node.id);
      } else {
        // 일반 클릭: 단일 선택
        clearSelection();
        setSelectedNode(node.id);
      }
      
      // 다음 이벤트 루프에서 플래그 리셋
      setTimeout(() => {
        isInternalSelectionChangeRef.current = false;
      }, 0);
    },
    [setSelectedNode, toggleNodeSelection, clearSelection]
  );

  // React Flow nodes와 edges를 실시간으로 동기화
  React.useEffect(() => {
    setNodes(reactFlowNodes);
  }, [reactFlowNodes, setNodes]);

  React.useEffect(() => {
    setEdges(reactFlowEdges);
  }, [reactFlowEdges, setEdges]);

  // 드래그 시작 위치 저장용 ref
  const dragStartPositionsRef = React.useRef<Map<string, { x: number; y: number }>>(new Map());
  
  // 무한루프 방지: 우리가 직접 트리거한 선택 변경인지 추적
  const isInternalSelectionChangeRef = React.useRef(false);

  // 노드 드래그 핸들러 (다중 선택 노드 함께 이동)
  // 주의: setNodes를 직접 호출하면 무한 루프가 발생할 수 있으므로,
  // 드래그 중에는 시각적 업데이트만 하고, 실제 위치 저장은 handleNodeDragStop에서 처리
  const handleNodeDrag = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      // 선택된 노드가 여러 개인 경우, 드래그한 노드를 기준으로 다른 선택된 노드들도 함께 이동
      const safeSelectedNodeKeys = selectedNodeKeys instanceof Set ? selectedNodeKeys : new Set(Array.isArray(selectedNodeKeys) ? selectedNodeKeys : []);
      
      if (safeSelectedNodeKeys.size > 1 && safeSelectedNodeKeys.has(node.id)) {
        // 드래그한 노드의 이동량 계산
        const startPos = dragStartPositionsRef.current.get(node.id);
        if (startPos) {
          const deltaX = node.position.x - startPos.x;
          const deltaY = node.position.y - startPos.y;
          
          // 다른 선택된 노드들도 같은 이동량만큼 이동 (시각적 업데이트만)
          // React Flow의 applyNodeChanges를 사용하여 안전하게 업데이트
          const changes: NodeChange[] = [];
          safeSelectedNodeKeys.forEach((nodeKey) => {
            if (nodeKey !== node.id) {
              const otherStartPos = dragStartPositionsRef.current.get(nodeKey);
              if (otherStartPos) {
                const otherNode = nodes.find(n => n.id === nodeKey);
                if (otherNode) {
                  // 현재 노드 위치와 목표 위치가 다를 때만 업데이트 (불필요한 업데이트 방지)
                  const targetX = otherStartPos.x + deltaX;
                  const targetY = otherStartPos.y + deltaY;
                  if (Math.abs(otherNode.position.x - targetX) > 0.1 || Math.abs(otherNode.position.y - targetY) > 0.1) {
                    changes.push({
                      id: nodeKey,
                      type: "position",
                      position: { x: targetX, y: targetY },
                      dragging: true,
                    });
                  }
                }
              }
            }
          });
          
          if (changes.length > 0) {
            // applyNodeChanges를 사용하여 안전하게 업데이트
            setNodes((nds) => applyNodeChanges(changes, nds));
          }
        }
      }
    },
    [selectedNodeKeys, nodes, setNodes]
  );

  // 노드 드래그 시작 핸들러
  const handleNodeDragStart = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      // 드래그 시작 시 선택 변경을 무시하도록 플래그 설정
      isInternalSelectionChangeRef.current = true;
      
      // 드래그 시작 시점의 위치 저장
      const safeSelectedNodeKeys = selectedNodeKeys instanceof Set ? selectedNodeKeys : new Set(Array.isArray(selectedNodeKeys) ? selectedNodeKeys : []);
      
      if (safeSelectedNodeKeys.size > 1 && safeSelectedNodeKeys.has(node.id)) {
        const store = useEditorStore.getState();
        dragStartPositionsRef.current.clear();
        safeSelectedNodeKeys.forEach((nodeKey) => {
          const nodeWrapper = store.nodes[nodeKey];
          if (nodeWrapper) {
            dragStartPositionsRef.current.set(nodeKey, { ...nodeWrapper.position });
          }
        });
      }
    },
    [selectedNodeKeys]
  );

  // 노드 드래그 완료 핸들러 (더 확실한 위치 저장)
  const handleNodeDragStop = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      // v3.0: 모든 노드 타입 (dialogue, scene, event, condition-router) 위치 저장
      moveNode(node.id, node.position);
      
      // 선택된 노드가 여러 개인 경우, 다른 선택된 노드들도 위치 저장
      const safeSelectedNodeKeys = selectedNodeKeys instanceof Set ? selectedNodeKeys : new Set(Array.isArray(selectedNodeKeys) ? selectedNodeKeys : []);
      
      if (safeSelectedNodeKeys.size > 1 && safeSelectedNodeKeys.has(node.id)) {
        const startPos = dragStartPositionsRef.current.get(node.id);
        if (startPos) {
          const deltaX = node.position.x - startPos.x;
          const deltaY = node.position.y - startPos.y;
          
          // 다른 선택된 노드들도 같은 이동량만큼 이동하여 위치 저장
          safeSelectedNodeKeys.forEach((nodeKey) => {
            if (nodeKey !== node.id) {
              const otherStartPos = dragStartPositionsRef.current.get(nodeKey);
              if (otherStartPos) {
                moveNode(nodeKey, {
                  x: otherStartPos.x + deltaX,
                  y: otherStartPos.y + deltaY,
                });
              }
            }
          });
        }
        
        // 드래그 완료 후 위치 저장 초기화
        dragStartPositionsRef.current.clear();
      }
      
      // 드래그 완료 후 선택 변경 플래그 리셋
      setTimeout(() => {
        isInternalSelectionChangeRef.current = false;
      }, 0);
    },
    [moveNode, selectedNodeKeys]
  );

  // 패널 클릭 핸들러 (배경 클릭 시 모든 선택 해제 + 컨텍스트 메뉴 닫기)
  const handlePaneClick = useCallback(() => {
    // 무한루프 방지: 내부에서 선택 변경을 트리거한다고 표시
    isInternalSelectionChangeRef.current = true;
    
    setSelectedNode(undefined);
    clearSelection();
    closeContextMenu();
    
    // 다음 이벤트 루프에서 플래그 리셋
    setTimeout(() => {
      isInternalSelectionChangeRef.current = false;
    }, 0);
  }, [setSelectedNode, clearSelection, closeContextMenu]);

  // 노드 우클릭 핸들러 (컨텍스트 메뉴 열기)
  const handleNodeContextMenu = useCallback(
    (event: React.MouseEvent, node: Node) => {
      event.preventDefault();
      event.stopPropagation();

      // 이 노드를 단일 선택 상태로 만들기
      clearSelection();
      setSelectedNode(node.id);

      setContextMenu({
        visible: true,
        x: event.clientX,
        y: event.clientY,
        targetNodeId: node.id,
      });
    },
    [clearSelection, setSelectedNode]
  );

  // React Flow 드래그 연결 핸들러
  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) {
        return;
      }

      // 씬 노드에서 대화 노드로 연결
      if (connection.sourceHandle === "scene-output") {
        const { connectSceneToDialogue } = useEditorStore.getState();
        connectSceneToDialogue(connection.source, connection.target);
        return;
      }

      // 기존 노드와 연결
      if (connection.sourceHandle?.startsWith("choice-")) {
        // 선택지 연결
        const choiceKey = connection.sourceHandle.replace("choice-", "");
        connectNodes(connection.source, connection.target, choiceKey);
        pushToHistory(`노드 연결 생성: ${connection.source} → ${connection.target} (선택지: ${choiceKey})`);
      } else if (connection.sourceHandle === "text-output") {
        // 텍스트 노드 연결
        connectNodes(connection.source, connection.target);
        pushToHistory(`노드 연결 생성: ${connection.source} → ${connection.target}`);
      } else if (connection.sourceHandle === "input-output") {
        // 입력 노드 연결 (nextTarget 설정)
        const state = useEditorStore.getState();
        const sourceNode = state.nodes[connection.source as string];
        const targetNode = state.nodes[connection.target as string];
        
        if (!sourceNode || sourceNode.nodeType !== "dialogue") return;
        if (!targetNode) return;
        
        const sourceWrapper = sourceNode as EditorNodeWrapper;
        if (sourceWrapper.dialogue.type !== "input") return;
        
        // 타겟 노드 타입에 따라 targetType 결정
        let targetType: "event" | "dialogue" | "condition-router";
        if (targetNode.nodeType === "event") {
          targetType = "event";
        } else if (targetNode.nodeType === "condition-router") {
          targetType = "condition-router";
        } else {
          targetType = "dialogue";
        }
        
        const updated = {
          ...sourceWrapper.dialogue,
          nextTarget: {
            targetType,
            targetKey: connection.target as string,
          },
        } as EditorNodeWrapper["dialogue"];
        state.updateDialogue(connection.source as string, updated);
        state.pushToHistory(`입력 노드 연결: ${connection.source} → ${connection.target}`);
        return;
      } else if (connection.sourceHandle === "onTrySkip") {
        // v3.0: onTrySkip 전용 연결 처리: 이벤트 노드 또는 대화 노드 중 하나만 허용
        const state = useEditorStore.getState();
        const sourceNode = state.nodes[connection.source as string];
        if (!sourceNode || sourceNode.nodeType !== "dialogue") return;
        const sourceWrapper = sourceNode as EditorNodeWrapper;

        const targetNode = state.nodes[connection.target as string];
        if (!targetNode) return;

        const isTargetEvent = targetNode.nodeType === "event";

        // 단일 연결만 허용하므로 기존 연결은 덮어쓴다
        const updated = {
          ...sourceWrapper.dialogue,
          onTrySkipTarget: {
            targetType: isTargetEvent ? "event" : "dialogue",
            targetKey: connection.target as string,
          },
        } as EditorNodeWrapper["dialogue"];
        state.updateDialogue(connection.source as string, updated);
        state.pushToHistory(`onTrySkip 연결: ${connection.source} → ${connection.target}`);
        return;
      } else if (connection.sourceHandle?.startsWith("condition-") || connection.sourceHandle === "default-next-target") {
        // ConditionRouterNode → 타겟 노드 연결 (v3.0)
        const state = useEditorStore.getState();
        const sourceNode = state.nodes[connection.source as string];
        const targetNode = state.nodes[connection.target as string];

        if (!sourceNode || sourceNode.nodeType !== "condition-router") {
          return;
        }
        if (!targetNode) {
          return;
        }

        // ConditionRouter → ConditionRouter 연결은 금지 (아키텍처 규칙)
        if (targetNode.nodeType === "condition-router") {
          state.showToast?.("ConditionRouter → ConditionRouter 연결은 허용되지 않습니다.", "warning");
          return;
        }

        const routerNode = sourceNode as ConditionRouterNodeWrapper;
        const targetType = targetNode.nodeType === "event" ? "event" : "dialogue";

        let updatedRouter = routerNode.router;

        if (connection.sourceHandle === "default-next-target") {
          // 기본 연결 설정
          updatedRouter = {
            ...updatedRouter,
            defaultNextTarget: {
              ...(updatedRouter.defaultNextTarget || {}),
              targetType,
              targetKey: connection.target as string,
            },
          };
        } else {
          const conditionKey = connection.sourceHandle!.replace("condition-", "");
          const condition = updatedRouter.conditions[conditionKey];
          if (!condition) {
            return;
          }

          updatedRouter = {
            ...updatedRouter,
            conditions: {
              ...updatedRouter.conditions,
              [conditionKey]: {
                ...condition,
                nextTarget: {
                  ...(condition.nextTarget || { targetType, targetKey: "" }),
                  targetType,
                  targetKey: connection.target as string,
                },
              },
            },
          };
        }

        const updatedNode: ConditionRouterNodeWrapper = {
          ...routerNode,
          router: updatedRouter,
        };

        useEditorStore.setState((s) => ({
          ...s,
          nodes: {
            ...s.nodes,
            [connection.source as string]: updatedNode,
          },
        }));

        state.pushToHistory?.(`ConditionRouter 연결: ${connection.source} → ${connection.target}`);
        return;
      } else if (connection.sourceHandle === "event-output") {
        // v3.0: 이벤트 노드 → 대화 노드 연결 (이벤트 노드의 단일 자식)
        const state = useEditorStore.getState();
        const sourceNode = state.nodes[connection.source as string];
        const targetNode = state.nodes[connection.target as string];
        
        if (!sourceNode || sourceNode.nodeType !== "event") {
          return;
        }
        if (!targetNode || targetNode.nodeType !== "dialogue") {
          return;
        }

        const eventNode = sourceNode as import('../types/dialogue').EventNodeWrapper;
        
        // nodes에서 이벤트 노드 업데이트 (v3.0 통합 구조)
        useEditorStore.setState((s) => ({
          ...s,
          nodes: {
            ...s.nodes,
            [connection.source as string]: {
              ...eventNode,
              childNodeKey: connection.target as string,
            },
          },
          // 레거시 eventNodes도 동기화 (하위 호환성)
          eventNodes: {
            ...s.eventNodes,
            [connection.source as string]: {
              ...s.eventNodes[connection.source as string],
              childNodeKey: connection.target as string,
            },
          },
        }));
        state.pushToHistory(`이벤트 노드 연결: ${connection.source} → ${connection.target}`);
        return;
      } else {
        // 기본 처리 (sourceHandle이 없는 경우)
        connectNodes(connection.source, connection.target);
        pushToHistory(`노드 연결 생성: ${connection.source} → ${connection.target}`);
      }
    },
    [connectNodes, pushToHistory]
  );

  // 키보드 이벤트 핸들러 (단축키 지원) - 개선된 버전
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      // 텍스트 입력 요소에 focus가 있는지 확인
      const activeElement = document.activeElement;
      const isInputting = activeElement && (activeElement.tagName === "INPUT" || activeElement.tagName === "TEXTAREA" || (activeElement as HTMLElement).contentEditable === "true");

      const isMac = navigator.platform.toUpperCase().indexOf("MAC") >= 0;
      const cmdKey = isMac ? event.metaKey : event.ctrlKey;

      // Undo/Redo는 텍스트 입력 중이 아닐 때 전역적으로 작동
      if (cmdKey && event.key === "z" && !event.shiftKey) {
        if (!isInputting) {
          event.preventDefault();
          if (canUndo()) {
            undo();
          }
        }
        return;
      }

      if (cmdKey && (event.key === "y" || (event.key === "z" && event.shiftKey))) {
        if (!isInputting) {
          event.preventDefault();
          if (canRedo()) {
            redo();
          }
        }
        return;
      }

      // 전체 선택 (Ctrl+A)는 텍스트 입력 중이 아닐 때 전역적으로 작동
      if (cmdKey && event.key === "a") {
        if (!isInputting) {
          event.preventDefault();
          // v3.0: 모든 노드 선택
          const state = useEditorStore.getState();
          const allNodeKeys = Object.keys(state.nodes);
          if (allNodeKeys.length > 0) {
            selectMultipleNodes(allNodeKeys);
            // 다중 선택 시에도 PropertyPanel 표시를 위해 첫 번째 노드를 selectedNodeKey로 설정
            setSelectedNode(allNodeKeys[0]);
          }
        }
        return;
      }

      // 선택 해제 (Escape)는 텍스트 입력 중이 아닐 때 전역적으로 작동
      if (event.key === "Escape") {
        if (!isInputting) {
          event.preventDefault();
          setSelectedNode(undefined);
          clearSelection();
        }
        return;
      }

      // 노드 삭제 (Delete/Backspace)는 텍스트 입력 중이 아닐 때 전역적으로 작동
      if ((event.key === "Delete" || event.key === "Backspace") && (event.ctrlKey || event.metaKey)) {
        // ctrl/cmd + Delete: 선택 노드 + 후손까지 일괄 삭제
        if (!isInputting) {
          event.preventDefault();
          const safeSelectedNodeKeys = selectedNodeKeys instanceof Set ? selectedNodeKeys : new Set(Array.isArray(selectedNodeKeys) ? selectedNodeKeys : []);
          const targetKeys = safeSelectedNodeKeys.size > 0 ? Array.from(safeSelectedNodeKeys) : selectedNodeKey ? [selectedNodeKey] : [];
          if (targetKeys.length === 0) {
            return;
          }

          const state = useEditorStore.getState();
          const nodesMap = state.nodes || {};

          // 선택된 노드 + 우측으로 뻗어나가는 모든 후손 수집
          const allKeysToDelete = collectAllDescendantNodeKeys(nodesMap, targetKeys);

          if (allKeysToDelete.size === 0) {
            return;
          }

          const keysArray = Array.from(allKeysToDelete);

          // 노드 타입별로 삭제 처리
          const sceneKeysToDelete = keysArray.filter(key => nodesMap[key]?.nodeType === "scene");
          const eventKeysToDelete = keysArray.filter(key => nodesMap[key]?.nodeType === "event");
          const conditionRouterKeysToDelete = keysArray.filter(key => nodesMap[key]?.nodeType === "condition-router");
          const dialogueKeysToDelete = keysArray.filter(key => nodesMap[key]?.nodeType === "dialogue");

          // 1) 씬 노드 삭제
          if (sceneKeysToDelete.length > 0) {
            sceneKeysToDelete.forEach((key) => state.deleteSceneNode(key));
          }

          // 2) 이벤트 노드 삭제
          if (eventKeysToDelete.length > 0) {
            eventKeysToDelete.forEach((key) => state.deleteEventNode(key));
          }

          // 3) ConditionRouter 노드 삭제
          if (conditionRouterKeysToDelete.length > 0) {
            conditionRouterKeysToDelete.forEach((key) => state.deleteConditionRouterNode(key));
          }

          // 4) 대화 노드 삭제 (후손 포함)
          if (dialogueKeysToDelete.length > 0) {
            selectMultipleNodes(dialogueKeysToDelete);
            deleteSelectedNodes();
          }

          // 토스트 메시지
          const { showToast } = useEditorStore.getState();
          if (showToast) {
            showToast(`${allKeysToDelete.size}개 노드(후손 포함)가 삭제되었습니다`, "success");
          }
        }
        return;
      }

      // 일반 Delete/Backspace: 선택된 노드만 삭제 (종류와 무관하게 한 번에 삭제)
      if ((event.key === "Delete" || event.key === "Backspace") && !(event.ctrlKey || event.metaKey)) {
        if (!isInputting) {
          event.preventDefault();
          const safeSelectedNodeKeys = selectedNodeKeys instanceof Set ? selectedNodeKeys : new Set(Array.isArray(selectedNodeKeys) ? selectedNodeKeys : []);
          const targetKeys = safeSelectedNodeKeys.size > 0 ? Array.from(safeSelectedNodeKeys) : selectedNodeKey ? [selectedNodeKey] : [];
          if (targetKeys.length === 0) {
            return;
          }
          
          const store = useEditorStore.getState();
          const nodesMap = store.nodes || {};

          const sceneKeysToDelete = targetKeys.filter((key) => nodesMap[key]?.nodeType === "scene");
          const eventKeysToDelete = targetKeys.filter((key) => nodesMap[key]?.nodeType === "event");
          const conditionRouterKeysToDelete = targetKeys.filter((key) => nodesMap[key]?.nodeType === "condition-router");
          const dialogueKeysToDelete = targetKeys.filter((key) => nodesMap[key]?.nodeType === "dialogue");

          // 1) 씬 노드 삭제
          if (sceneKeysToDelete.length > 0) {
            sceneKeysToDelete.forEach((key) => store.deleteSceneNode(key));
          }

          // 2) 이벤트 노드 삭제
          if (eventKeysToDelete.length > 0) {
            eventKeysToDelete.forEach((key) => store.deleteEventNode(key));
          }

          // 3) ConditionRouter 노드 삭제
          if (conditionRouterKeysToDelete.length > 0) {
            conditionRouterKeysToDelete.forEach((key) => store.deleteConditionRouterNode(key));
          }

          // 4) 대화 노드 삭제 (후손 제외)
          if (dialogueKeysToDelete.length > 0) {
            selectMultipleNodes(dialogueKeysToDelete as string[]);
            deleteSelectedNodes();
          }

          // 요약 토스트
          const totalDeleted =
            sceneKeysToDelete.length + eventKeysToDelete.length + conditionRouterKeysToDelete.length + dialogueKeysToDelete.length;
          if (store.showToast && totalDeleted > 0) {
            store.showToast(
              `삭제됨 — 씬: ${sceneKeysToDelete.length}, 이벤트: ${eventKeysToDelete.length}, 조건: ${conditionRouterKeysToDelete.length}, 대화: ${dialogueKeysToDelete.length}`,
              "success"
            );
          }
        }
        return;
      }

      // 복사는 텍스트 입력 중이 아닐 때 전역적으로 작동
      if (cmdKey && event.key === "c") {
        if (!isInputting) {
          event.preventDefault();
          const safeSelectedNodeKeys = selectedNodeKeys instanceof Set ? selectedNodeKeys : new Set(Array.isArray(selectedNodeKeys) ? selectedNodeKeys : []);
          const hasSelection = safeSelectedNodeKeys.size > 0 || selectedNodeKey;
          if (hasSelection) {
            copySelectedNodes();
          }
        }
        return;
      }

      // 붙여넣기는 텍스트 입력 중이 아닐 때 전역적으로 작동
      if (cmdKey && event.key === "v") {
        if (!isInputting) {
          event.preventDefault();
          // 마우스 위치 또는 기본 위치에 붙여넣기
          pasteNodes();
        }
        return;
      }

      // 복제는 텍스트 입력 중이 아닐 때 전역적으로 작동
      if (cmdKey && event.key === "d") {
        if (!isInputting) {
          event.preventDefault();
          if (selectedNodeKey) {
            duplicateNode(selectedNodeKey);
          }
        }
        return;
      }

    },
    [
      selectedNodeKey,
      selectedNodeKeys,
      deleteSelectedNodes,
      setSelectedNode,
      clearSelection,
      undo,
      redo,
      canUndo,
      canRedo,
      copySelectedNodes,
      pasteNodes,
      duplicateNode,
      selectMultipleNodes,
    ]
  );

  // Canvas focus 관리
  const handleCanvasMouseDown = () => {
    if (canvasRef.current) {
      canvasRef.current.focus();
    }
  };

  // 키보드 이벤트 리스너 등록 (capture 단계에서도 처리하여 다른 핸들러보다 먼저 실행)
  useEffect(() => {
    const wrappedHandler = (event: KeyboardEvent) => {
      // Backspace/Delete 키는 항상 preventDefault (브라우저 기본 동작 방지)
      if ((event.key === "Delete" || event.key === "Backspace") && !event.ctrlKey && !event.metaKey) {
        // 텍스트 입력 중이 아닐 때만 preventDefault
        const activeElement = document.activeElement;
        const isInputting = activeElement && (activeElement.tagName === "INPUT" || activeElement.tagName === "TEXTAREA" || (activeElement as HTMLElement).contentEditable === "true");
        if (!isInputting) {
          event.preventDefault();
          event.stopPropagation();
        }
      }
      handleKeyDown(event);
    };
    
    // capture 단계에서도 리스너 등록 (다른 핸들러보다 먼저 실행)
    document.addEventListener("keydown", wrappedHandler, true);
    return () => {
      document.removeEventListener("keydown", wrappedHandler, true);
    };
  }, [handleKeyDown]);

  // React Flow의 노드 더블클릭 핸들러
  const handleNodeDoubleClick = useCallback(
    async (_event: React.MouseEvent, node: Node) => {
      if (!node?.id) return;
      await arrangeSelectedNodeDescendants(node.id);
      const { showToast } = useEditorStore.getState();
      showToast?.(`후손 노드 자동 정렬 완료`, "success");
    },
    [arrangeSelectedNodeDescendants]
  );

  // 드롭 이벤트 핸들러
  const handleDrop = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    
    try {
      const raw = event.dataTransfer.getData("application/json");
      if (!raw) {
        return;
      }
      const data = JSON.parse(raw);
      
      if (data.type === "event-chip") {
        convertEventChipToNode(data);
      }
    } catch (error) {
      console.error("드롭 처리 중 오류:", error);
    }
  }, []);

  // 드래그 오버 이벤트 핸들러
  const handleDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }, []);

  const handleContextMenuCopy = useCallback(() => {
    if (!contextMenu.targetNodeId) return;
    // 이 노드를 선택한 뒤 복사
    clearSelection();
    setSelectedNode(contextMenu.targetNodeId);
    copySelectedNodes();
    closeContextMenu();
  }, [contextMenu.targetNodeId, clearSelection, setSelectedNode, copySelectedNodes, closeContextMenu]);

  const handleContextMenuDelete = useCallback(() => {
    if (!contextMenu.targetNodeId) {
      return;
    }
    const store = useEditorStore.getState();
    const node = store.nodes[contextMenu.targetNodeId];
    if (!node) {
      closeContextMenu();
      return;
    }

    if (node.nodeType === "scene") {
      store.deleteSceneNode(contextMenu.targetNodeId);
    } else if (node.nodeType === "event") {
      store.deleteEventNode(contextMenu.targetNodeId);
    } else if (node.nodeType === "condition-router") {
      store.deleteConditionRouterNode(contextMenu.targetNodeId);
    } else if (node.nodeType === "dialogue") {
      // 대화 노드는 공통 deleteNode 사용
      store.deleteNode(contextMenu.targetNodeId);
    }
    closeContextMenu();
  }, [contextMenu.targetNodeId, closeContextMenu]);

  const handleContextMenuStartSimulation = useCallback(() => {
    if (!contextMenu.targetNodeId) return;
    if (onStartSimulation) {
      onStartSimulation(contextMenu.targetNodeId);
    }
    closeContextMenu();
  }, [contextMenu.targetNodeId, onStartSimulation, closeContextMenu]);

  // 배경 우클릭 핸들러 (붙여넣기 등)
  const handlePaneContextMenu = useCallback(
    (event: React.MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();

      // 배경 컨텍스트 메뉴: targetNodeId를 null로 설정
      setContextMenu({
        visible: true,
        x: event.clientX,
        y: event.clientY,
        targetNodeId: null,
      });
    },
    []
  );

  // 배경 컨텍스트 메뉴 - 붙여넣기
  const handlePaneContextMenuPaste = useCallback(() => {
    pasteNodes();
    closeContextMenu();
  }, [pasteNodes, closeContextMenu]);

  // 배경 컨텍스트 메뉴 - 전체 선택
  const handlePaneContextMenuSelectAll = useCallback(() => {
    const state = useEditorStore.getState();
    const allNodeKeys = Object.keys(state.nodes);
    if (allNodeKeys.length > 0) {
      selectMultipleNodes(allNodeKeys);
      setSelectedNode(allNodeKeys[0]);
    }
    closeContextMenu();
  }, [selectMultipleNodes, setSelectedNode, closeContextMenu]);

  return (
    <div
      ref={canvasRef}
      className="h-full w-full outline-none relative"
      tabIndex={0}
      onMouseDown={handleCanvasMouseDown}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onClick={() => {
        // 캔버스 클릭 시 컨텍스트 메뉴 닫기 (노드 클릭 등은 각각의 핸들러에서 처리)
        if (contextMenu.visible) {
          closeContextMenu();
        }
      }}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={handleNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={handleNodeClick}
        onNodeDoubleClick={handleNodeDoubleClick}
        onNodeDrag={handleNodeDrag}
        onNodeDragStart={handleNodeDragStart}
        onNodeDragStop={handleNodeDragStop}
        onPaneClick={handlePaneClick}
        onSelectionChange={(params) => {
          // 무한루프 방지: 내부에서 트리거한 변경이면 무시
          if (isInternalSelectionChangeRef.current) {
            return;
          }
          
          // React Flow의 선택 변경을 우리 선택 시스템과 동기화
          // 무한 루프 방지: 현재 선택 상태와 비교하여 변경이 있을 때만 업데이트
          const safeSelectedNodeKeys = selectedNodeKeys instanceof Set ? selectedNodeKeys : new Set(Array.isArray(selectedNodeKeys) ? selectedNodeKeys : []);
          const newSelectedKeys = new Set(params.nodes.map(n => n.id));
          
          // 선택 상태가 실제로 변경되었는지 확인
          const hasChanged = 
            newSelectedKeys.size !== safeSelectedNodeKeys.size ||
            Array.from(newSelectedKeys).some(key => !safeSelectedNodeKeys.has(key)) ||
            Array.from(safeSelectedNodeKeys).some(key => !newSelectedKeys.has(key));
          
          if (hasChanged) {
            // 내부 변경 플래그 설정하여 무한루프 방지
            isInternalSelectionChangeRef.current = true;
            
            if (newSelectedKeys.size > 0) {
              const nodeKeys = Array.from(newSelectedKeys);
              selectMultipleNodes(nodeKeys);
            } else {
              clearSelection();
            }
            
            // 다음 이벤트 루프에서 플래그 리셋
            setTimeout(() => {
              isInternalSelectionChangeRef.current = false;
            }, 0);
          }
        }}
        selectionOnDrag={false}
        onConnect={handleConnect}
        onNodeContextMenu={handleNodeContextMenu}
        onPaneContextMenu={handlePaneContextMenu}
        onMove={(event, viewport) => {
          const rect = canvasRef.current?.getBoundingClientRect();
          const width = rect?.width ?? 0;
          const height = rect?.height ?? 0;
          const { setViewport } = useEditorStore.getState();
          setViewport?.({
            x: viewport.x,
            y: viewport.y,
            zoom: viewport.zoom,
            width,
            height,
          });
        }}
        onInit={(instance) => {
          const rect = canvasRef.current?.getBoundingClientRect();
          const width = rect?.width ?? 0;
          const height = rect?.height ?? 0;
          const vp = instance.getViewport();
          const { setViewport } = useEditorStore.getState();
          setViewport?.({ x: vp.x, y: vp.y, zoom: vp.zoom, width, height });
        }}
        proOptions={{ hideAttribution: true }}
        multiSelectionKeyCode={null}
        nodeTypes={nodeTypes}
        fitView
        className="bg-gray-50"
        defaultViewport={{ x: 0, y: 0, zoom: 1 }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#d1d5db"/>
        <Controls />
        <MiniMap
          nodeColor={(node) => {
            switch (node.type) {
              case "textNode":
                return "#e3f2fd";
              case "choiceNode":
                return "#e8f5e8";
              default:
                return "#f5f5f5";
            }
          }}
          className="bg-white border border-gray-200 rounded-lg"
        />
      </ReactFlow>

      {/* 노드 컨텍스트 메뉴 */}
      {contextMenu.visible && contextMenu.targetNodeId && (
        <div
          className="fixed z-50 bg-white border border-gray-200 rounded-lg shadow-lg text-sm py-1 min-w-[160px]"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="flex items-center gap-2 w-full px-3 py-1.5 text-left hover:bg-gray-100"
            onClick={handleContextMenuCopy}
          >
            <DocumentDuplicateIcon className="w-4 h-4 text-gray-500" />
            복사
          </button>
          <button
            type="button"
            className="flex items-center gap-2 w-full px-3 py-1.5 text-left hover:bg-gray-100 text-red-600"
            onClick={handleContextMenuDelete}
          >
            <TrashIcon className="w-4 h-4" />
            삭제
          </button>
          <div className="border-t border-gray-100 my-1" />
          <button
            type="button"
            className="flex items-center gap-2 w-full px-3 py-1.5 text-left hover:bg-gray-100"
            onClick={handleContextMenuStartSimulation}
          >
            <PlayIcon className="w-4 h-4 text-gray-500" />
            여기부터 시뮬레이션 시작
          </button>
          <button
            type="button"
            className="flex items-center gap-2 w-full px-3 py-1.5 text-left hover:bg-gray-100"
            onClick={() => {
              const nodeKey = contextMenu.targetNodeId;
              if (nodeKey) {
                arrangeSelectedNodeDescendants(nodeKey, true);
              }
              closeContextMenu();
            }}
          >
            <ArrowsPointingOutIcon className="w-4 h-4 text-gray-500" />
            후손 정렬
          </button>
        </div>
      )}

      {/* 배경 컨텍스트 메뉴 */}
      {contextMenu.visible && !contextMenu.targetNodeId && (
        <div
          className="fixed z-50 bg-white border border-gray-200 rounded-lg shadow-lg text-sm py-1 min-w-[140px]"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="flex items-center gap-2 w-full px-3 py-1.5 text-left hover:bg-gray-100"
            onClick={handlePaneContextMenuPaste}
          >
            <ClipboardIcon className="w-4 h-4 text-gray-500" />
            붙여넣기
          </button>
          <button
            type="button"
            className="flex items-center gap-2 w-full px-3 py-1.5 text-left hover:bg-gray-100"
            onClick={handlePaneContextMenuSelectAll}
          >
            <Squares2X2Icon className="w-4 h-4 text-gray-500" />
            전체 선택
          </button>
        </div>
      )}
    </div>
  );
}
