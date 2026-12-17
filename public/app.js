const list = document.getElementById("jobs");
const savedList = document.getElementById("saved");
const empty = document.getElementById("empty");
const message = document.getElementById("message");
const search = document.getElementById("search");

let jobs = [];
let saved = [];

async function api(url, options) {
  const res = await fetch(url, options);
  const body = res.status === 204 ? null : await res.json();
  if (!res.ok) throw new Error(body.error);
  return body;
}

function item(job, label, disabled, onClick) {
  const li = document.createElement("li");
  li.textContent = `${job.title} at ${job.company}, ${job.location}. Rs ${job.stipend.toLocaleString("en-IN")} a month.`;
  const button = document.createElement("button");
  button.textContent = label;
  button.disabled = disabled;
  button.setAttribute("aria-label", `${label}: ${job.title} at ${job.company}`);
  button.addEventListener("click", onClick);
  li.append(button);
  return li;
}

function render() {
  const savedIds = new Set(saved.map((job) => job.id));
  list.replaceChildren(
    ...jobs.map((job) => {
      const isSaved = savedIds.has(job.id);
      return item(job, isSaved ? "Saved" : "Save", isSaved, () => save(job.id));
    }),
  );
  savedList.replaceChildren(...saved.map((job) => item(job, "Remove", false, () => remove(job.id))));
  empty.hidden = saved.length > 0;
}

// Runs an action and shows any failure on the page.
async function attempt(action) {
  message.textContent = "";
  try {
    await action();
  } catch (err) {
    message.textContent = `That did not work: ${err.message}`;
  }
}

async function refreshSaved() {
  saved = await api("/api/saved");
  render();
}

function save(jobId) {
  return attempt(async () => {
    await api("/api/saved", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId }),
    });
    await refreshSaved();
  });
}

function remove(jobId) {
  return attempt(async () => {
    try {
      await api(`/api/saved/${encodeURIComponent(jobId)}`, { method: "DELETE" });
    } finally {
      await refreshSaved(); // also corrects a list changed in another tab
    }
  });
}

function show(query = "") {
  return attempt(async () => {
    jobs = await api(`/api/jobs?q=${encodeURIComponent(query)}`);
    render();
  });
}

search.addEventListener("input", () => show(search.value));
attempt(refreshSaved).then(() => show(search.value));
