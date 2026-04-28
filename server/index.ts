import { createHttpServer } from "./httpServer";
import { createDefaultDataDir, PublishService } from "./publishService";

const port = Number(process.env.PORT || 4317);
const baseUrl = process.env.SCRIPT_WEAVER_BASE_URL || `http://localhost:${port}`;

const service = new PublishService({
  dataDir: createDefaultDataDir(),
  baseUrl,
});

const server = createHttpServer(service);

server.listen(port, () => {
  console.log(`Script Weaver publish server listening on ${baseUrl}`);
});
