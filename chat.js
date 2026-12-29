// One real chat call, to check that the Sarvam key works.
const { SarvamAIClient } = require('sarvamai');

if (!process.env.SARVAM_API_KEY) {
  console.error('SARVAM_API_KEY is not set. Add it to .env first.');
  process.exit(1);
}

// Stops waiting after 30 seconds. Tries again when Sarvam is busy or down.
const client = new SarvamAIClient({ apiSubscriptionKey: process.env.SARVAM_API_KEY, timeoutInSeconds: 30, maxRetries: 2 });

function explain(err) {
  const code = err.body?.error?.code;
  if (err.statusCode === 402 || code === 'insufficient_quota_error') return 'No Sarvam credits are left. Add credits in the Sarvam dashboard.';
  if (err.statusCode === 403) return 'Sarvam did not accept the key. Check SARVAM_API_KEY in .env.';
  if (err.statusCode === 429 || err.statusCode === 503) return 'Sarvam is busy. Wait a minute and try again.';
  return `The call failed (${err.statusCode || err.name}${code ? `, ${code}` : ''}).`;
}

(async () => {
  try {
    const res = await client.chat.completions({
      model: 'sarvam-105b-conversations',
      messages: [{ role: 'user', content: 'Say hello in Hindi and English, in one line.' }],
    });
    console.log(res.choices[0].message.content);
  } catch (err) {
    console.error(explain(err));
    process.exitCode = 1;
  }
})();
