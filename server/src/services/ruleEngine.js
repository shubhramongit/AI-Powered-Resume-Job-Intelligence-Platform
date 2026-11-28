const SKILL_CATALOG = [
  'Java', 'JavaScript', 'TypeScript', 'Python', 'C++', 'C#', 'Go', 'SQL',
  'HTML5', 'HTML', 'CSS3', 'CSS', 'React', 'Next.js', 'Angular', 'Vue',
  'Tailwind CSS', 'Node.js', 'Express.js', 'Spring Boot', 'Spring Security',
  'FastAPI', 'Django', 'REST APIs', 'GraphQL', 'WebSockets', 'JWT',
  'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'DBMS', 'Docker', 'Kubernetes',
  'Git', 'GitHub', 'CI/CD', 'Linux', 'AWS', 'Azure', 'GCP', 'Postman',
  'OOP', 'DSA', 'System Design', 'Microservices', 'SDLC', 'Agile',
  'LLM', 'Prompt Engineering', 'Machine Learning', 'Power BI', 'Tableau'
];

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function extractSkills(text = '') {
  const found = [];
  for (const skill of SKILL_CATALOG) {
    const pattern = new RegExp(`(^|[^a-zA-Z0-9])${escapeRegex(skill)}([^a-zA-Z0-9]|$)`, 'i');
    if (pattern.test(text)) {
      found.push(skill);
    }
  }
  return [...new Set(found)];
}

export function runRuleBasedAnalysis(resumeText, jobDescription) {
  const resumeSkills = extractSkills(resumeText);
  const jdSkills = extractSkills(jobDescription);

  const resumeLower = new Set(resumeSkills.map((s) => s.toLowerCase()));
  const matchedSkills = jdSkills.filter((s) => resumeLower.has(s.toLowerCase()));
  const missingSkills = jdSkills.filter((s) => !resumeLower.has(s.toLowerCase()));

  const keywordScore =
    jdSkills.length === 0
      ? 70
      : Math.round((matchedSkills.length / jdSkills.length) * 100);

  return {
    resumeSkills,
    jdSkills,
    matchedSkills,
    missingSkills,
    keywordScore
  };
}