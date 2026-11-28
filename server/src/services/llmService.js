import { GoogleGenAI } from '@google/genai';

function buildFallback(ruleResult) {
  const { matchedSkills, missingSkills, keywordScore } = ruleResult;
  return {
    semanticScore: keywordScore,
    summary:
      `Rule-based analysis matched ${matchedSkills.length} key skills from the job description. ` +
      (missingSkills.length
        ? `Prioritize addressing gaps in: ${missingSkills.slice(0, 5).join(', ')}.`
        : 'Strong keyword alignment across the listed technical requirements.'),
    suggestions: missingSkills.slice(0, 4).map(
      (skill) =>
        `Add a concrete project bullet demonstrating hands-on work with ${skill} and measurable engineering outcomes.`
    ),
    interviewQuestions: [
      ...(missingSkills.slice(0, 2).map((skill) => ({
        question: `How have you used or would you apply ${skill} in a production backend/frontend system?`,
        focusArea: skill
      }))),
      ...(matchedSkills.slice(0, 3).map((skill) => ({
        question: `Walk through an architectural trade-off or bug you solved using ${skill}.`,
        focusArea: skill
      })))
    ]
  };
}

export async function runLlmAnalysis({ resumeText, jobDescription, jobTitle, ruleResult }) {
  if (!process.env.GEMINI_API_KEY) {
    return buildFallback(ruleResult);
  }

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

    const prompt = `You are a senior technical recruiter and ATS engine.
Analyze the candidate's resume against the target Job Description for the role "${jobTitle}".

Deterministic Rule Engine Output:
- Matched Skills: ${ruleResult.matchedSkills.join(', ') || 'None'}
- Missing Skills: ${ruleResult.missingSkills.join(', ') || 'None'}
- Keyword Coverage Score: ${ruleResult.keywordScore}/100

Return ONLY valid JSON matching this exact shape:
{
  "semanticScore": <integer 0-100 evaluating overall role fit beyond exact keywords>,
  "summary": "<2-3 sentence honest evaluation of fit and main gaps>",
  "suggestions": ["<specific, actionable resume rewrite suggestion 1>", "<suggestion 2>", "<suggestion 3>", "<suggestion 4>"],
  "interviewQuestions": [
    { "question": "<role-specific technical interview question>", "focusArea": "<topic>" }
  ]
}
Provide exactly 5 interviewQuestions.

RESUME:
${resumeText.slice(0, 8000)}

JOB DESCRIPTION:
${jobDescription.slice(0, 6000)}`;

    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: 'application/json'
      }
    });

    const parsed = JSON.parse(response.text);

    return {
      semanticScore: Math.max(0, Math.min(100, Number(parsed.semanticScore) || ruleResult.keywordScore)),
      summary: parsed.summary || 'Analysis completed.',
      suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : [],
      interviewQuestions: Array.isArray(parsed.interviewQuestions) ? parsed.interviewQuestions : []
    };
  } catch (err) {
    console.error('LLM fallback triggered:', err.message);
    return buildFallback(ruleResult);
  }
}