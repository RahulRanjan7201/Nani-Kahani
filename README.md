# Nani-Kahani

![A chat where a child only says hello to Nani, then the words "Give them a story to talk about", beside a story page and the Call Nani card from the app](docs/x-post.png)

**A grandparent tells a story in their own language. The child hears it, learns from it, and calls them back.**

- **Live:** https://nani-kahani.onrender.com
- **Demo video (about 2 and a half minutes, with sound):** [docs/nani-kahani-demo.mp4](docs/nani-kahani-demo.mp4): the problem, the answer, and the app working
- **New today (1.5 minutes, with sound):** [docs/nani-kahani-new-29-dec.mp4](docs/nani-kahani-new-29-dec.mp4)
- **90-second demo script:** [docs/DEMO.md](docs/DEMO.md)
- **Version:** 1.1.0-beta.1. It is a beta. Real families have tried it, and its maker has copied their own voice with it.
- Sarvam Year-End Hackathon 2026, track "Call Family More"

| Home | The story | A new word | Call Nani |
| --- | --- | --- | --- |
| ![Home: Tell a story, or try a sample story](docs/screenshots/home.png) | ![A story page in Hindi and English, with a Listen button](docs/screenshots/story.png) | ![A word card for the Hindi word for kite](docs/screenshots/word.png) | ![A question to ask Nani, and a Call Nani button](docs/screenshots/call.png) |

The screenshots show the built-in sample story.

[![Watch the demo video](docs/screenshots/video.png)](docs/nani-kahani-demo.mp4)

**[Intro video](docs/intro-video.mp4)** (3 min 54 s): the problem, our solution, and the app working. It shows
the newest screens: languages for the voice sample, topics, and how the child hears a recorded story. It was filmed in
a test copy of the app on 29 December 2026, without new Sarvam calls. Notes in the film say which replies are examples.

The video was recorded on the live site on 29 December 2026, without new Sarvam calls. The story that appears after
the recording and the link that is sent are examples. The story in a copied voice replays a real test from 28 December 2026.
The voice copied in that film is a Sarvam computer voice, not a real person's.

**On this page:** [What it does](#what-it-does) · [Run it](#run-it) · [Sarvam products used](#sarvam-products-used) · [How to use the app](#how-to-use-the-app) · [Safety](#safety) · [Privacy](#privacy) · [Tests](#tests) · [Honest limits](#honest-limits)

## What it does

1. **The grandparent talks** for up to 2 minutes, in their own language. They can also photograph an old letter, or let the app write a story.
2. **The app makes a lesson:** picture pages in two languages, up to five new words and three questions.
3. **The grandparent sends one private link,** on WhatsApp or any other app. It works for 7 days.
4. **The child, aged 4 to 8, taps once.** The story plays by itself, and the child wins stars.
5. **The child calls them,** with one question to ask and a big **Call Nani** button.

## Run it

You need [Node.js](https://nodejs.org) 20.12 or newer.

```sh
git clone https://github.com/RahulRanjan7201/Nani-Kahani.git
cd Nani-Kahani
npm ci
cp .env.example .env    # in Windows PowerShell: Copy-Item .env.example .env
npm start               # http://localhost:3000
```

The sample story and the story videos work without a key. To make stories, put `SARVAM_API_KEY` in `.env`. To send
them, add `MONGODB_URI` too. More in [For developers](#for-developers).

## Sarvam products used

| | Product | What it does here |
| --- | --- | --- |
| 1 | Speech to text | Hears the grandparent's story, and a child's spoken answer |
| 2 | Chat (Sarvam 105B) | Turns it into a lesson, writes stories, and checks they are safe for a child |
| 3 | Translate | Puts the story in the language the child reads |
| 4 | Text to speech (Bulbul) | Reads words and stories aloud |
| 5 | Instant Voice Cloning | Reads an app-written story in a copy of the grandparent's voice, if they agree |
| 6 | Document AI | Reads a photo of a grandparent's letter |
| 7 | Transliteration | Shows the story in English letters |
| 8 | Language identification | Finds the language of a typed idea |
| 9 | Pronunciation dictionary | Tells the English voice how to say Nani or diya |

Every call is in [sarvam.js](sarvam.js). Models and costs: [How each Sarvam model is used](#how-each-sarvam-model-is-used).

## New today: 29 December 2026

[![Watch what is new](docs/screenshots/video-new.png)](docs/nani-kahani-new-29-dec.mp4)

**[Watch the new features](docs/nani-kahani-new-29-dec.mp4)** (about a minute and a half, with sound). It was recorded on
a test copy of the app. The letter, its story and the Sarvam replies in the first three
scenes are examples, not real results. So are the first four screenshots.

| A photo of a letter | Check the words first | Read in English letters |
| --- | --- | --- |
| ![A photo of a letter, its language, and a box to agree before it is sent](docs/screenshots/new-letter.png) | ![The words read from the letter, ready to correct](docs/screenshots/new-check.png) | ![A Hindi story page with the same words in English letters](docs/screenshots/new-letters.png) |

| The story follows your language | Story videos | Menus in six languages |
| --- | --- | --- |
| ![An idea typed in Tamil, and Tamil chosen for the story](docs/screenshots/new-idea.png) | ![A story video with the spoken word lit up](docs/screenshots/new-videos.png) | ![The home screen in Tamil](docs/screenshots/new-languages.png) |

| A hello for the coming festival | The story shelf | Swipe to turn the page |
| --- | --- | --- |
| ![The opening screen: New Year is coming, with Nani, two children and fireworks](docs/screenshots/festival-splash.png) | ![One big story card with Continue and Name buttons](docs/screenshots/shelf.png) | ![A hand shows how to swipe a story page](docs/screenshots/swipe.png) |

**Four more Sarvam products, nine in all**

- **Document AI:** a photo of a grandparent's letter becomes a lesson, after the family has
  corrected the words. [How it works](#a-story-from-a-letter)
- **Transliteration:** tick **Show it in English letters too** to help a child who speaks the
  language but cannot read its script yet.
- **Language identification:** type an idea in any supported language, and the story follows it.
- **Pronunciation dictionary:** tells the English voice how to say Nani, diya or ladoo.

Each one works with the real Sarvam: see [Tried for real](#tried-for-real).

**For children**

- [A two-second festival hello](#a-hello-for-the-coming-festival) when the app opens, with a moving cartoon for the season.
- [Swipe through a story, and pick one from the story shelf](#easy-to-move-through-for-a-child-who-cannot-read-yet), without reading a word.
- [Story videos](#story-videos-swipe-without-the-risks-of-a-video-site): five short animated stories, with no adverts and no endless feed.
- [The Story Director](#the-story-director-pages-that-come-alive): pages that move, with effects chosen from a safe list.
- [A sent story plays by itself](#the-whole-story-with-one-tap) after one tap on **Open**, with **Pause**.
- [Saying the answer](#saying-the-answer) in the quiz works more reliably, and in the sample too.
- Soft background music under a story, with a box to turn it off.
- Sparkles, soft sounds, and a surprise for each tap. A star flies from a right answer to its place, new words turn over
  like cards, the picture in the middle of the shelf wakes up, and the phone on **Call Nani** rings.

**For families**

- [Help and safety](#help-and-safety): who to call, and a family secret word against copied voices.
- Menus in Bengali, Marathi, Tamil and Telugu, as well as Hindi and English.
- Send a story with the phone's own share menu, not only WhatsApp.

## The problem

Many grandchildren live far from their grandparents, and a call can be hard to
start: a small child does not know what to say, and may not know the language well.
A grandparent has the stories, but not always a way to share them.

Nani-Kahani gives them something to talk about. The grandparent just talks, for up
to 2 minutes. The app turns that into picture pages, five new words and three
questions for a child aged 4 to 8, and makes a private link to send. The child hears
their grandparent's real voice, plays through the lesson, and ends on one question
to ask and a big **Call Nani** button. The stars show up on the grandparent's quilt,
with an idea for tomorrow's story.

## Try it in 60 seconds

No sign-up and no microphone needed.

1. Open https://nani-kahani.onrender.com. The free server sleeps when nobody uses it,
   so the first visit can be slow.
2. Tap **Try a sample story**, then **Open**, as a child would.
3. The four pages play by themselves in a computer voice. Touch the page or tap **Pause** to stop.
4. After five words, answer three questions for three stars. **Skip** jumps over the quiz.
5. On the last screen, tap **Call Nani**. In the sample it is a demo: nobody is called.

Then tap **Tell a story** to make one from your own voice, or let the app write one.

## How to use the app

### Grandparent

| 1. Tell a story | 2. Or let the app write one | 3. Add your voice (optional) | 4. Listen, then send |
| --- | --- | --- | --- |
| ![Tell a story: ideas to talk about and a round Start button](docs/screenshots/record.png) | ![Write a story: pick an idea and a language, and choose a copy of your voice](docs/screenshots/write.png) | ![Add my voice: a tick box and a consent sentence to read aloud](docs/screenshots/voice.png) | ![Send to child: hear the whole story before going on](docs/screenshots/send.png) |

First, open **Family** once: choose Nani, Dadi, Nana or Dada, the child's name and the
language the child reads, then tap **Save**.

1. **Tell a story.** Tap **Tell a story**, then the round **Start** button. Allow the
   microphone, talk for 5 seconds to 2 minutes, and tap **Finish story**.
   Then pick how the child hears it: your own recording, or the same story in another
   language, read by an AI copy of your voice or by the computer. Tap **Make the story**.
2. **Or let the app write one.** Tap **Write a story for me**, pick one of eight
   topics and an idea, or type your own. Choose the language, the length (up to 12 pages)
   and who reads it, then tap **Write the story**.
3. **Add your voice, if you want to.** Tap **Add my voice**, tick the box, pick one of
   eleven languages, tap **Start recording** and read the sentence aloud. Each grandparent
   on the phone can save one. Then pick **AI copy of Nani's voice** under
   **Who reads the story?** Use only your own voice.
4. **Send it.** Tap **Send to child**. If the story uses a copy of your voice, listen to
   all of it first. Read the message, tap **Send**, then **Send on WhatsApp**,
   **Share another way** (your phone's own share menu) or **Copy link**. The link works
   for 7 days. It is private, so please don't post it in public.
5. **See the stars.** When the child has finished and tapped **Tell Nani**, your quilt
   shows it, with an idea for the next story.

To take a story back, open it and tap **Stop sharing** or **Delete story**. To remove your
voice, open **Family** and tap **Delete my voice sample**.

### Child

| 1. Open the gift | 2. Read and listen | 3. Answer for stars | 4. Call Nani |
| --- | --- | --- | --- |
| ![A gift from Nani, labelled as written by the app in an AI copy of her voice](docs/screenshots/gift.png) | ![A story page in Hindi and English with a listen button](docs/screenshots/listen.png) | ![A quiz question answered right, with a star](docs/screenshots/quiz.png) | ![A question for Nani and a Call Nani button](docs/screenshots/call.png) |

1. Open the link and tap **Open**. The story plays and turns its own pages.
2. Tap the picture to pause or play. Swipe left for the next page and right for the one before,
   or use **Next** and **Back**.
3. Some pages ask the child to **Join in**, like waving to the moon.
4. After the five words, answer three questions for stars. Each one is read aloud, and **Skip** goes past them.
5. **More stories** on the last page opens the story shelf.
6. Tap **Tell Nani** to send your stars, then **Call Nani**. The first time, a grown-up
   types the phone number. It stays on that phone.

**On a phone**, open **Family** and use **Put Nani-Kahani on your phone** to get an app icon.
**Language:** tap the globe at the top. **Stuck?** Tap **Help**.

## How each Sarvam model is used

Every call is in `sarvam.js`.

| Step | Sarvam API | Model |
| --- | --- | --- |
| Hearing the grandparent's story, and a child's spoken answer | Speech to text | `saaras:v4` |
| Turning the story into pages, words and questions | Chat completions | `sarvam-105b-conversations` |
| Writing a new story from an idea or a child's picture choices | Chat completions | `sarvam-105b-conversations` |
| A second, separate check that a story is safe for a small child | Chat completions | `sarvam-105b` |
| The story in the language the child reads, and in Maithili | Translate | `sarvam-translate:v1` |
| Reading words, app-written pages and the question aloud | Text to speech | `bulbul:v3` |
| Reading an app-written story in a copy of the grandparent's voice, if they agreed | Instant Voice Cloning | Sarvam's docs name no model |
| A photo of a grandparent's letter, read into text they can correct | Document AI (Parse) | Sarvam Vision (its default) |
| The story in English letters, for a child who speaks the language but cannot read its script | Transliteration | Sarvam's docs name no model |
| Finding the language of a typed idea, to choose the story's language | Language identification | Sarvam's docs name no model |
| How the English voice says Nani, diya or ladoo (`pronunciation.json`) | Pronunciation dictionary | used by `bulbul:v3` |

The last four were each tried with the real Sarvam on 29 December 2026.

A lesson costs one speech-to-text call per 25 seconds of recording, two chat calls
(four if it has to try again) and at most one translate call for the child's language.
A Maithili story needs more translate calls. Sounds are cached on the server.
Opening a shared link never makes a lesson again.

Stories work in Hindi, English, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia,
Punjabi, Tamil and Telugu. **Maithili** works differently, because Sarvam lists it for
speech-to-text and translation but not for its chat models or voices: the story is
written and safety-checked in Hindi, translated into Maithili, and read aloud in
Hindi. The screen says so.

## Safety

Anything written by the app is labelled, on the grandparent's screen and the child's,
and so is the voice that reads it: "computer voice" or "AI copy of Nani's voice". An adult can turn off the
child's own story maker in **Family**.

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

### When Sarvam is slow, busy or out of credits

Every Sarvam request goes through `call` in `sarvam.js`:

- **Time limit:** 45 seconds for each request, all its tries together. The browser waits up to
  200 seconds for the whole answer, because one story needs several requests.
- **Tries again** after 429, 500, 502, 503 or a broken connection, as
  [Sarvam's docs](https://docs.sarvam.ai/api/getting-started/errors-troubleshooting.md) say:
  up to 3 tries, about 1 and 2 seconds apart, or as long as Sarvam asks for (`Retry-After`).
- **Never tries again** after a wrong request, a wrong key, a time limit, or
  `insufficient_quota_error` (402, no credits). With no credits left, the app says it is
  resting. Saved stories and the sample still open.
- **Nothing twice:** a second try at a letter photo carries the same `Idempotency-Key`, and
  the pronunciation list is never sent again by itself.
- The log has only the status and Sarvam's short code. The daily limits count a request
  once, however many tries it takes.

### A copy of the grandparent's voice

This is off until the grandparent turns it on, with **Add my voice**.

- **Consent is the sample.** They read aloud "I agree that this app may read stories in
  a copy of my voice…". The server turns that recording into text and refuses it if the
  sentence is not in it, so an ordinary clip of somebody is not enough.
- **Eleven languages to read in.** Pick Hindi, English, Bengali, Gujarati, Kannada, Malayalam,
  Marathi, Odia, Punjabi, Tamil or Telugu, and the sentence appears in that language, with
  its meaning in the menu's language below. The sentences are in `public/consent.json`.
- **One sample, all eleven.** Sarvam's copy can speak another language than the sample, so a
  sample read in Tamil can read a Hindi story. A Maithili story is read in Hindi. In **Family**,
  **Hear my copy** says a short hello in any of the eleven.
- **Only approved stories.** The copy reads only pages that passed the safety checks
  above, unchanged. It cannot be made to say typed text. Stories a child makes keep
  the computer voice.
- **Heard first.** The grandparent listens to the whole story before it can be sent,
  and can switch to the computer voice instead.
- **Always labelled**, on the gift, the title and every page.
- **Easy to undo.** **Family** has "Delete my voice sample". Stories already sent are
  deleted after 7 days, or at once with **Stop sharing**.

### Told in one language, heard in another
A grandparent can speak English and the child can hear Hindi, or any other of the app's
languages. The app tells the same story again from the recording's words, with the same safety
checks as every story. Every screen then says "Told by Nani", and whether an AI copy or the
computer voice reads it. The recording is not sent. It stays on the grandparent's phone.
The longest stories are written in two halves, because one answer from the model is too short
for 12 pages, and the whole story is checked together.

### The whole story with one tap
Every story has one big **Play whole story** button on its first page: the sample, a sent story, a
story the app wrote and a story the child made. Each page is read aloud and then turned. A story somebody
sent starts with the tap on **Open**.

- **Pause** and **Play** are one button, with the page that is playing beside it. **Next** and **Back** go on
  reading from the new page. A touch on the page pauses it too.
- After the last page it stops and offers **Now see the new words**. It never starts another story.
- Only the next page's sound is fetched ahead. If a page has no sound, **Tap to try again** keeps the place.
- It pauses when the phone is locked or the child leaves the app, and waits for a tap. While it plays, the
  screen stays on if the browser allows it.
- **A grandparent's own recording** is played once, from start to end. The app does not know which words
  belong to which page, so the pages only share out its time, and the screen says: "Nani's own voice. It
  may not match each page."

Soft music plays underneath. It is a small lullaby made for this app from plain notes, so nothing
is downloaded. A test keeps it at least 20 decibels below the sample's voice. It rests with
**Pause**, at each question and before the microphone opens, and **Soft music** on the first
page turns it off for good on that phone. Story videos use it too. A grandparent who checks a story hears no music.

### Short or long, and who reads it

Under **Write a story for me** a grandparent picks a **short** story (3 to 5 pages) or a **long** one
(up to 12), and **who reads it aloud**. They can choose any of Bulbul's 37 voices and tap **Hear this
voice** first, or let the app choose. Before the story is sent, they can still pick another voice on its first screen,
also for a story from a letter. The child hears the voice that was picked.

- **The app's own choice** follows the language of the story and the grandparent, from Sarvam's table of
  voices that suit each language (`public/voices.json`). An idea typed in Tamil gets a Tamil story and a
  voice that suits Tamil.
- **Speed and feeling** change by themselves: slower and softer on a night or rain page, livelier on a page
  with a drum or a kite, slowest for single words (`voices.js`).
- **A recorded story** gets a longer lesson when the grandparent talks for about a minute or more.
- **Hear this voice** only ever says our own greeting, at most 15 new voices a day for each visitor.
- Stories a child makes stay short, in Sarvam's default voice, so they never sound like the grandparent's story.

### Saying the answer
In the quiz a child can tap **Say it** and speak. The app tells Sarvam's `saaras:v4` which
language to expect and sends the answers on the screen as hints (`keyterms`). It stops by
itself when the child is quiet, allows for other spellings, and tries the child's own language
if the first try does not fit. It listens for up to 10 seconds and says **I can hear you!** once the
microphone hears a voice.

It accepts an answer only if exactly one fits, in this order (`public/js/heard.js`):

1. the exact answer, in the story's or the child's language
2. the answer inside a sentence ("मुझे लगता है पतंग")
3. a close spelling, also Hindi in English letters ("patang") or English in Hindi letters ("काइट")
4. its number ("दूसरा", "number two")

If it is not sure, it says **Did you mean one of these? Tap it.** and marks nothing wrong. Results of
one or two letters are treated as noise, unless they are exactly an answer, like आम. A blocked
microphone, silence, no internet and a used-up limit each have their own short message. Tapping an
answer always works, and a tap wins over a voice that comes late.
What was wrong before: numbers in a sentence and Hinglish were not understood, a late voice could count
as a second wrong try, and on an iPhone the microphone meter could stay at zero. The public sample has **Say it** too, with its own limit of 500
calls a day (`DAILY_SAMPLE_ANSWERS`), the same as for all speech to text. Set it lower to keep some calls back for real recordings.

### A hello for the coming festival
- For two seconds, the opening screen shows a moving cartoon for the next festival within three weeks. There are
  14 of these pictures, drawn for this app: New Year, kites, Pongal, Holi, Eid, Onam, Durga Puja, Diwali, Christmas
  and more. With no festival near, Nani and the children on the roof say hello.
- A tap skips it. It is shown once per visit, makes no sound, and stays still when the phone asks for reduced motion.
- The first screen then asks the grandparent, "How did you celebrate New Year when you were little?", with a button to tell that story.
- **It does not track where anyone is.** The app never asks for the phone's location. It uses the phone's date and the region chosen in
  **Family**, or else the language of the menus: Tamil gets Pongal, Gujarat gets Uttarayan. All of this stays on the phone.

### Easy to move through, for a child who cannot read yet
- **Swipe** left or right to turn a page. The page follows the finger. A swipe may do only what **Next** and
  **Back** may do: it cannot skip an open question, answer one or call anyone. The buttons stay, and the
  arrow keys work too.
- **Tap the picture** to play or pause. A row of big stitches on top shows the page.
- **The story shelf** ([/stories](https://nani-kahani.onrender.com/stories)) shows one big picture card at a time: the story that
  was sent, the sample, four of our own, and those the child made. A speaker button says the name. A finished
  story has a star, a half-read one says **Continue**. The shelf ends, and nothing on it starts by itself.
- **Home** is always in the same corner. The phone's **Back** goes one step back, and asks before a
  recording is dropped. The page and the answers are kept on that phone, never the share link itself.
- A grandparent's own screens keep plain buttons and do not turn with a swipe.

### Story videos: swipe, without the risks of a video site
**Story videos** on the first screen (or [/videos](https://nani-kahani.onrender.com/videos))
shows short animated stories, one per screen, with words that light up as they are read.
They are not YouTube videos: an outside player would bring adverts, suggestions nobody here has
checked, and tracking.

- **Only our own stories:** five that ship with the app, and up to five the child made with
  **Make a story**. Those were written by one model, checked by a second one and by fixed rules,
  and got their movement from the Story Director. A test runs the same fixed rules on the five.
- **Nothing starts before a tap.** After the first **Play**, a swipe plays the next video. A video
  that ends waits: the next story never starts by itself.
- **The list ends.** No endless feed, likes, comments, counters or links to other sites.

### The Story Director: pages that come alive
Sarvam has no image model, so none is used. In the same reply that writes the lesson,
`sarvam-105b-conversations` also chooses how each page moves: a visitor (a bird, a
lantern…), something in the air (leaves, stars…), a sound and a slow camera.

- **It only picks names from our lists.** It cannot send a picture, a link, a file or
  code. The server drops anything that is not on the list (`cleanPlay`).
- **The app has the last word.** A choice that does not suit the picture is swapped, so
  no parrot flies through a kitchen. Without a choice, each picture has its own effect.
- **Calm.** A page moves for under 5 seconds, after a tap, or while a voice reads, then
  rests. Its sounds come only from a tap and never play over a voice. Phones set to
  less movement show a still picture.
- **Nothing extra is sent or stored about the child**, and there is no extra Sarvam call.

It makes one set of choices per story; it is not a free-running agent.

## A story from a letter

On the recording screen, **Use a photo of a letter** turns a letter or diary page into a
lesson. The browser makes the photo smaller and leaves out hidden details such as the
place it was taken. Document AI reads it. The grandparent corrects the words, and only
then is a lesson made, with the same safety checks as any other story. If a check fails,
the app says so and never puts another story in its place. The story is labelled
"From Nani's letter · computer voice", on the child's phone too.

## Privacy

- A photo of a letter is sent only after somebody agrees. It passes through the server to
  Sarvam's Document AI, whose docs say it is kept for 8 days, and name no way to delete it
  sooner. This app does not store the photo.
- A typed idea is sent to Sarvam to find its language, and a story's words to write them in
  English letters. The pronunciation list has only the app's own words, no family names.

- Stories and recordings live in the grandparent's browser (IndexedDB). To make the
  lesson, the recording passes through the server to Sarvam's speech-to-text, and the
  text to Sarvam's chat and translate models. The server does not store them.
- A spoken quiz answer is recorded only after a tap on **Say it**, for 8 seconds at most.
  It passes through the server to Sarvam's speech-to-text. This app does not store it.
- A voice sample stays in the grandparent's browser. It goes through the server to Sarvam
  to check the consent and again for each story read with it. The server does not store
  it, no named voice is saved at Sarvam, and the child's phone never gets it. Sarvam's
  voice cloning docs do not say how long Sarvam keeps a sample.
- Nothing is shared or stored on the server until they tap **Send** after reading the
  consent message.
- A share holds the lesson, its translation, the languages, Nani/Dadi/Nana/Dada,
  the child's nickname and the recording (a written story has none, but has its pages
  read in the voice copy, if one was used). It is deleted 7 days after sending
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
- The region chosen in **Family** for festivals stays on the phone. The app never asks for its location.
- Shared pages and data are sent with `X-Robots-Tag: noindex` and
  `Cache-Control: no-store`, and every page with `Referrer-Policy: no-referrer`.
- The server never logs request bodies, keys, the database address or links.
- Anyone who has the link can open the story while it lasts. Send it only to family.

## Tests

```sh
npm test               # server tests, with a pretend Sarvam server and an in-memory share store
npx playwright install chromium   # once
npm run e2e            # two browser profiles: make, send, open, finish, see the result; an app-written story;
                       # the sample without a key or database; small phones and
                       # larger text; waiting and errors; cancelling a recording; the daily limit;
                       # the whole path in one go, from recording to call; a refused
                       # microphone, an ended link and no database;
                       # a story in a voice copy, from consent to the child's phone;
                       # refused ideas, ready-made stories, kept recordings
                       # and the child's story maker; swipes with a pretend touch screen,
                       # the phone's Back button and the story shelf;
                       # the festival hello for different dates and regions
npm run e2e -- --shots # also screenshots at 320, 360, 390, 768 and 1280 px, English and Hindi
```

These automatic tests make no real Sarvam calls, so they cost nothing.

On 29 December 2026, 16 screens in each menu language were also checked with axe-core
(contrast, names for screen readers): no faults found. The path from gift to stars works
with the keyboard alone, and nothing moves when the phone asks for reduced motion.

### Tried for real

**By people**

- Real families have used the app, and a child has swiped through stories on a phone.
- Stories play by themselves on a real Android phone.
- The app's maker read the consent sentence and copied their own voice.

**With the real Sarvam, on 29 December 2026**

- **Consent** was heard in all 11 languages, read by a computer voice. A Hindi "I do not agree" was refused.
- **A 12-page story** was written, and all 12 pages were read in a copied voice.
- **Told in English, heard in Telugu**, with a translation. A Maithili story and a child's Bengali story worked too.
- **A picture of a letter** in clear Hindi came back with every word right.
- **Spoken answers** in a computer voice were understood each time.
- **Safety:** an unsafe idea was refused, and a recording that asked for a scary story gave a gentle one.
- **Many families at once:** 1, 5, then 15 at the same time, on a computer with real Sarvam calls. All 74 steps
  worked, and a new story took about 3 to 4 seconds.

### Help and safety

One place for the child and the grandparent: **Help and safety** on Home, and **I need help** at the bottom of the
child's story shelf.

- **Who to call.** Up to two family numbers that a grown-up saves, and a ready message, "I need help. Please call me
  now." Then 112 (police, fire, ambulance). A child also sees Child Helpline 1098. A grandparent sees Elderline 14567 and
  1930 for money fraud.
- **It never calls or sends by itself.** Each button opens the phone's own dialler or messages, so a wrong tap does no harm.
- **A family secret word.** This app can copy a voice, and so can a cheat. The family agrees on a word face to face. The
  app never asks for the word: it keeps only a yes or no.
- **Who is calling?** A short practice with three pretend calls, different for a child and a grandparent. It teaches: ask
  for the word, hang up, call back on the saved number. There is no score, and a wrong answer can be tried again.
- **Private.** The names and numbers stay in this browser. Nothing here goes to the server or to Sarvam.

The numbers were checked on 30 December 2026: [112](https://www.mha.gov.in/en/commoncontent/emergency-response-support-system-erss),
[14567](https://pib.gov.in/PressReleasePage.aspx?PRID=1759358),
[1930](https://www.mha.gov.in/MHA1/Par2017/pdfs/par2022-pdfs/RS06042022/3908.pdf) and
[1098](https://childlineindia.org/a/about/childline-india).

## Honest limits

- **Help and safety** is not an emergency service. It needs a phone that can make calls, and the app needs the internet
  to open. The numbers work in India only. No real call was made to test them.

- No filter is perfect. An adult should listen to a story before sending it.
- Blocked-word lists exist for every story language, but they are short and native
  speakers have not checked them all. The model's own check does the rest. Hindi and Marathi share a script, so one
  cannot be told from the other.
- A name said in the recording, or spelled another way than in Family, can still reach
  the model. The recording itself is not checked, only its text.
- Ready-made stories, used when a new one fails the safety check, are in Hindi and
  English only.
- Menus are in Hindi, English, Bengali, Marathi, Tamil and Telugu. The last four were
  translated by AI on 29 December 2026. In those
  four, the pictures in the child's story maker do not say their names.
- Wording written by AI still needs a native speaker's check: those four menus with their safety page, their festival greetings,
  and the consent sentences that are not in Hindi or English.
- A 12-page plot can be a bit loose, and a retold story can change a small detail.
- The pictures are fixed drawings made for this app. The model picks one for each page
  from a list, so a picture can be only a rough match. They are not made by an image model.
- The consent sentence shows that the person in the recording agreed. It cannot show who
  they are: there is no login, and another voice clone could read it.
- Still to confirm: a child's own voice in **Say it**, a photo of real handwriting, an iPhone, a
  grandparent's copied voice, and how each of the ready voices sounds to a listener.
- English letters are a guide, not exact spelling: some Bengali words came out wrong.
- Festivals that move each year are listed for 2027 only, and some can fall a day earlier or later from place to place, so
  the app never shows a date. The list is short and leaves out many festivals.
- Chrome on Android may treat the phone's Back button differently when a screen changed without a tap.
- Opening a sent story reads all of it, so it uses up to 11 text-to-speech calls the
  first time (the server keeps the sound for later).
- Some of the Story Director's choices are only a rough match, such as a fish on a page about a cow.
- A copied voice can sound different from the real one. Listen to it before sending a story.
- "Call Nani" opens the phone's own dialler. The app cannot tell if a call was made.
- No login. Stories live on one phone: clearing the browser deletes them.
- The installed app still needs the internet to start.
- On a sleeping free server, the first page waits for the server to wake up.

### Numbers

- Recording: up to 2 minutes and 3 MB, sent as pieces of about 25 seconds
  (Sarvam speech-to-text takes clips under 30 seconds). Audio types: WebM, Ogg,
  MP4/M4A, MP3, WAV, AAC, checked by their first bytes.
- A lesson has up to 12 pages, 5 words and 3 questions; text is cut to set lengths.
- Requests per IP in 10 minutes: 40 Sarvam calls, 120 other API calls, and 80 for
  English letters. Photos of letters: 8 a day for each visitor, 3 MB each.
- Whole site, per day (midnight in India): 500 speech-to-text (the sample's
  spoken answers count too), 500 chat, 500 translate,
  500 text-to-speech and 500 voice cloning calls (one per page). Change them with `DAILY_STT_CALLS`, `DAILY_CHAT_CALLS`,
  `DAILY_TRANSLATE_CALLS`, `DAILY_TTS_CALLS` and `DAILY_CLONE_CALLS`. Also 500 transliterations (`DAILY_LETTERS_CALLS`),
  500 language checks (`DAILY_DETECT_CALLS`) and 500 photos of letters (`DAILY_LETTER_PHOTOS`). Only counts are stored: in MongoDB if
  it is set, otherwise in memory, where a restart sets them back to zero.
- With `TRUST_PROXY=1` the visitor's address comes from `X-Forwarded-For`, which a
  visitor may be able to fake. The daily limits hold either way.
- Stories from a child's choices, per day: 3 per device, 6 per link and 12 per visitor.
  The device limit is kept in the browser, so clearing it starts again; the others
  are on the server.
- Voice copy, per visitor and day: 10 samples checked, 6 stories read and 11 hellos. A sample is 5 to
  15 seconds.
- A spoken answer: one piece, up to 1 MB.

## For developers

### Run it on your computer

You need [Node.js](https://nodejs.org) 20.12 or newer and git. There is nothing to build:
the browser code is plain JavaScript.

```sh
git clone https://github.com/RahulRanjan7201/Nani-Kahani.git
cd Nani-Kahani
npm ci
cp .env.example .env    # in Windows PowerShell: Copy-Item .env.example .env
npm start               # http://localhost:3000
```

1. **Look around first.** **Try a sample story** and **Story videos** work with an empty
   `.env`. Only the sample's **Say it** needs a key.
2. **Add a Sarvam key** to make stories: get one from the
   [Sarvam dashboard](https://dashboard.sarvam.ai), put it in `.env` as `SARVAM_API_KEY`
   and start the app again. `npm run chat` makes one real call to check the key.
3. **Add a database** to send stories to a child: put a MongoDB address in `MONGODB_URI`.
   Without it, the "Send to child" button is hidden and everything else works.
4. **Run the tests** with `npm test`. They need no key and no database, and use no credits.

The microphone works on `localhost`, but a phone needs HTTPS, so test on phones with the
app [online](#put-it-online).

The sample's pages, words and question were read once by Bulbul and ship with the app. To
add a real grandparent telling it, put the recording at `public/audio/sample-nani.mp3`.
Until then, "Hear Nani" stays hidden.

### Environment variables

Put them in `.env` on your computer, or in the settings of your host. **Never commit
`.env`:** git already ignores it.

| Name | Needed? | Default | What it does |
| --- | --- | --- | --- |
| `SARVAM_API_KEY` | To make stories | none | Your Sarvam key. It stays on the server |
| `MONGODB_URI` | To send stories | none | MongoDB address for share links, daily counts and the visitor count |
| `STORY_SECRET` | No | made from the Sarvam key | Signs stories that passed the checks. If it changes, stories made before must be made again |
| `TRUST_PROXY` | Online only | off | `1` behind a proxy such as Render, to tell visitors apart |
| `PORT` | No | `3000` | The port to listen on. Render sets it |
| `SARVAM_BASE_URL` | No | `https://api.sarvam.ai` | Points the app at a pretend Sarvam server |
| `DAILY_STT_CALLS` | No | `500` | Speech to text, whole site, per day |
| `DAILY_SAMPLE_ANSWERS` | No | `500` | The part of those for spoken answers in the sample |
| `DAILY_CHAT_CALLS` | No | `500` | Writing and checking stories |
| `DAILY_TRANSLATE_CALLS` | No | `500` | Translation |
| `DAILY_TTS_CALLS` | No | `500` | Reading aloud |
| `DAILY_CLONE_CALLS` | No | `500` | Voice copy, one per page |
| `DAILY_LETTERS_CALLS` | No | `500` | English letters, one per page or word |
| `DAILY_DETECT_CALLS` | No | `500` | Finding the language of an idea |
| `DAILY_LETTER_PHOTOS` | No | `500` | Photos of letters |

The daily limits protect your credits. `0` turns a step off, and the day changes at midnight
in India.

### Put it online

Deploy to Render with `render.yaml` (Node 22, health check `/api/config`) and set
`SARVAM_API_KEY` and `MONGODB_URI` (a free MongoDB Atlas cluster works). Phones need HTTPS
for the microphone. Then follow [How to use the app](#how-to-use-the-app) on two phones.

Menus are in `public/i18n/`, one file per language. `scripts/translate-menus.js`
makes the missing ones once; without `--run` it only counts the cost. Languages
under `unchecked` in `index.json` still need a native speaker's check.

### Files

- `server.js`: plain Node.js HTTP server, request limits, security headers
- `sarvam.js`: every Sarvam call
- `guardrails.js`, `ready-stories.js`: story safety rules and the ready-made stories
- `budget.js`: daily limits for Sarvam calls
- `pronunciation.json`: how the English voice says family words
- `lesson.js`, `audio.js`: input checks (`cleanLesson`, `cleanAudio`)
- `db.js`, `share-routes.js`: private share links
- `public/`: vanilla JS app (`js/scenes.js` has the storybook pictures,
  drawn as fixed SVG, `js/art.js` the icons, `js/guide.js` the walkthrough,
  `js/maker.js` the child's story maker, `js/voice.js` the silence that unlocks sound on iPhones, `js/awake.js` keeps the screen on,
  `js/letter.js` the photo of a letter, `js/voice-copy.js` the voice sample and its consent, `js/play.js` the sparkles and
  soft sounds,
  `js/stage.js` the moving pictures, `js/videos.js` the story videos,
  `js/shelf.js` the story shelf, `js/swipe.js` turning pages with a finger, `js/back.js` the phone's Back button,
  `js/festival.js` the festival hello,
  `js/heard.js` which answer a child said,
  `js/call.js` the call button, `js/word-art.js` the picture on a word card)
- `chat.js`: one chat call, to check that the Sarvam key works

Fonts: Baloo 2 and Mukta, SIL Open Font License (`public/fonts/LICENSE.txt`).
