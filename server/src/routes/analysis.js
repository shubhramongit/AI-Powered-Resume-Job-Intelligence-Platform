import express from 'express';
import multer from 'multer';
import { PDFParse } from 'pdf-parse';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { runRuleBasedAnalysis } from '../services/ruleEngine.js';
import { runLlmAnalysis } from '../services/llmService.js';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'application/pdf') cb(null, true);
    else cb(new Error('Only PDF files are allowed.'));
  }
});

router.post('/', requireAuth, upload.single('resume'), async (req, res) => {
  try {
    const { jobTitle, jobDescription, resumeText: pastedText, resumeFilename } = req.body;
    if (!jobTitle || !jobDescription) {
      return res.status(400).json({ error: 'Job title and job description are required.' });
    }

    let extractedResumeText = (pastedText || '').trim();
    let filename = (resumeFilename || '').trim() || 'pasted-resume.txt';

    if (req.file) {
      filename = req.file.originalname;
      const parser = new PDFParse({ data: req.file.buffer });
      try {
        const parsed = await parser.getText();
        extractedResumeText = (parsed.text || '').trim();
      } finally {
        await parser.destroy();
      }
    }

    if (extractedResumeText.length < 40) {
      return res.status(400).json({
        error: 'Resume content is too short or unreadable. Upload a text-based PDF or paste resume text.'
      });
    }

    const ruleResult = runRuleBasedAnalysis(extractedResumeText, jobDescription);
    const llmResult = await runLlmAnalysis({
      resumeText: extractedResumeText,
      jobDescription,
      jobTitle,
      ruleResult
    });

    const overallScore = Math.round(ruleResult.keywordScore * 0.4 + llmResult.semanticScore * 0.6);

    const saved = await pool.query(
      `INSERT INTO analyses (
        user_id, job_title, resume_filename, resume_text, job_description,
        keyword_score, semantic_score, overall_score,
        matched_skills, missing_skills, summary, suggestions, interview_questions
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
      RETURNING *`,
      [
        req.user.id,
        jobTitle.trim(),
        filename,
        extractedResumeText,
        jobDescription.trim(),
        ruleResult.keywordScore,
        llmResult.semanticScore,
        overallScore,
        JSON.stringify(ruleResult.matchedSkills),
        JSON.stringify(ruleResult.missingSkills),
        llmResult.summary,
        JSON.stringify(llmResult.suggestions),
        JSON.stringify(llmResult.interviewQuestions)
      ]
    );

    res.status(201).json(saved.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Analysis failed.' });
  }
});

router.get('/', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, job_title, resume_filename, resume_text, job_description,
              keyword_score, semantic_score, overall_score,
              matched_skills, missing_skills, summary, suggestions,
              interview_questions, created_at
       FROM analyses
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load analysis history.' });
  }
});

router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      'DELETE FROM analyses WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Analysis not found.' });
    }
    res.json({ deletedId: result.rows[0].id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete record.' });
  }
});

export default router;