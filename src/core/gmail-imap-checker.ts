/**
 * Gmail IMAP Checker - Check emails for verification codes/links
 * Uses Google App Password for authentication
 */

import Imap from 'imap-simple';
import { simpleParser, ParsedMail } from 'mailparser';

export interface EmailConfig {
  user: string;
  password: string; // Google App Password
  host?: string;
  port?: number;
}

export interface VerificationResult {
  found: boolean;
  code?: string;
  link?: string;
  subject?: string;
  from?: string;
  date?: Date;
  fullText?: string;
}

export class GmailImapChecker {
  private config: EmailConfig;

  constructor(config: EmailConfig) {
    this.config = {
      host: 'imap.gmail.com',
      port: 993,
      ...config,
    };
  }

  /**
   * Wait for verification email and extract code/link
   */
  async waitForVerification(
    toEmail: string,
    options: {
      timeout?: number;
      pollInterval?: number;
      subjectContains?: string;
      fromContains?: string;
      maxAge?: number; // Max age in minutes
    } = {}
  ): Promise<VerificationResult> {
    const {
      timeout = 60000,
      pollInterval = 5000,
      subjectContains,
      fromContains,
      maxAge = 5,
    } = options;

    const startTime = Date.now();
    const minDate = new Date(Date.now() - maxAge * 60 * 1000);

    console.log(`[IMAP] Waiting for email to ${toEmail}...`);

    while (Date.now() - startTime < timeout) {
      try {
        const result = await this.checkForEmail(toEmail, {
          subjectContains,
          fromContains,
          sinceDate: minDate,
        });

        if (result.found) {
          console.log(`[IMAP] Found verification email: ${result.subject}`);
          return result;
        }
      } catch (error) {
        console.error('[IMAP] Error checking email:', error);
      }

      await this.delay(pollInterval);
    }

    console.log('[IMAP] Timeout waiting for verification email');
    return { found: false };
  }

  /**
   * Check for email matching criteria
   */
  async checkForEmail(
    toEmail: string,
    options: {
      subjectContains?: string;
      fromContains?: string;
      sinceDate?: Date;
    } = {}
  ): Promise<VerificationResult> {
    const connection = await Imap.connect({
      imap: {
        user: this.config.user,
        password: this.config.password,
        host: this.config.host!,
        port: this.config.port!,
        tls: true,
        authTimeout: 30000,
        connTimeout: 30000,
        tlsOptions: {
          rejectUnauthorized: false, // Allow self-signed certs (Kaspersky SSL inspection)
        },
      },
    });

    try {
      await connection.openBox('INBOX');

      // Build search criteria
      const searchCriteria: any[] = ['UNSEEN'];

      if (options.sinceDate) {
        searchCriteria.push(['SINCE', options.sinceDate]);
      }

      const fetchOptions = {
        bodies: ['HEADER', 'TEXT', ''],
        markSeen: false,
      };

      const messages = await connection.search(searchCriteria, fetchOptions);

      for (const message of messages) {
        const all = message.parts.find((p: any) => p.which === '');
        if (!all) continue;

        const parsed = await simpleParser(all.body);

        // Check if email matches criteria
        const emailTo = this.extractEmail(parsed.to);
        const emailFrom = this.extractEmail(parsed.from);
        const subject = parsed.subject || '';

        // Match to address (for devwp.buzz aliases)
        if (!emailTo.toLowerCase().includes(toEmail.toLowerCase().split('@')[0])) {
          continue;
        }

        // Match optional filters
        if (options.subjectContains && !subject.toLowerCase().includes(options.subjectContains.toLowerCase())) {
          continue;
        }

        if (options.fromContains && !emailFrom.toLowerCase().includes(options.fromContains.toLowerCase())) {
          continue;
        }

        // Extract verification code/link
        const textContent = parsed.text || '';
        const htmlContent = parsed.html || '';
        const fullText = textContent || htmlContent;

        const code = this.extractVerificationCode(fullText);
        const link = this.extractVerificationLink(fullText);

        return {
          found: true,
          code,
          link,
          subject,
          from: emailFrom,
          date: parsed.date,
          fullText: textContent.slice(0, 1000),
        };
      }

      return { found: false };
    } finally {
      connection.end();
    }
  }

  /**
   * Extract email address from parsed address object
   */
  private extractEmail(address: any): string {
    if (!address) return '';
    if (typeof address === 'string') return address;
    if (address.value && address.value[0]) {
      return address.value[0].address || '';
    }
    return '';
  }

  /**
   * Extract verification code from email text
   * Looks for common patterns: 6-digit codes, alphanumeric codes
   */
  private extractVerificationCode(text: string): string | undefined {
    // Common patterns for verification codes
    const patterns = [
      /verification code[:\s]+(\d{4,8})/i,
      /your code[:\s]+(\d{4,8})/i,
      /code[:\s]+(\d{4,8})/i,
      /OTP[:\s]+(\d{4,8})/i,
      /\b(\d{6})\b/, // 6-digit code
      /code[:\s]+([A-Z0-9]{4,10})/i,
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) {
        return match[1];
      }
    }

    return undefined;
  }

  /**
   * Extract verification link from email text
   */
  private extractVerificationLink(text: string): string | undefined {
    // Common patterns for verification links
    const patterns = [
      /https?:\/\/[^\s<>"]+verify[^\s<>"]*/i,
      /https?:\/\/[^\s<>"]+confirm[^\s<>"]*/i,
      /https?:\/\/[^\s<>"]+activate[^\s<>"]*/i,
      /https?:\/\/[^\s<>"]+token=[^\s<>"]*/i,
      /https?:\/\/[^\s<>"]+code=[^\s<>"]*/i,
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) {
        return match[0].replace(/[<>"']$/, '');
      }
    }

    return undefined;
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * Load Gmail config from environment
 */
export function loadGmailConfig(): EmailConfig | null {
  const user = process.env.GMAIL_USER;
  const password = process.env.GMAIL_APP_PASSWORD;

  if (!user || !password) {
    return null;
  }

  return { user, password };
}
