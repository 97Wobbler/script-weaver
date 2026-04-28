import type { LocalizationData } from "../store/localizationStore";
import type { NodeWrapper } from "../types/dialogue";
import type { CompatibilityReport, PublishManifest } from "../../server/types";

export type ZepQuizPublishProfile = "legacy" | "v3-canary";

export interface ZepQuizPublishResult {
  projectId: string;
  templateKey: string;
  version: string;
  legacyUrl: string;
  v3Url?: string;
  manifestUrl: string;
  manifest: PublishManifest;
  compatibility: CompatibilityReport;
}

export interface ZepQuizPublishRequest {
  templateName: string;
  templateKey: string;
  profile: ZepQuizPublishProfile;
  nodes: Record<string, NodeWrapper>;
  localizationData: LocalizationData;
}

const defaultBaseUrl = "http://localhost:4317";

export const getZepQuizPublishBaseUrl = (): string => {
  return (import.meta.env.VITE_SCRIPT_WEAVER_API_BASE_URL || defaultBaseUrl).replace(/\/$/, "");
};

export const normalizeTemplateKey = (templateName: string): string => {
  const normalized = templateName
    .trim()
    .toLowerCase()
    .replace(/[\s./-]+/g, "_")
    .replace(/[^a-z0-9_]/g, "")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");

  return normalized || "untitled_project";
};

export const publishForZepQuiz = async (request: ZepQuizPublishRequest): Promise<ZepQuizPublishResult> => {
  const baseUrl = getZepQuizPublishBaseUrl();
  const projectId = request.templateKey;
  const response = await fetch(`${baseUrl}/api/projects/${encodeURIComponent(projectId)}/publish`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      templateName: request.templateName,
      templateKey: request.templateKey,
      nodes: request.nodes,
      localizationData: request.localizationData,
      publishProfile: request.profile,
      canary: request.profile === "v3-canary",
    }),
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload?.error || `Publish failed with HTTP ${response.status}`);
  }

  return payload as ZepQuizPublishResult;
};
