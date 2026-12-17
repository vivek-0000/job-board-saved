// A small job board: a JSON API and one page. Run with `npm start`.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { findJob, loadJobs, searchJobs } from "./lib/jobs.js";
import { createSavedStore } from "./lib/saved.js";

const PORT = Number(process.env.PORT ?? 3000);

function sendJson(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

// A valid request is tiny, so anything bigger than this is rejected.
const MAX_BODY = 1024;

/** The jobId from a JSON request body, or null if the body is not usable. */
async function readJobId(req) {
  let raw = "";
  req.setEncoding("utf8");
  for await (const chunk of req) {
    // Keep reading an oversized body, but stop storing it.
    if (raw.length <= MAX_BODY) raw += chunk;
  }
  if (raw.length > MAX_BODY) return null;
  try {
    const jobId = JSON.parse(raw)?.jobId;
    return typeof jobId === "string" && jobId ? jobId : null;
  } catch {
    return null;
  }
}

export function createApp({ savedPath } = {}) {
  const saved = createSavedStore(savedPath);

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      if (req.method === "GET" && url.pathname === "/api/jobs") {
        const jobs = await loadJobs();
        return sendJson(res, 200, searchJobs(jobs, url.searchParams.get("q")));
      }
      if (req.method === "GET" && url.pathname === "/api/saved") {
        const jobs = await loadJobs();
        const ids = await saved.list();
        // Skip ids whose job has since been taken down.
        return sendJson(res, 200, ids.map((id) => findJob(jobs, id)).filter(Boolean));
      }
      if (req.method === "POST" && url.pathname === "/api/saved") {
        const jobId = await readJobId(req);
        if (!jobId) return sendJson(res, 400, { error: 'Send JSON like { "jobId": "j1" }' });
        const job = findJob(await loadJobs(), jobId);
        if (!job) return sendJson(res, 404, { error: `No job with id "${jobId}"` });
        const added = await saved.save(jobId);
        return sendJson(res, added ? 201 : 200, job);
      }
      const match = url.pathname.match(/^\/api\/saved\/([^/]+)$/);
      if (req.method === "DELETE" && match) {
        const jobId = match[1];
        if (!(await saved.remove(jobId))) {
          return sendJson(res, 404, { error: `Job "${jobId}" is not in your saved list` });
        }
        res.writeHead(204);
        return res.end();
      }
      if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/app.js")) {
        const file = url.pathname === "/" ? "index.html" : "app.js";
        const type = file.endsWith(".html") ? "text/html" : "text/javascript";
        const body = await readFile(new URL(`./public/${file}`, import.meta.url));
        res.writeHead(200, { "content-type": `${type}; charset=utf-8` });
        return res.end(body);
      }
      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      console.error(err);
      sendJson(res, 500, { error: "Something went wrong" });
    }
  });
}

// Started directly (npm start), not imported by a test.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createApp().listen(PORT, () => console.log(`Job board on http://localhost:${PORT}`));
}
