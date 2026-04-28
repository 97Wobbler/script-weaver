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
      warnings.push({
        severity: "warning",
        nodeKey: node.nodeKey,
        message: "Condition router is degraded in legacy artifact and requires v3 runtime support.",
      });
    }

    if (node.nodeType === "event" && !node.event.eventKey) {
      warnings.push({
        severity: "warning",
        nodeKey: node.nodeKey,
        field: "event.eventKey",
        message: "Event without eventKey will fall back to nodeKey in legacy export.",
      });
    }
  });

  return { errors, warnings };
};
