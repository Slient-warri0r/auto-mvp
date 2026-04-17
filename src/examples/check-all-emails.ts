/**
 * Check all recent emails to devwp.buzz domain
 */
import { config } from 'dotenv';
config();

import Imap from 'imap-simple';

async function main() {
  const user = process.env.GMAIL_USER!;
  const password = process.env.GMAIL_APP_PASSWORD!;

  console.log(`Gmail: ${user}`);
  console.log('Checking recent emails...\n');

  const connection = await Imap.connect({
    imap: {
      user,
      password,
      host: 'imap.gmail.com',
      port: 993,
      tls: true,
      authTimeout: 30000,
      tlsOptions: { rejectUnauthorized: false },
    },
  });

  try {
    await connection.openBox('INBOX');

    // Get emails from last 24 hours
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    const messages = await connection.search(
      [['SINCE', yesterday]],
      { bodies: ['HEADER.FIELDS (FROM TO SUBJECT DATE)'], markSeen: false }
    );

    console.log(`Found ${messages.length} emails from last 24h:\n`);

    for (const msg of messages.slice(0, 20)) {
      const header = msg.parts.find((p: any) => p.which.startsWith('HEADER'))?.body;
      if (header) {
        const to = header.to?.[0] || 'unknown';
        const from = header.from?.[0] || 'unknown';
        const subject = header.subject?.[0] || 'no subject';
        const date = header.date?.[0] || '';

        // Highlight devwp.buzz emails
        const isDevwp = to.toLowerCase().includes('devwp.buzz');
        const prefix = isDevwp ? '>>> ' : '    ';

        console.log(`${prefix}To: ${to.slice(0, 50)}`);
        console.log(`${prefix}From: ${from.slice(0, 50)}`);
        console.log(`${prefix}Subject: ${subject.slice(0, 60)}`);
        console.log(`${prefix}Date: ${date}`);
        console.log('');
      }
    }
  } finally {
    connection.end();
  }
}

main().catch(console.error);
