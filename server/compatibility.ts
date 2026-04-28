import type { NodeWrapper } from "../src/types/dialogue";
import type { ZepQuizLegacyExportWarning } from "../src/utils/importExport";
import type { CompatibilityIssue, CompatibilityReport } from "./types";

export const buildCompatibilityReport = (
  nodes: Record<string, NodeWrapper> | undefined,
  legacyWarnings: ZepQuizLegacyExportWarning[]
): CompatibilityReport => {
  const errors: CompatibilityIssue[] = [];
  const warnings: CompatibilityIssue[] = legacyWarnings.map((warning) => ({
    severity: "warning",
    nodeKey: warning.nodeKey,
    field: warning.field,
    message: warning.message,
  }));

  if (!nodes) {
    return { errors, warnings };
  }

  const referencedEventKeys = collectReferencedEventKeys(nodes);

  Object.values(nodes).forEach((node) => {
    if (node.nodeType === "scene") {
      if (!node.scene.startNodeKey) {
        errors.push({
          severity: "error",
          nodeKey: node.nodeKey,
          field: "scene.startNodeKey",
          message: `Scene "${node.scene.key}" has no startNodeKey and cannot be published.`,
        });
      } else if (!nodes[node.scene.startNodeKey]) {
        errors.push({
          severity: "error",
          nodeKey: node.nodeKey,
          field: "scene.startNodeKey",
          message: `Scene "${node.scene.key}" points to missing startNodeKey "${node.scene.startNodeKey}".`,
        });
      }
    }

    if (node.nodeType === "condition-router") {
      if (Object.keys(node.router.conditions).length === 0) {
        errors.push({
          severity: "error",
          nodeKey: node.nodeKey,
          field: "router.conditions",
          message: "Condition router must have at least one condition before publish.",
        });
      }
      Object.entries(node.router.conditions).forEach(([conditionKey, condition]) => {
        if (!conditionKey.trim()) {
          errors.push({
            severity: "error",
            nodeKey: node.nodeKey,
            field: "router.conditions",
            message: "Condition router contains an empty condition key.",
          });
        }
        if (!nodes[condition.nextTarget.targetKey]) {
          errors.push({
            severity: "error",
            nodeKey: node.nodeKey,
            field: `router.conditions.${conditionKey}.nextTarget`,
            message: `Condition "${conditionKey}" points to missing target "${condition.nextTarget.targetKey}".`,
          });
        }
      });
      if (!node.router.defaultNextTarget) {
        errors.push({
          severity: "error",
          nodeKey: node.nodeKey,
          field: "router.defaultNextTarget",
          message: "Condition router must define a fallback target before publish.",
        });
      } else if (!nodes[node.router.defaultNextTarget.targetKey]) {
        errors.push({
          severity: "error",
          nodeKey: node.nodeKey,
          field: "router.defaultNextTarget",
          message: `Condition router fallback points to missing target "${node.router.defaultNextTarget.targetKey}".`,
        });
      }
      warnings.push({
        severity: "warning",
        nodeKey: node.nodeKey,
        message: "Condition router is degraded in legacy artifact and requires v3 runtime support.",
      });
    }

    if (node.nodeType === "event") {
      if (!node.event.eventKey) {
        warnings.push({
          severity: "warning",
          nodeKey: node.nodeKey,
          field: "event.eventKey",
          message: "Event without eventKey will fall back to nodeKey in legacy export.",
        });
      }
      if (!node.childNodeKey && !referencedEventKeys.has(node.nodeKey)) {
        errors.push({
          severity: "error",
          nodeKey: node.nodeKey,
          message: "Event node is not connected or referenced by any publishable flow.",
        });
      }
    }
  });

  return { errors, warnings };
};

const collectReferencedEventKeys = (nodes: Record<string, NodeWrapper>): Set<string> => {
  const eventKeys = new Set<string>();

  Object.values(nodes).forEach((node) => {
    if (node.nodeType === "dialogue") {
      const { dialogue } = node;
      if (dialogue.onTrySkipTarget?.targetType === "event") {
        eventKeys.add(dialogue.onTrySkipTarget.targetKey);
      }
      if (dialogue.type === "text" && nodes[dialogue.nextNodeKey || ""]?.nodeType === "event") {
        eventKeys.add(dialogue.nextNodeKey!);
      }
      if (dialogue.type === "choice") {
        Object.values(dialogue.choices).forEach((choice) => {
          if (nodes[choice.nextNodeKey]?.nodeType === "event") {
            eventKeys.add(choice.nextNodeKey);
          }
        });
      }
      if (dialogue.type === "input" && dialogue.nextTarget?.targetType === "event") {
        eventKeys.add(dialogue.nextTarget.targetKey);
      }
    }

    if (node.nodeType === "condition-router") {
      Object.values(node.router.conditions).forEach((condition) => {
        if (condition.nextTarget.targetType === "event") {
          eventKeys.add(condition.nextTarget.targetKey);
        }
      });
      if (node.router.defaultNextTarget?.targetType === "event") {
        eventKeys.add(node.router.defaultNextTarget.targetKey);
      }
    }
  });

  return eventKeys;
};
