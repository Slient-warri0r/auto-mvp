/**
 * Test Gmail IMAP email checker
 */
import { config } from 'dotenv';
config();

import { GmailImapChecker, loadGmailConfig } from '../core/gmail-imap-checker.js';

async function main() {
  const targetEmail = process.argv[2];

  if (!targetEmail) {
    console.log('Usage: npx tsx src/examples/test-email-checker.ts <email>');
    console.log('Example: npx tsx src/examples/test-email-checker.ts testuser@devwp.buzz');
    process.exit(1);
  }

  const gmailConfig = loadGmailConfig();
  if (!gmailConfig) {
    console.error('Error: Gmail config not found in .env');
    console.error('Please set GMAIL_USER and GMAIL_APP_PASSWORD');
    process.exit(1);
  }

  console.log(`Gmail: ${gmailConfig.user}`);
  console.log(`Checking for emails to: ${targetEmail}`);
  console.log('');

  const checker = new GmailImapChecker(gmailConfig);

  try {
    // Check for recent emails
    const result = await checker.checkForEmail(targetEmail, {
      sinceDate: new Date(Date.now() - 60 * 60 * 1000), // Last 1 hour
    });

    if (result.found) {
      console.log('Found email!');
      console.log(`  Subject: ${result.subject}`);
      console.log(`  From: ${result.from}`);
      console.log(`  Date: ${result.date}`);
      if (result.code) {
        console.log(`  Verification Code: ${result.code}`);
      }
      if (result.link) {
        console.log(`  Verification Link: ${result.link}`);
      }
      console.log('');
      console.log('Text preview:');
      console.log(result.fullText?.slice(0, 500));
    } else {
      console.log('No matching emails found');
      console.log('');
      console.log('Waiting for new email (60s timeout)...');

      const waitResult = await checker.waitForVerification(targetEmail, {
        timeout: 60000,
        pollInterval: 5000,
      });

      if (waitResult.found) {
        console.log('');
        console.log('New email received!');
        console.log(`  Subject: ${waitResult.subject}`);
        if (waitResult.code) console.log(`  Code: ${waitResult.code}`);
        if (waitResult.link) console.log(`  Link: ${waitResult.link}`);
      } else {
        console.log('No email received within timeout');
      }
    }
  } catch (error) {
    console.error('Error:', error);
  }
}

main();
