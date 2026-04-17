/**
 * Cloudflare Email Worker - Forward all devwp.buzz emails to Gmail
 */

export interface Env {
  // Environment bindings
}

export default {
  async email(message: ForwardableEmailMessage, env: Env, ctx: ExecutionContext): Promise<void> {
    // Log incoming email info
    console.log(`Email received: from=${message.from}, to=${message.to}, subject=${message.headers.get('subject')}`);

    // Forward all emails to Gmail
    await message.forward('lpt.isocial@gmail.com');

    console.log(`Email forwarded to lpt.isocial@gmail.com`);
  },
};

// Type definitions for Email Workers
interface ForwardableEmailMessage {
  readonly from: string;
  readonly to: string;
  readonly headers: Headers;
  readonly raw: ReadableStream;
  readonly rawSize: number;

  forward(rcptTo: string, headers?: Headers): Promise<void>;
  reply(message: EmailMessage): Promise<void>;
  setReject(reason: string): void;
}

interface EmailMessage {
  readonly from: string;
  readonly to: string;
  content: string;
}
