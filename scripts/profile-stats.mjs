import { writeFile } from 'node:fs/promises';

function card(values) {
  if (values.some(v => !Number.isSafeInteger(v) || v < 0)) throw new Error('Invalid GitHub count');
  const points = [76, 438, 800];
  const names = ['Public repos', 'Stars earned', 'Public PRs opened'];
  return '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="152" viewBox="0 0 1200 152" role="img" aria-label="Public GitHub stats">' +
    '<rect width="1200" height="152" rx="12" fill="#0d141b"/>' +
    '<path d="M392 35v82m362-82v82" stroke="#283744"/>' +
    '<g font-family="DejaVu Sans Mono, monospace">' + points.map((x, i) =>
      '<text x="' + x + '" y="75" fill="#61cdf8" font-size="40" font-weight="bold">' + values[i] + '</text>' +
      '<text x="' + x + '" y="112" fill="#c7d5e0" font-size="23">' + names[i] + '</text>'
    ).join('') + '</g></svg>\n';
}

async function api(path, params) {
  const url = new URL(path, 'https://api.github.com');
  url.search = new URLSearchParams(params);
  const response = await fetch(url, {
    headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + process.env.GH_TOKEN },
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error('GitHub API returned ' + response.status + ' for ' + url.pathname);
  return response.json();
}

const login = process.env.PROFILE_LOGIN;
if (!login || !/^[a-z\d-]+$/i.test(login) || !process.env.GH_TOKEN) throw new Error('Missing GitHub workflow environment');
const prs = await api('/search/issues', { q: 'author:' + login + ' is:pr is:public', per_page: '1' });
if (prs.incomplete_results) throw new Error('GitHub returned an incomplete pull request count');
const repos = [];
for (let page = 1; ; page++) {
  const batch = await api('/users/' + login + '/repos', { type: 'owner', sort: 'full_name', direction: 'asc', per_page: '100', page: String(page) });
  repos.push(...batch.filter(repo => repo.private === false));
  if (batch.length < 100) break;
}
const stars = repos.filter(repo => !repo.fork).reduce((sum, repo) => sum + repo.stargazers_count, 0);
await writeFile(new URL('../assets/github-stats.svg', import.meta.url), card([repos.length, stars, prs.total_count]));
