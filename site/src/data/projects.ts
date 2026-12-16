/*
 * What the page shows first, and keeps showing if GitHub cannot be reached.
 * It also holds the hand-written copy that GitHub does not know about.
 * The order here is the order on the page.
 *
 * Highlights follow the XYZ formula: accomplished X, as measured by Y, by
 * doing Z. The measure goes between asterisks. Every number comes from the CV
 * or can be counted in the repository.
 */
export interface Project {
  repo: string;
  slug: string;
  title: string;
  highlights: string[];
  tags: string[];
  live: string | null;
  pushed: string;
}

export const SAVED_PROJECTS: Project[] = [
  {
    repo: 'MihaiPMC/LogicFlow',
    slug: 'logicflow',
    title: 'LogicFlow',
    highlights: [
      'Placed *2nd of 20 teams* at the JetBrains Hackathon by building, as a team, a pseudocode interpreter with its own lexer, parser and evaluator.',
      'Reached *60% usage* among the students we presented it to by adding live C++ translation, syntax checks and AI error correction.',
    ],
    tags: ['React', 'JavaScript', 'Tailwind CSS', 'OpenAI API'],
    live: 'https://interpretor-pseudocod.vercel.app/',
    pushed: '2025-04-09',
  },
  {
    repo: 'AndreiLucaa/Offline-Games',
    slug: 'offline-games',
    title: 'Offline Games',
    highlights: [
      'Got *70% of my course* playing, and a showcase by the professor, by writing two word and geography games and four mini-games for the console.',
      'Gave distance and direction hints for *193 countries* by implementing the Haversine formula in C++.',
    ],
    tags: ['C++', 'CMake'],
    live: null,
    pushed: '2025-06-30',
  },
  {
    repo: 'AndreiLucaa/AI-Terminal-Agent-with-RAG',
    slug: 'ai-terminal-agent',
    title: 'AI Terminal Agent',
    highlights: [
      'Put *email, calendar and private documents* behind one prompt by connecting Gemini to Zapier MCP and a local RAG pipeline.',
      'Grounded each answer in up to *30 retrieved passages* by splitting PDF and Word files into overlapping chunks in ChromaDB.',
    ],
    tags: ['Python', 'Gemini', 'MCP', 'ChromaDB'],
    live: null,
    pushed: '2026-05-14',
  },
  {
    repo: 'AndreiLucaa/Google-Hackathon',
    slug: 'agritech',
    title: 'AgriTech',
    highlights: [
      'Delivered a garden monitor for phone and watch in *24 hours* at a Google Hackathon by pairing Android and WearOS apps in Kotlin.',
      'Reduced *5 live sensor readings* to one verdict on garden health by reading a Sparrow IoT device.',
    ],
    tags: ['Kotlin', 'Android', 'WearOS', 'IoT'],
    live: null,
    pushed: '2025-04-28',
  },
  {
    repo: 'vali123-cmd/refconnect-prod',
    slug: 'refconnect',
    title: 'RefConnect',
    highlights: [
      'Brought match assignments, crew chat and a social feed for referees into one app of *17 pages* by co-building a React front end on an ASP.NET API.',
      'Screened posts, comments and messages for abuse *before they are published* by adding an AI moderation step to each form.',
    ],
    tags: ['TypeScript', 'React', 'Tailwind CSS', 'C#', 'ASP.NET'],
    live: null, // the address set on GitHub currently returns a 404
    pushed: '2026-05-12',
  },
  {
    repo: 'AndreiLucaa/Memory-Manager-in-Assembly',
    slug: 'memory-manager',
    title: 'Memory Manager',
    highlights: [
      'Managed a storage grid of *1,048,576 blocks* by writing the add, find and delete routines by hand in x86 Assembly.',
    ],
    tags: ['Assembly x86'],
    live: null,
    pushed: '2025-01-06',
  },
  {
    repo: 'AndreiLucaa/Kahoot-AI',
    slug: 'kahoot-ai',
    title: 'Kahoot AI',
    highlights: [
      'Automated a live quiz from reading to answering, checking the page *every second*, by driving a browser with Selenium and ranking options with Gemini.',
    ],
    tags: ['Python', 'Gemini', 'Selenium'],
    live: null,
    pushed: '2026-05-19',
  },
];
