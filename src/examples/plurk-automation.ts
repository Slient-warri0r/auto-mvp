/**
 * Plurk Registration and Posting Automation
 *
 * Usage:
 *   npx tsx src/examples/plurk-automation.ts
 */

import { AdsPowerConnector } from '../core/adspower-connector.js';
import { simpleParser } from 'mailparser';

const EMAIL = 'lpt.isocial@gmail.com';
const EMAIL_APP_PASSWORD = 'kuygfwmnkmjcwycj';

async function getVerificationCodeFromEmail(): Promise<string | null> {
  console.log('Connecting to Gmail to check for verification code...');

  return new Promise((resolve) => {
    // Use IMAP to connect to Gmail
    import('imap').then((ImapModule) => {
      const Imap = ImapModule.default;
      const imap = new Imap({
        user: EMAIL,
        password: EMAIL_APP_PASSWORD,
        host: 'imap.gmail.com',
        port: 993,
        tls: true,
        tlsOptions: { rejectUnauthorized: false },
      });

      const timeout = setTimeout(() => {
        try { imap.end(); } catch {}
        resolve(null);
      }, 90000); // 90 seconds timeout

      imap.once('ready', () => {
        imap.openBox('INBOX', true, (err, _box) => {
          if (err) {
            console.log('Failed to open inbox:', err);
            clearTimeout(timeout);
            imap.end();
            resolve(null);
            return;
          }

          // Search for plurk emails
          imap.search(['UNSEEN', ['SINCE', new Date(Date.now() - 30 * 60 * 1000)]], (err, results) => {
            if (err || !results?.length) {
              console.log('No recent emails found');
              clearTimeout(timeout);
              imap.end();
              resolve(null);
              return;
            }

            // Get the 5 most recent emails
            const sorted = results.sort((a: number, b: number) => b - a).slice(0, 5);
            console.log(`Checking ${sorted.length} recent emails for Plurk...`);

            let processed = 0;
            let foundCode: string | null = null;

            for (const id of sorted) {
              imap.fetch(`${id}`, { bodies: '' }).on('message', (msg) => {
                msg.on('body', (stream) => {
                  simpleParser(stream).then((parsed) => {
                    const from = parsed.from?.text || '';
                    const subject = parsed.subject || '';
                    const html = parsed.html as string || '';
                    const text = parsed.text || '';

                    console.log(`  Email: ${subject} from ${from}`);

                    // Look for plurk verification
                    if (from.toLowerCase().includes('plurk') || subject.toLowerCase().includes('plurk')) {
                      console.log('  → Found Plurk email!');

                      // Try to find 6-digit code in HTML
                      const htmlMatch = html.match(/\b(\d{6})\b/);
                      if (htmlMatch) {
                        foundCode = htmlMatch[1];
                        console.log(`  → Found verification code: ${foundCode}`);
                      }

                      // Try plain text too
                      if (!foundCode) {
                        const textMatch = text.match(/\b(\d{6})\b/);
                        if (textMatch) {
                          foundCode = textMatch[1];
                          console.log(`  → Found code in text: ${foundCode}`);
                        }
                      }
                    }

                    processed++;
                    if (processed >= sorted.length) {
                      clearTimeout(timeout);
                      imap.end();
                      resolve(foundCode);
                    }
                  }).catch(() => {
                    processed++;
                    if (processed >= sorted.length) {
                      clearTimeout(timeout);
                      imap.end();
                      resolve(null);
                    }
                  });
                });
              }).on('end', () => {});
            }
          });
        });
      });

      imap.once('error', (err) => {
        console.log('IMAP error:', err);
        clearTimeout(timeout);
        resolve(null);
      });

      imap.connect();
    });
  });
}

async function main() {
  const profileId = process.env.ADSPOWER_PROFILE_ID || 'k15xkcrv';
  const connector = new AdsPowerConnector({
    profileId,
    apiHost: process.env.ADSPOWER_API_HOST || 'http://local.adspower.net:50325',
  });

  try {
    console.log('Connecting to AdsPower profile...');
    const page = await connector.connect();
    console.log('Connected!');

    // Clear cookies for fresh start
    console.log('\nClearing cookies...');
    await page.context().clearCookies();

    // Navigate to Plurk register
    console.log('\nNavigating to Plurk register...');
    await page.goto('https://www.plurk.com/register', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: './screenshots/plurk-01-register-page.png' });

    // Click sign up link if needed
    const signUpLink = page.locator('a:has-text("Don\'t have an account"), a:has-text("Sign Up")').first();
    if (await signUpLink.isVisible({ timeout: 2000 }).catch(() => false)) {
      await signUpLink.click();
      await page.waitForTimeout(2000);
    }

    // Get form inputs
    const inputs = await page.locator('input').all();
    console.log(`\nFound ${inputs.length} inputs`);

    const email = EMAIL; // Use real email
    const password = 'PlurkTest@123';
    const nickname = `User${Date.now() % 100000}`;

    console.log(`\nRegistering with:
  Email: ${email}
  Password: ${password}
  Nickname: ${nickname}`);

    // Fill form
    const emailInput = page.locator('input[name="email"]').first();
    const passwordInput = page.locator('input[name="password"]').first();
    const nickInput = page.locator('input[name="nickname"]').first();
    const termsCheckbox = page.locator('input[name="policy"]').first();

    if (await emailInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await emailInput.fill(email);
      console.log('Filled email');
    }
    if (await passwordInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await passwordInput.fill(password);
      console.log('Filled password');
    }
    if (await nickInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await nickInput.fill(nickname);
      console.log('Filled nickname');
    }
    if (await termsCheckbox.isVisible({ timeout: 2000 }).catch(() => false)) {
      await termsCheckbox.check();
      console.log('Checked terms');
    }

    await page.waitForTimeout(500);
    await page.screenshot({ path: './screenshots/plurk-02-form-filled.png' });

    // Handle reCAPTCHA if present (may require manual solving)
    const recaptcha = page.locator('.g-recaptcha, #recaptcha, [data-sitekey]').first();
    if (await recaptcha.isVisible({ timeout: 2000 }).catch(() => false)) {
      console.log('\n⚠️ reCAPTCHA detected - you may need to solve it manually');
      console.log('Press continue after solving CAPTCHA or check "I am not a robot" if visible');
      await page.waitForTimeout(3000);
    }

    // Submit
    const submitBtn = page.locator('button[type="submit"]').first();
    if (await submitBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await submitBtn.click();
      console.log('Clicked submit');
      await page.waitForTimeout(3000);
    }

    await page.screenshot({ path: './screenshots/plurk-03-after-submit.png' });

    const url = page.url();
    console.log(`\nURL after submit: ${url}`);

    // Check for verification modal
    const verifyModal = page.locator('text=/welcome|complete your registration|activation/i').first();
    if (await verifyModal.isVisible({ timeout: 3000 }).catch(() => false)) {
      console.log('\n📧 Email verification required!');
      console.log('Checking email for verification code...');

      // Wait a moment for email to arrive
      await page.waitForTimeout(5000);

      const code = await getVerificationCodeFromEmail();
      if (code) {
        console.log(`\n✅ Found verification code: ${code}`);

        // Try to find and fill verification code input
        const codeInput = page.locator('input[name*="code"], input[name*="verify"], input[placeholder*="code"]').first();
        if (await codeInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await codeInput.fill(code);
          console.log('Filled verification code');

          const verifyBtn = page.locator('button:has-text("Verify"), button:has-text("Activate"), button:has-text("Confirm")').first();
          if (await verifyBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
            await verifyBtn.click();
            console.log('Clicked verify');
            await page.waitForTimeout(2000);
          }
        }
      } else {
        console.log('\n⚠️ Could not find verification code automatically');
        console.log('Please check your email and enter the code manually');
      }
    }

    await page.screenshot({ path: './screenshots/plurk-04-verification.png' });

    // Try to post a plurk
    console.log('\n--- Attempting to Post ---');
    await page.goto('https://www.plurk.com', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    const plurkInput = page.locator('textarea[name="content"], .textareaClone').first();
    if (await plurkInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      console.log('Found plurk input, posting...');
      await plurkInput.fill('Xin chào! Đây là bài viết tự động từ browser automation SDK 🚀');
      await page.waitForTimeout(300);

      const postBtn = page.locator('button[type="submit"], .submit_plurk').first();
      if (await postBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await postBtn.click();
        console.log('✅ Posted successfully!');
      }
    } else {
      console.log('Could not find plurk input - might need email verification first');
    }

    await page.screenshot({ path: './screenshots/plurk-05-final.png' });
    console.log('\n✅ Done! Check screenshots in ./screenshots/');

  } catch (error) {
    console.error('Error:', error);
  } finally {
    console.log('\nBrowser stays open. Press Ctrl+C to exit.');
    await new Promise(() => {});
  }
}

main().catch(console.error);
