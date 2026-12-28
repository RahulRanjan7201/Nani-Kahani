# Nani-Kahani

Nani tells the story. Your child learns from it.

A grandparent speaks a short story in their own language. Nani-Kahani turns it
into a picture story, five new words and three questions for a child aged 4 to 8.
The grandparent sends it to the child's phone with a private link. When the child
finishes, they tap "Tell Nani", and the stars show up on the grandparent's quilt.

No story in mind? Tap **Write a story for me**: pick an idea or type a few words,
and the app writes a short story the way a grandparent tells it, then reads each
page in a computer voice. These stories are always labelled "Written by the app ·
computer voice", so a child never mistakes it for their grandparent's real voice.

At the end of a story the child can tap **Make a story**: three taps on pictures
(who, where, what happens) and AI writes a new one, read aloud page by page. It is
always labelled "Made by AI, computer voice". An adult can turn this off in
**Family** before sending a link.

The last screen gives the child one question to ask, read aloud, and a big
**Call Nani** button. When the child has finished, the patch on the grandparent's
phone shows an idea for tomorrow's story.

A short walkthrough lights up the real buttons the first time a grandparent opens
the home, recording and lesson screens. It can be skipped at any step, switched off
in **Family**, and opened again with **Help**. In a lesson, the Story, Words, Quiz
and Stars buttons jump between parts, and home shows one card with the next step.

On a phone, home offers to **install** the app (also in **Family**). It then opens
from its own icon, but still needs the internet to start.

## Languages

Stories, words, questions and sound work in Hindi, English, Bengali, Gujarati,
Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu. Each story is written
directly in its language and safety-checked in it.

**Maithili** works differently, because Sarvam lists it for speech-to-text and
translation but not for its chat models or voices. AI writes the story in Hindi, the
Hindi is safety-checked, and Sarvam-Translate turns it into Maithili. It is read
aloud in Hindi, and the screen says so.

Menus are in `public/i18n/`, one file per language. `scripts/translate-menus.js`
makes the missing ones once; without `--run` it only counts the cost. Languages
under `unchecked` in `index.json` still need a native speaker's check.

The pictures are detailed drawings made for this app, not photos and not made by an
image model.

Built for the Sarvam Year-End Hackathon 2026, track "Call Family More".

## Sarvam AI tools used

| Step | Sarvam API | Model |
| --- | --- | --- |
| Hearing the story (and a child's spoken answer) | Speech to text | `saaras:v4` |
| Making pages, words and questions | Chat completions | `sarvam-105b-conversations` |
| Checking that a story is safe for a small child | Chat completions | `sarvam-105b` |
| Writing a new story from a topic (optional) | Chat completions | `sarvam-105b-conversations` |
| Story in the child's reading language | Translate | `sarvam-translate:v1` |
| Reading a new word, or a written story's page, aloud | Text to speech | `bulbul:v3` (`ishita` for Nani/Dadi, `shubh` for Nana/Dada) |

A lesson costs one speech-to-text call per 25 seconds of recording, two chat calls
(writing, then the safety check; four if it has to try again) and at most one
translate call. Opening a shared link never makes a lesson again.
A written story costs the same, without speech-to-text. Words and
pages read aloud are cached on the server, so each costs one call. Voices are set
in `VOICES` in `sarvam.js`.

## Run it

Needs Node.js 20.12 or newer.

```sh
npm ci
cp .env.example .env    # then put your SARVAM_API_KEY in .env
npm start               # http://localhost:3000
```

Tap **Try a sample story** on the home screen to look around: it works without a
key or a database. Its five words were read once by Bulbul and ship with the app.

`MONGODB_URI` is optional. Without it, everything works except sending to a
child: the "Send to child" button is hidden.

## Try it on two phones

1. Deploy to Render with `render.yaml` (Node 22, health check `/api/config`) and set `SARVAM_API_KEY` and `MONGODB_URI`
   (a free MongoDB Atlas cluster works). Phones need HTTPS for the microphone.
2. Grandparent's phone: open the site, tap **Family**, choose Nani/Dadi/Nana/Dada,
   type the child's name and reading language, and tap **Save**.
3. Tap **Tell a story**, tap the round button, speak for at least 5 seconds, tap **Finish story**.
4. When the lesson is ready, tap **Send to child**, read the message, tap **Send**,
   then **Send on WhatsApp** (you pick the contact) or **Copy link**.
5. Child's phone: open the link. Tap **Open**: the patch unfolds and the
   grandparent's voice plays. Go through the pages, words and questions.
   On the last screen tap **Tell Nani**.
6. Grandparent's phone: go back to the quilt (or switch back to the tab).
   The patch now says "Finished by" and the child's name, with a gold border.

## Safety

Every AI-made story goes through `guardrails.js`, whoever asked for it:

1. **Input.** A child's request holds only ids from fixed lists, never typed text.
   A grandparent's topic is cut to 80 letters and refused if it is unsafe or tries
   to give the model orders. Topics and transcripts are sent as marked data, never
   in the system prompt. The child's typed nickname is taken out first.
2. **Rules.** The model gets a fixed list of what a story for ages 4 to 8 may not have.
3. **Output.** Only a well-formed lesson passes. Links, phone numbers, HTML, blocked
   words and the wrong script are refused.
4. **Second check.** A separate `sarvam-105b` call must answer exactly
   `{"safe": true}`. Anything else, or an error, counts as no.
5. **One retry.** Then the app shows a ready-made story and says so. A grandparent's
   own recording is never swapped: it stays on their phone to try again.
6. **Signed stories.** The server signs what it approved. Reading aloud and sending
   to a child work only for signed, unchanged text.

Logs hold short reason codes, never stories, names or audio.

Honest limits: no filter is perfect. The word lists cover English, Hindi and Hinglish;
other languages rely on the model's own check. Hindi and Marathi share a script, so
one cannot be told from the other. A name said in the recording, or spelled another
way than in Family, can still reach the model. The recording itself is not checked.
Ready-made stories are in Hindi and English only. An adult should listen first.

## Privacy

- Stories and recordings live in the grandparent's browser (IndexedDB). Nothing
  is uploaded until they tap **Send** after reading the consent message.
- A share holds the lesson, its translation, the languages, Nani/Dadi/Nana/Dada,
  the child's nickname and the recording (a written story has none). It is deleted 7 days after sending
  (MongoDB TTL index; the server also checks the time itself, because TTL
  deletion can run late), or at once with **Stop sharing** or **Delete story**.
- Home shows how many browsers have opened the site. Only the total is stored: no
  IP address, name or ID. Shared story links are not counted.
- Stories a child makes stay on the child's device. Only the three picture choices,
  the languages and the link's id are sent. No voice is recorded for them.
- The phone number for **Call Nani** is typed by an adult and kept only in the
  child's browser. It is used in a `tel:` link and never sent to the server.
- The link id is 128 random bits. A separate random owner key stays on the
  grandparent's phone; the server stores only its SHA-256 hash. Reading the
  result or deleting the share needs the owner key.
- "Tell Nani" sends only: words heard, right answers, total questions, and the
  time (set by the server). The child's voice and spoken words are never saved.
  A spoken answer goes to speech-to-text once and is then thrown away.
- Shared pages and data are sent with `X-Robots-Tag: noindex` and
  `Cache-Control: no-store`, and every page with `Referrer-Policy: no-referrer`.
- The server never logs request bodies, keys, the database address or links.
- Anyone who has the link can open the story while it lasts. Send it only to family.

## Limits

- Recording: up to 2 minutes and 3 MB, sent as pieces of about 25 seconds
  (Sarvam speech-to-text takes clips under 30 seconds). Audio types: WebM, Ogg,
  MP4/M4A, MP3, WAV, AAC, checked by their first bytes.
- A lesson has up to 6 pages, 5 words and 3 questions; text is cut to set lengths.
- Requests per IP in 10 minutes: 40 Sarvam calls, 120 other API calls.
- Whole site, per day (midnight in India): 120 speech-to-text, 200 chat, 60 translate
  and 200 text-to-speech calls. Change them with `DAILY_STT_CALLS`, `DAILY_CHAT_CALLS`,
  `DAILY_TRANSLATE_CALLS` and `DAILY_TTS_CALLS`. Only counts are stored: in MongoDB if
  it is set, otherwise in memory, where a restart sets them back to zero.
- With `TRUST_PROXY=1` the visitor's address comes from `X-Forwarded-For`, which a
  visitor may be able to fake. The daily limits hold either way.
- Stories from a child's choices, per day: 3 per device, 6 per link and 12 per visitor.
  The device limit is kept in the browser, so clearing it starts again; the others
  are on the server.
- A spoken answer: one piece, up to 1 MB.
- Story languages: the 11 that Sarvam supports. The app's own words: Hindi and English.
- No login. Stories are on one phone: clearing the browser deletes them.

## Tests

```sh
npm test               # server tests, with a pretend Sarvam server and an in-memory share store
npx playwright install chromium   # once
npm run e2e            # two browser profiles: make, send, open, finish, see the result; an app-written story;
                       # the sample without a key; cancelling a recording; the daily limit;
                       # refused ideas, ready-made stories, kept recordings
                       # and the child's story maker
npm run e2e -- --shots # also screenshots at 320, 390, 768 and 1280 px, English and Hindi
```

No test makes a real Sarvam call.

## Files

- `server.js`: plain Node.js HTTP server, request limits, security headers
- `sarvam.js`: every Sarvam call
- `guardrails.js`, `ready-stories.js`: story safety rules and the ready-made stories
- `budget.js`: daily limits for Sarvam calls
- `lesson.js`, `audio.js`: input checks (`cleanLesson`, `cleanAudio`)
- `db.js`, `share-routes.js`: private share links
- `public/`: vanilla JS app (`js/scenes.js` has the storybook pictures,
  drawn as fixed SVG, `js/art.js` the icons, `js/guide.js` the walkthrough,
  `js/maker.js` the child's story maker, `js/voice.js` the page reader,
  `js/call.js` the call button)
- `chat.js`: one chat call, to check that the Sarvam key works

Fonts: Baloo 2 and Mukta, SIL Open Font License (`public/fonts/LICENSE.txt`).
