import type { ConditionRouterNodeWrapper } from "../../types/dialogue";

interface ConditionRouterPanelProps {
  node: ConditionRouterNodeWrapper;
  onUpdate: (nodeKey: string, node: ConditionRouterNodeWrapper) => void;
}

export default function ConditionRouterPanel({ node, onUpdate }: ConditionRouterPanelProps) {
  const conditionKeys = Object.keys(node.router.conditions);

  const handleAddCondition = () => {
    const newConditionKey = `condition_${Date.now()}`;
    onUpdate(node.nodeKey, {
      ...node,
      router: {
        ...node.router,
        conditions: {
          ...node.router.conditions,
          [newConditionKey]: {
            description: "",
            nextTarget: {
              targetType: "dialogue",
              targetKey: "",
            },
          },
        },
      },
    });
  };

  const handleRemoveCondition = (conditionKey: string) => {
    const updatedConditions = { ...node.router.conditions };
    delete updatedConditions[conditionKey];
    onUpdate(node.nodeKey, {
      ...node,
      router: {
        ...node.router,
        conditions: updatedConditions,
      },
    });
  };

  const handleUpdateConditionDescription = (conditionKey: string, description: string) => {
    onUpdate(node.nodeKey, {
      ...node,
      router: {
        ...node.router,
        conditions: {
          ...node.router.conditions,
          [conditionKey]: {
            ...node.router.conditions[conditionKey],
            description,
          },
        },
      },
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">조건 노드</h3>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="text-md font-medium text-gray-900">조건</h4>
          <button
            onClick={handleAddCondition}
            className="px-3 py-1 text-sm bg-[var(--sw-color-primary)] text-white rounded-md hover:bg-[var(--sw-color-primary-strong)] transition-colors"
          >
            + 조건 추가
          </button>
        </div>

        {conditionKeys.length > 0 && (
          <div className="space-y-3">
            {conditionKeys.map((conditionKey, index) => {
              const condition = node.router.conditions[conditionKey];
              return (
                <div key={conditionKey} className="p-3 border border-gray-200 rounded-md bg-gray-50">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-gray-700">조건 {index + 1}</span>
                    <button
                      onClick={() => handleRemoveCondition(conditionKey)}
                      className="px-2 py-1 text-xs text-red-600 hover:text-red-800 hover:bg-red-50 rounded transition-colors"
                    >
                      삭제
                    </button>
                  </div>

                  <div className="mb-2">
                    <label className="block text-xs text-gray-600 mb-1">설명 (기획자용 메모)</label>
                    <textarea
                      value={condition.description}
                      onChange={(event) => handleUpdateConditionDescription(conditionKey, event.target.value)}
                      placeholder="예: 입력값이 '정답'과 일치하면, player.level > 10이면"
                      rows={2}
                      className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[var(--sw-color-primary)] resize-none"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="pt-4 border-t border-gray-200">
        <p className="text-xs text-gray-500">
          조건 노드는 입력값 또는 플레이어 상태를 기반으로 조건부 분기를 수행합니다.
          기획자는 각 조건에 메모만 작성하고, 실제 조건 판별 로직은 개발자가 구현합니다.
        </p>
      </div>
    </div>
  );
}
