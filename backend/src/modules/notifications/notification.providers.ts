import type { EmailProvider, EmailSendResult } from './notification.types.js';

export class ResendEmailProvider implements EmailProvider {
  constructor(
    private readonly apiKey: string | undefined,
    private readonly fromAddress: string,
  ) {}

  async send(input: { to: string; subject: string; text: string }): Promise<EmailSendResult> {
    if (!this.apiKey) {
      return {
        success: false,
        transient: false,
        reason: 'Email delivery disabled: RESEND_API_KEY is not configured',
      };
    }

    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: this.fromAddress,
          to: [input.to],
          subject: input.subject,
          text: input.text,
        }),
      });

      if (response.ok) {
        return { success: true, transient: false };
      }

      const transient =
        response.status === 408 || response.status === 429 || response.status >= 500;
      return {
        success: false,
        transient,
        reason: `Resend returned HTTP ${String(response.status)}`,
      };
    } catch (error: unknown) {
      return {
        success: false,
        transient: true,
        reason: error instanceof Error ? error.message : 'Resend network failure',
      };
    }
  }
}
