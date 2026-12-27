const { SarvamAIClient } = require("sarvamai");

if (!process.env.SARVAM_API_KEY) {
  console.error("SARVAM_API_KEY is not set. Add it to .env first.");
  process.exit(1);
}

const client = new SarvamAIClient({ apiSubscriptionKey: process.env.SARVAM_API_KEY });

(async () => {
  const res = await client.chat.completions({
    model: "sarvam-105b-conversations",
    messages: [{ role: "user", content: "Say hello in Hindi and English, in one line." }],
  });
  console.log(res.choices[0].message.content);
})();
