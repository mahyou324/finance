import { Router, Request, Response } from 'express';
import { requireAuth } from '../middleware/auth';

const router = Router();

// POST /api/v1/ai/proxy — Proxy vers Google Gemini AI (côté serveur uniquement)
router.post('/api/v1/ai/proxy', requireAuth, async (req: Request, res: Response) => {
  try {
    const { messages, systemPrompt, config } = req.body;

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ success: false, error: 'Messages requis' });
    }

    const apiKey = process.env.GOOGLEAI_API_KEY || process.env.GOOGLE_GENAI_API_KEY || '';
    if (!apiKey) {
      return res.status(503).json({ success: false, error: 'IA non configurée (clé API manquante sur le serveur)' });
    }

    const contents = messages.map((m: any) => ({
      role: m.role || 'user',
      parts: [{ text: m.content }],
    }));

    const body: Record<string, any> = {
      contents,
      generationConfig: {
        temperature: config?.temperature ?? 0.7,
        maxOutputTokens: config?.maxTokens ?? 4096,
      },
    };

    if (systemPrompt) {
      body.systemInstruction = { role: 'system', parts: [{ text: systemPrompt }] };
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      const errMsg = data?.error?.message || `HTTP ${response.status}`;
      return res.status(response.status).json({ success: false, error: errMsg });
    }

    const content = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';

    res.json({ success: true, content });
  } catch (e: any) {
    res.status(500).json({ success: false, error: e.message });
  }
});

export default router;
