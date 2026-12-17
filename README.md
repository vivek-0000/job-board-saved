# Job board starter

A small job board for an insiderOne work sample. It is made up: the jobs and
companies are not real.

## Run it

You need Node 20 or newer. There are no packages to install.

```
npm start      # then open http://localhost:3000
npm test       # runs the tests in test/
```

## What is here

- `server.js`: the web server. `GET /api/jobs?q=` lists jobs, `GET /` serves the page.
- `lib/jobs.js`: reading and searching the jobs. Pure functions.
- `jobs.json`: the jobs.
- `public/`: the page and its script.
- `test/`: tests, using Node's built-in test runner.

## Your task

See the work sample brief on insiderOne: add saved jobs (save, list, remove),
with tests, and add a short section to this README about what you built.

## What I built

Students can save a job, see their saved jobs on the same page and remove them.

- `POST /api/saved` with `{ "jobId": "j1" }`: 201 when saved, 200 if already saved,
  404 for an unknown job, 400 for a bad body.
- `GET /api/saved`: the saved jobs, in the order saved.
- `DELETE /api/saved/:jobId`: 204 when removed, 404 if it was not saved.

Run it with `npm start` and test it with `npm test`, as above. Saved jobs are
stored in `saved.json`, created on the first save.

**One decision:** the file stores only job ids, and job details are read from
`jobs.json` when listing. A changed stipend or title then shows up in the saved
list, with no second copy to go stale. The trade-off is that a job removed from
`jobs.json` disappears from the saved list.

**Limits:** there is one saved list for everyone using the server, and writes are
queued within a single server process only.

**Next:** give each student their own list after sign-in, move to a database if
several server processes are needed, and add browser tests for the page.

**Tool use:** an AI assistant (Claude) wrote the first version of the saved-jobs
code, tests and this section. What I changed: [fill in before submitting]
