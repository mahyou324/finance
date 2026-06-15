import { Router, Request, Response } from 'express';

const router = Router();

interface WhatsAppSendRequest {
  to: string;
  templateName: string;
  parameters: Record<string, string>;
  businessId?: string;
}

router.post('/send', async (req: Request, res: Response) => {
  try {
    const { to, templateName, parameters, businessId } = req.body as WhatsAppSendRequest;
    if (!to || !templateName) {
      res.status(400).json({ error: 'Paramètres manquants: to, templateName' });
      return;
    }
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const from = process.env.TWILIO_WHATSAPP_NUMBER || 'whatsapp:+14155238886';
    if (!accountSid || !authToken) {
      console.warn('[WhatsApp] Twilio non configuré, simulation d\'envoi');
      res.json({ success: true, simulated: true, to, templateName });
      return;
    }
    const body = Object.entries(parameters)
      .map(([k, v]) => `{{${k}}}: ${v}`)
      .join('\n');
    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
        },
        body: new URLSearchParams({
          To: `whatsapp:${to.startsWith('+') ? '' : '+'}${to.replace(/^\+/, '')}`,
          From: from,
          Body: body,
        }),
      }
    );
    if (!response.ok) {
      const err = await response.text();
      throw new Error(`Twilio error ${response.status}: ${err}`);
    }
    const data = await response.json();
    console.info('[WhatsApp] Message envoyé', { to, sid: data.sid });
    res.json({ success: true, sid: data.sid });
  } catch (error: any) {
    console.error('[WhatsApp] Erreur envoi', error.message);
    res.status(500).json({ error: error.message });
  }
});

export default router;
