// Variations people write → the one slug we store. Keys and values are slugs (see normalizeSkill).
// Add entries when real data shows a duplicate; keep it alphabetical.
export const SKILL_ALIASES: Record<string, string> = {
  angularjs: "angular",
  amazonwebservices: "aws",
  expressjs: "express",
  gcp: "googlecloud",
  golang: "go",
  js: "javascript",
  k8s: "kubernetes",
  mongo: "mongodb",
  net: "dotnet",
  node: "nodejs",
  postgres: "postgresql",
  psql: "postgresql",
  py: "python",
  reactjs: "react",
  ts: "typescript",
  vuejs: "vue",
};

// How a canonical skill is displayed when we create it. Unknown skills keep the user's spelling.
export const SKILL_DISPLAY_NAMES: Record<string, string> = {
  aws: "AWS",
  cplusplus: "C++",
  csharp: "C#",
  dotnet: ".NET",
  go: "Go",
  googlecloud: "Google Cloud",
  javascript: "JavaScript",
  kubernetes: "Kubernetes",
  mongodb: "MongoDB",
  nextjs: "Next.js",
  nodejs: "Node.js",
  postgresql: "PostgreSQL",
  python: "Python",
  react: "React",
  typescript: "TypeScript",
  vue: "Vue",
};
