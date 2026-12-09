// Fetch everything the dashboard needs from the GitHub GraphQL API.
const API = 'https://api.github.com/graphql';

async function gql(token, query, variables) {
  const res = await fetch(API, {
    method: 'POST',
    headers: {
      Authorization: `bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'pixel-profile-dashboard',
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
  const json = await res.json();
  if (json.errors) throw new Error(`GitHub API: ${JSON.stringify(json.errors)}`);
  return json.data;
}

const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

export async function fetchData(login, token) {
  if (!token) throw new Error('Set GITHUB_TOKEN (or GH_TOKEN) to fetch data.');

  const base = await gql(
    token,
    `query($login: String!) {
      user(login: $login) {
        login name createdAt
        followers { totalCount }
        pullRequests { totalCount }
        issues { totalCount }
        contributionsCollection {
          contributionYears
          contributionCalendar {
            totalContributions
            weeks { contributionDays { date contributionCount contributionLevel weekday } }
          }
        }
      }
    }`,
    { login },
  );
  const u = base.user;
  if (!u) throw new Error(`No GitHub user called ${login}`);

  // Owned, public, non-fork repositories (paged).
  const repos = [];
  let after = null;
  for (let page = 0; page < 10; page++) {
    const r = await gql(
      token,
      `query($login: String!, $after: String) {
        user(login: $login) {
          repositories(first: 100, after: $after, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false,
                       orderBy: { field: PUSHED_AT, direction: DESC }) {
            pageInfo { hasNextPage endCursor }
            nodes {
              name description url stargazerCount forkCount pushedAt
              primaryLanguage { name }
              languages(first: 10, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name } } }
            }
          }
        }
      }`,
      { login, after },
    );
    const conn = r.user.repositories;
    for (const n of conn.nodes) {
      repos.push({
        name: n.name,
        description: n.description || '',
        url: n.url,
        stars: n.stargazerCount,
        forks: n.forkCount,
        pushedAt: n.pushedAt,
        language: n.primaryLanguage?.name || null,
        languages: n.languages.edges.map((e) => ({ name: e.node.name, size: e.size })),
      });
    }
    if (!conn.pageInfo.hasNextPage) break;
    after = conn.pageInfo.endCursor;
  }

  // Per-year totals, for all-time XP, commits and streaks.
  const years = u.contributionsCollection.contributionYears;
  const aliases = years
    .map(
      (y) => `y${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${y}-12-31T23:59:59Z") {
        totalCommitContributions
        contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
      }`,
    )
    .join('\n');
  const yr = years.length ? (await gql(token, `query($login: String!) { user(login: $login) { ${aliases} } }`, { login })).user : {};

  const perYear = years.map((y) => ({
    year: y,
    commits: yr[`y${y}`].totalCommitContributions,
    total: yr[`y${y}`].contributionCalendar.totalContributions,
  }));
  const allDays = years
    .flatMap((y) => yr[`y${y}`].contributionCalendar.weeks.flatMap((w) => w.contributionDays))
    .map((d) => ({ date: d.date, count: d.contributionCount }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const cal = u.contributionsCollection.contributionCalendar;
  return {
    login: u.login,
    name: u.name,
    createdAt: u.createdAt,
    followers: u.followers.totalCount,
    prs: u.pullRequests.totalCount,
    issues: u.issues.totalCount,
    years: perYear,
    calendar: {
      total: cal.totalContributions,
      weeks: cal.weeks.map((w) =>
        w.contributionDays.map((d) => ({
          date: d.date,
          count: d.contributionCount,
          level: LEVEL[d.contributionLevel] ?? 0,
          weekday: d.weekday,
        })),
      ),
    },
    allDays,
    repos,
  };
}
