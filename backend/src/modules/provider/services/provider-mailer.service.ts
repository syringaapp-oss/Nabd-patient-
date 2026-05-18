import { Injectable, Logger } from '@nestjs/common';

/**
 * Mailer abstraction. Currently runs in LOG_ONLY mode — prints the email body
 * to the NestJS logs so OTP flows can be tested without external dependencies.
 * When RESEND_API_KEY and PROVIDER_MAIL_FROM are present, the Resend adapter
 * sends real emails. No business logic needs to change.
 */
export interface MailMessage {
  to: string;
  subject: string;
  text?: string;
  html?: string;
  tag?: string;
}

interface MailerAdapter { send(msg: MailMessage): Promise<{ id?: string; status: 'sent' | 'logged' | 'failed'; error?: string }> }

class LogOnlyAdapter implements MailerAdapter {
  private logger = new Logger('Mailer:LogOnly');
  async send(msg: MailMessage) {
    this.logger.log(`\n╔═══ EMAIL (LOG_ONLY) ═══════════════════════════════════════════════╗\n║ To:      ${msg.to}\n║ Subject: ${msg.subject}\n║ Tag:     ${msg.tag || '-'}\n║ Body:\n${(msg.text || msg.html || '').split('\n').map((l) => '║   ' + l).join('\n')}\n╚══════════════════════════════════════════════════════════╝`);
    return { status: 'logged' as const, id: 'log-' + Date.now() };
  }
}

class ResendAdapter implements MailerAdapter {
  private logger = new Logger('Mailer:Resend');
  constructor(private apiKey: string, private from: string) {}
  async send(msg: MailMessage) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: this.from, to: [msg.to], subject: msg.subject, text: msg.text, html: msg.html, tags: msg.tag ? [{ name: 'tag', value: msg.tag }] : undefined }),
      });
      const json: any = await res.json().catch(() => ({}));
      if (!res.ok) { this.logger.error(`Resend failed: ${res.status} ${JSON.stringify(json)}`); return { status: 'failed' as const, error: json?.message || res.statusText }; }
      return { status: 'sent' as const, id: json?.id };
    } catch (e: any) { this.logger.error('Resend exception: ' + e.message); return { status: 'failed' as const, error: e.message }; }
  }
}

@Injectable()
export class ProviderMailerService {
  private adapter: MailerAdapter;
  private logger = new Logger('Mailer');
  constructor() {
    const key = process.env.RESEND_API_KEY;
    const from = process.env.PROVIDER_MAIL_FROM || 'noreply@nabd.app';
    if (key && key.trim().length > 0) {
      this.adapter = new ResendAdapter(key, from);
      this.logger.log(`Initialised Resend adapter (from=${from})`);
    } else {
      this.adapter = new LogOnlyAdapter();
      this.logger.warn('RESEND_API_KEY not set — running in LOG_ONLY mode. OTP codes will be visible in backend logs.');
    }
  }
  send(msg: MailMessage) { return this.adapter.send(msg); }
}
