import type {
  ConditionRouterNodeWrapper,
  EditorNodeWrapper,
  EventNodeWrapper,
  NodeWrapper,
} from "../types/dialogue";
import { normalizeOnShowChips } from "./onShowChips";

export type CallbackKeyInventoryType =
  | "event"
  | "dialogue.onShow"
  | "dialogue.onTrySkip"
  | "choice.onSelected"
  | "onEnter"
  | "onExit"
  | "condition.callback"
  | "condition.defaultCallback";

export interface CallbackKeyUsageLocation {
  nodeKey: string;
  field: string;
  relatedNodeKey?: string;
}

export interface CallbackKeyInventoryItem {
  key: string;
  type: CallbackKeyInventoryType;
  description?: string;
  usages: CallbackKeyUsageLocation[];
}

export interface CallbackKeyFilterOptions {
  searchTerm: string;
  type: CallbackKeyInventoryType | "all";
}

type InventoryItemDraft = CallbackKeyInventoryItem & {
  usageIds: Set<string>;
};

const getSortedNodes = (nodes: Record<string, NodeWrapper>): NodeWrapper[] =>
  Object.values(nodes).sort((a, b) => a.nodeKey.localeCompare(b.nodeKey));

const getEventNode = (
  nodes: Record<string, NodeWrapper>,
  nodeKey: string
): EventNodeWrapper | undefined => {
  const node = nodes[nodeKey];
  return node?.nodeType === "event" ? node : undefined;
};

const isChildlessEventNode = (
  nodes: Record<string, NodeWrapper>,
  nodeKey: string
): nodeKey is string => {
  const eventNode = getEventNode(nodes, nodeKey);
  return Boolean(eventNode && !eventNode.childNodeKey);
};

const usageId = (usage: CallbackKeyUsageLocation): string =>
  [usage.nodeKey, usage.field, usage.relatedNodeKey || ""].join("\u0000");

const addInventoryItem = (
  inventory: Map<string, InventoryItemDraft>,
  item: Omit<CallbackKeyInventoryItem, "usages">,
  usage: CallbackKeyUsageLocation
): void => {
  if (!item.key) return;

  const inventoryKey = [item.key, item.type].join("\u0000");
  const existing = inventory.get(inventoryKey);

  if (existing) {
    const id = usageId(usage);
    if (!existing.usageIds.has(id)) {
      existing.usageIds.add(id);
      existing.usages.push(usage);
    }
    return;
  }

  inventory.set(inventoryKey, {
    ...item,
    usages: [usage],
    usageIds: new Set([usageId(usage)]),
  });
};

const addEventBackedItem = (
  inventory: Map<string, InventoryItemDraft>,
  nodes: Record<string, NodeWrapper>,
  eventNodeKey: string,
  type: CallbackKeyInventoryType,
  usage: CallbackKeyUsageLocation,
  fallbackDescription?: string
): void => {
  const eventNode = getEventNode(nodes, eventNodeKey);
  if (!eventNode?.event.eventKey) return;

  addInventoryItem(
    inventory,
    {
      key: eventNode.event.eventKey,
      type,
      description: eventNode.event.description || fallbackDescription,
    },
    {
      ...usage,
      relatedNodeKey: usage.relatedNodeKey || eventNodeKey,
    }
  );
};

const collectDialogueCallbacks = (
  inventory: Map<string, InventoryItemDraft>,
  nodes: Record<string, NodeWrapper>,
  node: EditorNodeWrapper
): void => {
  const { dialogue } = node;

  normalizeOnShowChips(dialogue.onShow).forEach((chip, index) => {
    if (!chip.eventKey) return;
    addInventoryItem(
      inventory,
      {
        key: chip.eventKey,
        type: "dialogue.onShow",
      },
      {
        nodeKey: node.nodeKey,
        field: `dialogue.onShow[${index}].eventKey`,
      }
    );
  });

  if (
    dialogue.onTrySkipTarget?.targetType === "event" &&
    dialogue.onTrySkipTarget.targetKey
  ) {
    addEventBackedItem(
      inventory,
      nodes,
      dialogue.onTrySkipTarget.targetKey,
      "dialogue.onTrySkip",
      {
        nodeKey: node.nodeKey,
        field: "dialogue.onTrySkipTarget",
        relatedNodeKey: dialogue.onTrySkipTarget.targetKey,
      },
      dialogue.onTrySkipTarget.description
    );
  }

  if (dialogue.type === "choice") {
    Object.entries(dialogue.choices)
      .sort(([a], [b]) => a.localeCompare(b))
      .forEach(([choiceKey, choice]) => {
        if (!choice.onSelectedCallbackKey) return;
        addInventoryItem(
          inventory,
          {
            key: choice.onSelectedCallbackKey,
            type: "choice.onSelected",
          },
          {
            nodeKey: node.nodeKey,
            field: `dialogue.choices.${choiceKey}.onSelectedCallbackKey`,
          }
        );
      });
  }
};

const collectDerivedEventCallbacks = (
  inventory: Map<string, InventoryItemDraft>,
  nodes: Record<string, NodeWrapper>,
  node: EditorNodeWrapper
): void => {
  getSortedNodes(nodes).forEach((candidate) => {
    if (candidate.nodeType !== "event" || candidate.childNodeKey !== node.nodeKey) {
      return;
    }

    addEventBackedItem(inventory, nodes, candidate.nodeKey, "onEnter", {
      nodeKey: node.nodeKey,
      field: "onEnterCallbackKey",
      relatedNodeKey: candidate.nodeKey,
    });
  });

  if (node.dialogue.type === "text" && node.dialogue.nextNodeKey) {
    const eventNodeKey = node.dialogue.nextNodeKey;
    if (isChildlessEventNode(nodes, eventNodeKey)) {
      addEventBackedItem(inventory, nodes, eventNodeKey, "onExit", {
        nodeKey: node.nodeKey,
        field: "onExitCallbackKey",
        relatedNodeKey: eventNodeKey,
      });
    }
  }

  if (node.dialogue.type === "choice") {
    const firstChoice = Object.values(node.dialogue.choices)[0];
    const eventNodeKey = firstChoice?.nextNodeKey;
    if (eventNodeKey && isChildlessEventNode(nodes, eventNodeKey)) {
      addEventBackedItem(inventory, nodes, eventNodeKey, "onExit", {
        nodeKey: node.nodeKey,
        field: "onExitCallbackKey",
        relatedNodeKey: eventNodeKey,
      });
    }
  }
};

const collectConditionRouterCallbacks = (
  inventory: Map<string, InventoryItemDraft>,
  nodes: Record<string, NodeWrapper>,
  node: ConditionRouterNodeWrapper
): void => {
  Object.entries(node.router.conditions)
    .sort(([a], [b]) => a.localeCompare(b))
    .forEach(([conditionKey, condition]) => {
      const target = condition.nextTarget;
      if (target?.targetType !== "event" || !target.targetKey) return;
      if (!isChildlessEventNode(nodes, target.targetKey)) return;

      addInventoryItem(
        inventory,
        {
          key: target.targetKey,
          type: "condition.callback",
          description: getEventNode(nodes, target.targetKey)?.event.description,
        },
        {
          nodeKey: node.nodeKey,
          field: `router.conditions.${conditionKey}.nextTarget`,
          relatedNodeKey: target.targetKey,
        }
      );
    });

  const defaultTarget = node.router.defaultNextTarget;
  if (
    defaultTarget?.targetType === "event" &&
    defaultTarget.targetKey &&
    isChildlessEventNode(nodes, defaultTarget.targetKey)
  ) {
    addInventoryItem(
      inventory,
      {
        key: defaultTarget.targetKey,
        type: "condition.defaultCallback",
        description: getEventNode(nodes, defaultTarget.targetKey)?.event.description,
      },
      {
        nodeKey: node.nodeKey,
        field: "router.defaultNextTarget",
        relatedNodeKey: defaultTarget.targetKey,
      }
    );
  }
};

export function inventoryCallbackKeys(
  nodes: Record<string, NodeWrapper>
): CallbackKeyInventoryItem[] {
  const inventory = new Map<string, InventoryItemDraft>();

  getSortedNodes(nodes).forEach((node) => {
    if (node.nodeType !== "event") return;
    addInventoryItem(
      inventory,
      {
        key: node.event.eventKey,
        type: "event",
        description: node.event.description,
      },
      {
        nodeKey: node.nodeKey,
        field: "event.eventKey",
      }
    );
  });

  getSortedNodes(nodes).forEach((node) => {
    if (node.nodeType === "dialogue") {
      collectDialogueCallbacks(inventory, nodes, node);
      collectDerivedEventCallbacks(inventory, nodes, node);
    } else if (node.nodeType === "condition-router") {
      collectConditionRouterCallbacks(inventory, nodes, node);
    }
  });

  return Array.from(inventory.values())
    .map(({ usageIds: _usageIds, ...item }) => ({
      ...item,
      usages: [...item.usages].sort(
        (a, b) =>
          a.nodeKey.localeCompare(b.nodeKey) ||
          a.field.localeCompare(b.field) ||
          (a.relatedNodeKey || "").localeCompare(b.relatedNodeKey || "")
      ),
    }))
    .sort(
      (a, b) =>
        a.key.localeCompare(b.key) ||
        a.type.localeCompare(b.type) ||
        (a.description || "").localeCompare(b.description || "")
    );
}

export function filterCallbackKeyInventory(
  inventory: CallbackKeyInventoryItem[],
  filters: CallbackKeyFilterOptions
): CallbackKeyInventoryItem[] {
  const searchTerm = filters.searchTerm.trim().toLowerCase();

  return inventory.filter((item) => {
    if (filters.type !== "all" && item.type !== filters.type) {
      return false;
    }

    if (!searchTerm) {
      return true;
    }

    const searchable = [
      item.key,
      item.type,
      item.description || "",
      ...item.usages.flatMap((usage) => [
        usage.nodeKey,
        usage.field,
        usage.relatedNodeKey || "",
      ]),
    ]
      .join(" ")
      .toLowerCase();

    return searchable.includes(searchTerm);
  });
}
