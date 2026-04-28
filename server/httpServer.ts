import http, { type IncomingMessage, type ServerResponse } from "node:http";
import { PublishService, PublishServiceError } from "./publishService";
import type { PublishRequestBody } from "./types";

const jsonHeaders = {
  "content-type": "application/json; charset=utf-8",
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,OPTIONS",
  "access-control-allow-headers": "content-type",
};

export const createRequestHandler = (service: PublishService) => {
  return async (request: IncomingMessage, response: ServerResponse) => {
    try {
      if (request.method === "OPTIONS") {
        response.writeHead(204, jsonHeaders);
        response.end();
        return;
      }

      const url = new URL(request.url || "/", "http://localhost");

      if (request.method === "POST") {
        const match = url.pathname.match(/^\/api\/projects\/([^/]+)\/publish$/);
        if (match) {
          const body = await readJsonBody<PublishRequestBody>(request);
          const result = await service.publish(decodeURIComponent(match[1]), body);
          sendJson(response, 201, result);
          return;
        }
      }

      if (request.method === "GET") {
        const latestMatch = url.pathname.match(/^\/api\/zep-quiz\/dialogues\/([^/]+)\.json$/);
        if (latestMatch) {
          const artifact = await service.getLatestLegacyArtifact(decodeURIComponent(latestMatch[1]));
          sendJson(response, 200, artifact);
          return;
        }

        const manifestMatch = url.pathname.match(/^\/api\/zep-quiz\/dialogues\/([^/]+)\/manifest\.json$/);
        if (manifestMatch) {
          const manifest = await service.getLatestManifest(decodeURIComponent(manifestMatch[1]));
          sendJson(response, 200, manifest);
          return;
        }

        const versionMatch = url.pathname.match(/^\/api\/zep-quiz\/dialogues\/([^/]+)\/versions\/([^/]+)\.json$/);
        if (versionMatch) {
          const artifact = await service.getLegacyArtifactVersion(
            decodeURIComponent(versionMatch[1]),
            decodeURIComponent(versionMatch[2])
          );
          sendJson(response, 200, artifact);
          return;
        }

        const v3Match = url.pathname.match(/^\/api\/zep-quiz\/dialogues\/([^/]+)\/versions\/([^/]+)\.v3\.json$/);
        if (v3Match) {
          const artifact = await service.getV3ArtifactVersion(
            decodeURIComponent(v3Match[1]),
            decodeURIComponent(v3Match[2])
          );
          sendJson(response, 200, artifact);
          return;
        }

        const versionManifestMatch = url.pathname.match(
          /^\/api\/zep-quiz\/dialogues\/([^/]+)\/versions\/([^/]+)\/manifest\.json$/
        );
        if (versionManifestMatch) {
          const manifest = await service.getManifestVersion(
            decodeURIComponent(versionManifestMatch[1]),
            decodeURIComponent(versionManifestMatch[2])
          );
          sendJson(response, 200, manifest);
          return;
        }
      }

      sendJson(response, 404, { error: "Not found" });
    } catch (error) {
      const statusCode = error instanceof PublishServiceError ? error.statusCode : 500;
      const message = error instanceof Error ? error.message : "Internal server error";
      sendJson(response, statusCode, { error: message });
    }
  };
};

export const createHttpServer = (service: PublishService): http.Server => {
  return http.createServer(createRequestHandler(service));
};

const readJsonBody = async <T>(request: IncomingMessage): Promise<T> => {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  if (chunks.length === 0) {
    return {} as T;
  }

  return JSON.parse(Buffer.concat(chunks).toString("utf-8")) as T;
};

const sendJson = (response: ServerResponse, statusCode: number, body: unknown): void => {
  response.writeHead(statusCode, jsonHeaders);
  response.end(JSON.stringify(body, null, 2));
};
