function baseHtml(title: string, body: string): string {
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head><body style="margin:0;padding:0;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif"><table role="presentation" style="width:100%;max-width:600px;margin:40px auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,.1)"><tr><td style="padding:32px 40px;background:linear-gradient(135deg,#1e40af,#3b82f6);text-align:center"><h1 style="margin:0;color:#fff;font-size:22px;font-weight:600">Forsa Finance</h1></td></tr><tr><td style="padding:32px 40px;color:#374151;font-size:15px;line-height:1.6">${body}</td></tr><tr><td style="padding:16px 40px;background:#f9fafb;text-align:center;color:#9ca3af;font-size:12px;border-top:1px solid #e5e7eb"><p style="margin:0">Ce message a été envoyé automatiquement par Forsa Finance</p></td></tr></table></body></html>`;
}

export function invoiceTemplate(invoiceNumber: string, clientName: string, amount: string, dueDate: string, pdfLink?: string): string {
  return baseHtml('Facture', `
    <p style="font-size:18px;font-weight:600;color:#111827">Nouvelle facture ${invoiceNumber}</p>
    <p>Bonjour <strong>${clientName}</strong>,</p>
    <p>Veuillez trouver ci-joint votre facture <strong>${invoiceNumber}</strong> d'un montant de <strong style="color:#059669">${amount}</strong>.</p>
    <p>Date d'échéance : <strong>${dueDate}</strong></p>
    ${pdfLink ? `<p style="text-align:center;margin:24px 0"><a href="${pdfLink}" style="display:inline-block;padding:12px 28px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;font-weight:500">Télécharger la facture</a></p>` : ''}
    <p style="color:#6b7280;font-size:14px;margin-top:20px">Merci pour votre confiance.</p>
  `);
}

export function payslipTemplate(employeeName: string, period: string, netSalary: string): string {
  return baseHtml('Fiche de paie', `
    <p style="font-size:18px;font-weight:600;color:#111827">Fiche de paie — ${period}</p>
    <p>Bonjour <strong>${employeeName}</strong>,</p>
    <p>Votre fiche de paie pour la période <strong>${period}</strong> est disponible.</p>
    <p>Salaire net : <strong style="color:#059669;font-size:20px">${netSalary}</strong></p>
    <p style="color:#6b7280;font-size:14px;margin-top:20px">Connectez-vous à votre portail pour la télécharger.</p>
  `);
}

export function reminderTemplate(label: string, dueDate: string, entity: string, amount?: string): string {
  return baseHtml('Rappel échéance', `
    <p style="font-size:18px;font-weight:600;color:#111827">Rappel : ${label}</p>
    <p>Ce rappel concerne <strong>${entity}</strong>.</p>
    <p>Date d'échéance : <strong>${dueDate}</strong></p>
    ${amount ? `<p>Montant : <strong>${amount}</strong></p>` : ''}
    <p style="color:#6b7280;font-size:14px;margin-top:20px">Merci de traiter cette échéance dans les plus brefs délais.</p>
  `);
}

export function alertTemplate(title: string, message: string, severity: 'info' | 'warning' | 'danger'): string {
  const colors = { info: '#3b82f6', warning: '#f59e0b', danger: '#ef4444' };
  return baseHtml(title, `
    <div style="border-left:4px solid ${colors[severity]};padding:16px;background:${severity === 'danger' ? '#fef2f2' : severity === 'warning' ? '#fffbeb' : '#eff6ff'};border-radius:6px;margin-bottom:16px">
      <p style="font-size:16px;font-weight:600;color:#111827;margin:0">${title}</p>
    </div>
    <p>${message}</p>
  `);
}

export function testEmailTemplate(): string {
  return baseHtml('Test de connexion SMTP', `
    <p style="font-size:18px;font-weight:600;color:#059669">✅ Connexion SMTP réussie</p>
    <p>Ceci est un email de test envoyé depuis <strong>Forsa Finance</strong>.</p>
    <p>Si vous recevez ce message, votre configuration SMTP est fonctionnelle.</p>
  `);
}
