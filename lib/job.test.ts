import { test } from "node:test";
import assert from "node:assert/strict";
import { rankList, checkRun, slug, toCsv, type Repo } from "./job.ts";

const repo = (id: number, stars: number): Repo => ({
  id, stars, full_name: `o/r${id}`, owner: "o", owner_type: "User", avatar: "", description: "a, \"b\"",
  language: null, topics: [], license: null, homepage: null, created_at: "2026-01-01T00:00:00Z",
  pushed_at: "2026-01-01T00:00:00Z", archived: false, forks: 0, open_issues: 0,
});

test("rankList dedupes across batches, drops hidden, breaks ties by id", () => {
  const ids = rankList([repo(3, 10), repo(1, 50), repo(2, 10), repo(1, 50), repo(9, 99)], new Set([9]));
  assert.deepEqual(ids, [1, 2, 3]);
});

test("checkRun passes a clean run and catches each failure", () => {
  const repos = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [i + 1, repo(i + 1, 1000 - i)]));
  const lists = { "12m": Object.keys(repos).map(Number) };
  assert.deepEqual(checkRun(lists, { "12m": 100 }, [], repos, null), []);
  assert.equal(checkRun({ "12m": lists["12m"].slice(0, 90) }, { "12m": 100 }, [], repos, null).length, 1);
  assert.equal(checkRun(lists, { "12m": 100 }, ["12m batch 3"], repos, null).length, 1);
  const prevLists = { "12m": Array.from({ length: 100 }, (_, i) => i + 500) };
  assert.match(checkRun(lists, { "12m": 100 }, [], repos, { lists: prevLists, repos: {} })[0], /overlaps/);
  const allPrev = Object.fromEntries(Object.entries(repos).map(([id, r]) => [id, { stars: r.stars }]));
  // one repo losing fake stars is published; a broad drop (6 of 100) is held
  assert.deepEqual(checkRun(lists, { "12m": 100 }, [], repos, { lists, repos: { ...allPrev, "1": { stars: 5000 } } }), []);
  const broad = { ...allPrev, ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((id) => [id, { stars: 5000 }])) };
  assert.match(checkRun(lists, { "12m": 100 }, [], repos, { lists, repos: broad }).join(), /6 of 100 repos fell/);
});

test("slug and csv escaping", () => {
  assert.equal(slug("C++"), "cpp");
  assert.equal(slug("C#"), "csharp");
  assert.equal(slug("Jupyter Notebook"), "jupyter-notebook");
  assert.equal(toCsv([1], { 1: repo(1, 5) }).split("\n")[1], '1,o/r1,5,0,,2026-01-01,"a, ""b"""');
});
