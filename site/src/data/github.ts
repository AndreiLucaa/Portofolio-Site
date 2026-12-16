import { SAVED_PROJECTS, type Project } from './projects';

const USER = 'AndreiLucaa';
const API = 'https://api.github.com';
const CACHE_KEY = 'github-projects-v3';
const CACHE_MS = 60 * 60 * 1000;
const TIMEOUT_MS = 6000;

/* Pinned work that lives under a teammate's account. */
const TEAM_REPOS = ['vali123-cmd/refconnect-prod', 'MihaiPMC/LogicFlow'];

/* Left out on purpose. The first two are earlier halves of RefConnect. */
const HIDDEN_REPOS = new Set(
  [
    'AndreiLucaa/RefConnect',
    'AndreiLucaa/refconnect-front',
    'AndreiLucaa/Portofolio-Site',
    'AndreiLucaa/Site-web-Sneakers-Ro',
    'AndreiLucaa/XML-Parser',
    'AndreiLucaa/Proiect-PAOJ', // Food Delivery
    'AndreiLucaa/Weather-API-App',
  ].map((name) => name.toLowerCase()),
);

interface Repo {
  full_name: string;
  name: string;
  description: string | null;
  language: string | null;
  topics?: string[];
  homepage: string | null;
  pushed_at: string;
  fork?: boolean;
  private?: boolean;
  size?: number;
}

const savedByRepo = new Map(SAVED_PROJECTS.map((p) => [p.repo.toLowerCase(), p]));

const webAddress = (value: string | null) => (value && /^https?:\/\//i.test(value) ? value : null);

function toProject(repo: Repo): Project {
  const fresh = { pushed: repo.pushed_at };
  const saved = savedByRepo.get(repo.full_name.toLowerCase());
  if (saved) return { ...saved, ...fresh };
  return {
    ...fresh,
    repo: repo.full_name,
    slug: repo.full_name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    title: repo.name.replace(/[-_]+/g, ' '),
    highlights: [repo.description || 'A recent project. The code is on GitHub.'],
    tags: [repo.language, ...(repo.topics ?? [])].filter((t): t is string => !!t).slice(0, 4),
    live: webAddress(repo.homepage),
  };
}

const isShowable = (repo: Repo) =>
  !repo.fork &&
  !repo.private &&
  (repo.size ?? 0) > 0 &&
  repo.name.toLowerCase() !== USER.toLowerCase() &&
  !HIDDEN_REPOS.has(repo.full_name.toLowerCase());

async function getJSON<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(API + path, {
    signal,
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
  return response.json();
}

function readCache(): Repo[] | null {
  try {
    const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) ?? 'null');
    return cached && Date.now() - cached.at < CACHE_MS ? cached.repos : null;
  } catch {
    return null;
  }
}

async function fetchRepos(): Promise<Repo[]> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  const [own, ...team] = await Promise.allSettled([
    getJSON<Repo[]>(`/users/${USER}/repos?per_page=100&sort=pushed`, signal),
    ...TEAM_REPOS.map((name) => getJSON<Repo>(`/repos/${name}`, signal)),
  ]);
  if (own.status === 'rejected') throw own.reason;
  const repos = [
    ...(own.value as Repo[]).filter(isShowable),
    ...team.flatMap((result) => (result.status === 'fulfilled' ? [result.value as Repo] : [])),
  ];
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), repos }));
  } catch {
    /* Storage can be full or blocked. The page works without it. */
  }
  return repos;
}

/* Resolves with the up-to-date list, or throws if GitHub cannot be reached. */
export async function syncProjects(): Promise<Project[]> {
  const live = (readCache() ?? (await fetchRepos())).map(toProject);

  /* A team repo whose own request failed keeps its saved copy. */
  for (const name of TEAM_REPOS) {
    const saved = savedByRepo.get(name.toLowerCase());
    if (saved && !live.some((p) => p.repo.toLowerCase() === name.toLowerCase())) live.push(saved);
  }

  const order = (project: Project) => {
    const i = SAVED_PROJECTS.findIndex((s) => s.repo.toLowerCase() === project.repo.toLowerCase());
    return i === -1 ? SAVED_PROJECTS.length : i;
  };
  return live.sort((a, b) => order(a) - order(b) || Date.parse(b.pushed) - Date.parse(a.pushed));
}
