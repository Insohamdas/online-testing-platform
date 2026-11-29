import type { AttemptWithRelations, ExportBranding, TestWithRelations } from './exports.types';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildResultsPdfHtml(test: TestWithRelations): string {
  const branding = test.org.brandingConfig as ExportBranding | null;
  const primaryColor = branding?.primaryColor ?? '#6366f1';
  const logoUrl = branding?.logoUrl ?? '';

  const gradedAttempts = test.attempts.filter((a) => a.status === 'GRADED');
  const passedCount = gradedAttempts.filter((a) => a.passed === true).length;
  const avgScore =
    gradedAttempts.length > 0
      ? gradedAttempts.reduce((sum, a) => sum + (a.percentage ?? 0), 0) / gradedAttempts.length
      : 0;
  const passRate = gradedAttempts.length > 0 ? ((passedCount / gradedAttempts.length) * 100).toFixed(0) : '0';

  const candidateRows = test.attempts
    .map((a) => {
      const name = escapeHtml(a.student.name || a.student.email);
      const email = escapeHtml(a.student.email);
      return `
        <tr>
          <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">${name}</td>
          <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">${email}</td>
          <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center;">${a.percentage?.toFixed(1) ?? 'N/A'}%</td>
          <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center;">
            <span style="padding: 4px 12px; border-radius: 12px; font-size: 12px; background: ${a.passed ? '#dcfce7' : '#fee2e2'}; color: ${a.passed ? '#166534' : '#991b1b'}">
              ${a.passed ? 'PASSED' : 'FAILED'}
            </span>
          </td>
        </tr>
      `;
    })
    .join('');

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Segoe UI', Tahoma, sans-serif; color: #1f2937; line-height: 1.5; }
        .header { background: ${primaryColor}; color: white; padding: 40px; text-align: center; }
        .header img { max-height: 60px; margin-bottom: 16px; }
        .header h1 { font-size: 28px; margin-bottom: 8px; }
        .header p { opacity: 0.9; }
        .container { max-width: 900px; margin: 0 auto; padding: 40px 20px; }
        .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 40px; }
        .stat-card { background: #f9fafb; border-radius: 12px; padding: 20px; text-align: center; }
        .stat-value { font-size: 32px; font-weight: bold; color: ${primaryColor}; }
        .stat-label { color: #6b7280; font-size: 14px; margin-top: 4px; }
        h2 { margin-bottom: 20px; color: #1f2937; }
        table { width: 100%; border-collapse: collapse; }
        th { background: #f3f4f6; padding: 14px 12px; text-align: left; font-weight: 600; }
        .footer { margin-top: 60px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; color: #9ca3af; font-size: 12px; }
      </style>
    </head>
    <body>
      <div class="header">
        ${logoUrl ? `<img src="${escapeHtml(logoUrl)}" alt="${escapeHtml(test.org.name)}">` : ''}
        <h1>${escapeHtml(test.title)}</h1>
        <p>${escapeHtml(test.org.name)} • Generated on ${new Date().toLocaleDateString()}</p>
      </div>
      <div class="container">
        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-value">${test.attempts.length}</div>
            <div class="stat-label">Total Candidates</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${passedCount}</div>
            <div class="stat-label">Passed</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${passRate}%</div>
            <div class="stat-label">Pass Rate</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${avgScore.toFixed(1)}%</div>
            <div class="stat-label">Avg Score</div>
          </div>
        </div>
        <h2>Candidate Results</h2>
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th style="text-align: center;">Score</th>
              <th style="text-align: center;">Status</th>
            </tr>
          </thead>
          <tbody>
            ${candidateRows}
          </tbody>
        </table>
        <div class="footer">
          Powered by Examora • Confidential Report
        </div>
      </div>
    </body>
    </html>
  `;
}

export function buildCertificateHtml(
  attempt: AttemptWithRelations,
  certificate: { certificateNo: string; verificationUrl: string | null },
  qrCodeDataUrl: string,
): string {
  const branding = attempt.test.org.brandingConfig as ExportBranding | null;
  const primaryColor = branding?.primaryColor ?? '#6366f1';
  const logoUrl = branding?.logoUrl ?? '';

  const candidateName = escapeHtml(attempt.student.name || attempt.student.email.split('@')[0] || 'Candidate');
  const orgName = escapeHtml(attempt.test.org.name);
  const testTitle = escapeHtml(attempt.test.title);
  const certNo = escapeHtml(certificate.certificateNo);
  const completionDate = attempt.submittedAt ?? attempt.startedAt;

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=Inter:wght@400;500;600&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
          font-family: 'Inter', sans-serif;
          background: linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%);
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .certificate {
          width: 1100px;
          height: 780px;
          background: white;
          position: relative;
          padding: 50px;
          box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
        }
        .border-outer { position: absolute; inset: 20px; border: 3px solid ${primaryColor}; pointer-events: none; }
        .border-inner { position: absolute; inset: 30px; border: 1px solid ${primaryColor}40; pointer-events: none; }
        .corner { position: absolute; width: 60px; height: 60px; border-color: ${primaryColor}; border-style: solid; }
        .corner-tl { top: 40px; left: 40px; border-width: 4px 0 0 4px; }
        .corner-tr { top: 40px; right: 40px; border-width: 4px 4px 0 0; }
        .corner-bl { bottom: 40px; left: 40px; border-width: 0 0 4px 4px; }
        .corner-br { bottom: 40px; right: 40px; border-width: 0 4px 4px 0; }
        .content { position: relative; z-index: 1; height: 100%; display: flex; flex-direction: column; align-items: center; text-align: center; }
        .org-logo { max-height: 50px; margin-bottom: 20px; }
        .org-name { color: ${primaryColor}; font-size: 14px; font-weight: 600; text-transform: uppercase; letter-spacing: 4px; margin-bottom: 30px; }
        .title { font-family: 'Playfair Display', serif; font-size: 48px; color: #1f2937; margin-bottom: 10px; }
        .subtitle { font-size: 18px; color: #6b7280; margin-bottom: 40px; }
        .awarded-to { font-size: 14px; color: #9ca3af; text-transform: uppercase; letter-spacing: 3px; margin-bottom: 10px; }
        .recipient-name { font-family: 'Playfair Display', serif; font-size: 42px; color: ${primaryColor}; margin-bottom: 30px; border-bottom: 2px solid ${primaryColor}40; padding: 0 40px 10px; }
        .course-info { font-size: 16px; color: #4b5563; max-width: 600px; line-height: 1.6; margin-bottom: 30px; }
        .score-badge { background: ${primaryColor}15; color: ${primaryColor}; padding: 8px 24px; border-radius: 20px; font-weight: 600; font-size: 18px; margin-bottom: 40px; }
        .footer { position: absolute; bottom: 60px; left: 70px; right: 70px; display: flex; justify-content: space-between; align-items: flex-end; }
        .footer-item { text-align: center; }
        .footer-item .label { font-size: 11px; color: #9ca3af; text-transform: uppercase; letter-spacing: 1px; margin-top: 8px; }
        .footer-item .value { font-size: 14px; color: #374151; font-weight: 500; }
        .qr-code { width: 100px; height: 100px; }
        .cert-number { font-size: 10px; color: #9ca3af; position: absolute; bottom: 35px; right: 70px; }
      </style>
    </head>
    <body>
      <div class="certificate">
        <div class="border-outer"></div>
        <div class="border-inner"></div>
        <div class="corner corner-tl"></div>
        <div class="corner corner-tr"></div>
        <div class="corner corner-bl"></div>
        <div class="corner corner-br"></div>
        <div class="content">
          ${logoUrl ? `<img src="${escapeHtml(logoUrl)}" alt="" class="org-logo">` : ''}
          <div class="org-name">${orgName}</div>
          <div class="title">Certificate of Completion</div>
          <div class="subtitle">This certificate is awarded to</div>
          <div class="awarded-to">Recipient</div>
          <div class="recipient-name">${candidateName}</div>
          <div class="course-info">
            For successfully completing the assessment<br>
            <strong>"${testTitle}"</strong>
          </div>
          <div class="score-badge">Score: ${attempt.percentage?.toFixed(1) ?? 0}%</div>
        </div>
        <div class="footer">
          <div class="footer-item">
            <div class="value">${completionDate.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</div>
            <div class="label">Date of Completion</div>
          </div>
          <div class="footer-item">
            <img src="${qrCodeDataUrl}" alt="QR Code" class="qr-code">
            <div class="label">Scan to Verify</div>
          </div>
        </div>
        <div class="cert-number">Certificate No: ${certNo}</div>
      </div>
    </body>
    </html>
  `;
}

export function buildExportEmailHtml(testTitle: string, downloadUrl: string, format: 'xlsx' | 'pdf'): string {
  return `
    <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px;">
      <h1 style="color: #6366f1;">Examora</h1>
      <h2>Your Export is Ready</h2>
      <p>Your ${format.toUpperCase()} export for <strong>"${escapeHtml(testTitle)}"</strong> is ready for download.</p>
      <a href="${escapeHtml(downloadUrl)}" style="display: inline-block; background: #6366f1; color: white; padding: 14px 28px; border-radius: 8px; text-decoration: none; margin-top: 20px; font-weight: 600;">
        Download ${format.toUpperCase()}
      </a>
      <p style="color: #6b7280; font-size: 13px; margin-top: 24px;">
        This download link will expire in 7 days.
      </p>
    </div>
  `;
}

export function buildCertificateEmailHtml(testTitle: string, pdfUrl: string, certNo: string): string {
  return `
    <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px;">
      <h1 style="color: #6366f1;">Congratulations!</h1>
      <h2>Your Certificate is Ready</h2>
      <p>You have successfully completed <strong>"${escapeHtml(testTitle)}"</strong>!</p>
      <p>Your certificate number is: <strong>${escapeHtml(certNo)}</strong></p>
      <a href="${escapeHtml(pdfUrl)}" style="display: inline-block; background: #6366f1; color: white; padding: 14px 28px; border-radius: 8px; text-decoration: none; margin-top: 20px; font-weight: 600;">
        Download Certificate
      </a>
      <p style="color: #6b7280; font-size: 13px; margin-top: 24px;">
        Your certificate includes a QR code that can be scanned to verify its authenticity.
      </p>
    </div>
  `;
}

