// Every word on screen, in English and Hindi. Short, everyday words.

const en = {
  app: 'Nani-Kahani',
  langSwitch: 'हिंदी', langSwitchLabel: 'हिंदी में देखें',
  'nav.label': 'Main', 'nav.quilt': 'Quilt', 'nav.tell': 'Tell a story', 'nav.family': 'Family',
  'home.title': 'Your story quilt', 'home.tell': 'Tell a story', 'home.sample': 'Try a sample story',
  'home.empty': 'Your first story goes here', 'home.emptyHint': 'Tap to start',
  'home.loading': 'Opening your quilt…',
  'home.storageError': 'This phone could not open your stories.', 'home.storageHelp': 'Close other tabs of this app and try again.',
  'status.notSent': 'Not sent', 'status.sent': 'Sent', 'status.finishedBy': 'Finished by {name}', 'status.finished': 'Finished',
  'record.title': 'Tell a story', 'record.ideas': 'Need an idea? Talk about…',
  'record.idea1': 'A game you played as a child', 'record.idea2': 'A festival you loved', 'record.idea3': 'A food you love',
  'record.start': 'Start', 'record.startLabel': 'Start recording', 'record.stop': 'Finish story',
  'record.hint': 'Speak for up to 2 minutes.', 'record.listening': 'Listening. Tap “Finish story” at the end.',
  'record.timer': '{time} of 2:00', 'record.level': 'Your voice', 'record.cancel': 'Cancel',
  'record.dropTitle': 'Delete this recording?', 'record.dropText': 'We are still recording.', 'record.keep': 'Keep recording', 'record.drop': 'Delete',
  'record.micError': 'We need the microphone to hear your story.', 'record.micHelp': 'Allow the microphone, then try again.',
  'record.unsupported': 'This browser cannot record.', 'record.unsupportedHelp': 'Please open this page in Chrome.',
  'record.tooShort': 'That was very short.', 'record.tooShortHelp': 'Tell a little more, at least 5 seconds.',
  'write.open': 'Write a story for me', 'write.title': 'The app writes a story',
  'write.intro': 'Pick an idea or write your own. The app writes a short story the way a grandparent tells it, and reads it in a computer voice.',
  'write.ideas': 'What should it be about?',
  'write.idea1': 'A clever parrot in the mango tree', 'write.idea2': 'Diwali night in the village', 'write.idea3': 'A kite that flew to the moon',
  'write.own': 'Or your own idea', 'write.ownHint': 'A few words are enough.', 'write.lang': 'Language of the story',
  'write.go': 'Write the story', 'write.need': 'Pick an idea, or write one.',
  'make.write': 'Writing the story and questions',
  'written.label': 'Written by the app · computer voice', 'written.tag': 'App story',
  'written.from': 'A story {elder} picked for you',
  'lesson.readAloud': 'Listen',
  'send.consentWritten': 'This uploads the story. Anyone with the link can open it for 7 days.',
  'make.title': 'Making the lesson', 'make.step1': 'Hearing your story', 'make.step2': 'Making pictures and questions',
  'make.wait': 'This takes about a minute. Please keep this page open.', 'make.done': 'Done', 'make.now': 'Now', 'make.next': 'Then',
  'err.noSpeech': 'We could not hear the story.', 'err.noSpeechHelp': 'Hold the phone close and speak again.',
  'err.offline': 'No internet', 'err.offlineHelp': 'Keep this page open. Connect to the internet and try again.',
  'err.busy': 'Too many tries just now.', 'err.busyHelp': 'Wait a minute and try again.',
  'err.failed': 'Something went wrong.', 'err.failedHelp': 'Please try again.',
  'err.dailyLimit': 'The app has done all it can today.', 'err.dailyLimitHelp': 'Please come back tomorrow. Your saved stories still open.',
  'err.noCredits': 'The app is resting right now.', 'err.noCreditsHelp': 'Please try again later. Your saved stories still open.',
  'err.noKey': 'Lessons cannot be made right now.', 'err.noKeyHelp': 'The app is not set up yet. Please try later.',
  'action.tryAgain': 'Try again', 'action.recordAgain': 'Record again', 'action.home': 'Go to quilt',
  'lesson.back': 'Back', 'lesson.next': 'Next', 'lesson.close': 'Close', 'lesson.listen': 'Hear {elder}', 'lesson.stopListen': 'Stop listening',
  'lesson.page': 'Page {n} of {total}', 'lesson.newWord': 'New word', 'lesson.hearIt': 'Hear it', 'lesson.heard': 'Heard',
  'lesson.question': 'Question {n} of {total}', 'lesson.right': 'Well done! You got a star.',
  'lesson.wrong': 'Nice try! Think once more.', 'lesson.reveal': 'The answer is: {answer}',
  'lesson.sayIt': 'Say it', 'lesson.sayStop': 'Done', 'lesson.sayListening': 'Listening…', 'lesson.sayMiss': 'I did not catch that. Tap your answer.',
  'lesson.progress': 'Step {n} of {total}', 'lesson.ready': 'Your lesson is ready!',
  'finish.title': 'Story finished!', 'finish.stars': 'You got {n} of {total} stars', 'finish.tell': 'Tell {elder}',
  'finish.sending': 'Sending…', 'finish.told': 'Done! {elder} will see your stars.', 'finish.sendFail': 'Could not send. Check the internet and try again.',
  'finish.again': 'Read again', 'finish.sample': 'This was a sample story. Ask your family to send you one.',
  'finish.sampleHome': 'This was a sample story. Now tell one of your own!',
  'finish.patch': 'A new patch for the quilt',
  'gift.from': 'A story from {elder}', 'gift.for': 'For {name}', 'gift.open': 'Open',
  'gift.loading': 'Opening your story…', 'gift.gone': 'This story link has ended.',
  'gift.goneHelp': 'Links work for 7 days. Ask your family for a new one.', 'gift.sample': 'Read a sample story',
  'gift.offline': 'No internet', 'gift.offlineHelp': 'Connect to the internet to open your story.',
  'send.title': 'Send to child', 'send.button': 'Send to child',
  'send.consent': 'This uploads the story and your recording. Anyone with the link can open it for 7 days.',
  'send.nameTitle': 'Who is this story for?', 'send.nameNext': 'Continue', 'send.nameSkip': 'Send without a name', 'send.nameNeed': 'Write a name, or choose “Send without a name”.',
  'send.send': 'Send', 'send.cancel': 'Cancel', 'send.sending': 'Sending…',
  'send.ready': 'The link is ready.', 'send.readyFor': 'The link is ready. Send it to {name}.',
  'send.whatsapp': 'Send on WhatsApp', 'send.copy': 'Copy link', 'send.copied': 'Copied', 'send.done': 'Done',
  'send.fail': 'Could not send. Check the internet and try again.', 'send.unavailable': 'Sending is not working right now. Please try later.',
  'send.tooBig': 'The recording is too long to send. Please record a shorter story.',
  'send.copyFail': 'Could not copy. Press and hold the link to copy it.',
  'send.message': 'A story from {elder} for {name}: {link}', 'send.messageNoName': 'A story from {elder}: {link}',
  'send.until': 'The link works until {date}.', 'send.link': 'Story link',
  'share.stop': 'Stop sharing', 'share.stopped': 'Sharing stopped.', 'share.stopFail': 'Could not stop sharing. Check the internet and try again.',
  'share.stopConfirm': 'Stop sharing? The link will stop working.', 'share.stopYes': 'Stop sharing',
  'story.delete': 'Delete story', 'story.deleteConfirm': 'Delete this story from this phone?',
  'story.deleteShared': 'The link will stop working too.', 'story.deleteYes': 'Delete', 'story.deleted': 'Story deleted.',
  'story.deleteFail': 'Could not stop the link, so the story was not deleted. Check the internet and try again.',
  'family.title': 'Family', 'family.intro': 'These details go on every story.',
  'family.elder': 'Who is telling the story?', 'family.child': "Child's name", 'family.childHint': 'A pet name is fine.',
  'family.childLang': 'Language the child reads', 'family.appLang': 'App language', 'family.save': 'Save', 'family.saved': 'Saved',
  'dialog.close': 'Close',
  'offline.banner': 'No internet. Stories on this phone still open.',
};

const hi = {
  app: 'नानी-कहानी',
  langSwitch: 'English', langSwitchLabel: 'View in English',
  'nav.label': 'मुख्य', 'nav.quilt': 'रज़ाई', 'nav.tell': 'कहानी सुनाएँ', 'nav.family': 'परिवार',
  'home.title': 'आपकी कहानियों की रज़ाई', 'home.tell': 'कहानी सुनाएँ', 'home.sample': 'नमूना कहानी देखें',
  'home.empty': 'आपकी पहली कहानी यहाँ आएगी', 'home.emptyHint': 'शुरू करने के लिए छुएँ',
  'home.loading': 'रज़ाई खुल रही है…',
  'home.storageError': 'इस फ़ोन पर कहानियाँ नहीं खुलीं।', 'home.storageHelp': 'इस ऐप के बाकी टैब बंद करके फिर कोशिश करें।',
  'status.notSent': 'नहीं भेजी', 'status.sent': 'भेज दी', 'status.finishedBy': '{name} ने पूरी की', 'status.finished': 'पूरी हुई',
  'record.title': 'कहानी सुनाएँ', 'record.ideas': 'क्या सुनाएँ? इनमें से कुछ…',
  'record.idea1': 'बचपन का कोई खेल', 'record.idea2': 'कोई प्यारा त्योहार', 'record.idea3': 'आपका मनपसंद खाना',
  'record.start': 'शुरू करें', 'record.startLabel': 'रिकॉर्डिंग शुरू करें', 'record.stop': 'कहानी पूरी हुई',
  'record.hint': 'दो मिनट तक बोलें।', 'record.listening': 'हम सुन रहे हैं। आख़िर में “कहानी पूरी हुई” दबाएँ।',
  'record.timer': '{time} / 2:00', 'record.level': 'आपकी आवाज़', 'record.cancel': 'रद्द करें',
  'record.dropTitle': 'यह रिकॉर्डिंग हटाएँ?', 'record.dropText': 'रिकॉर्डिंग अभी चल रही है।', 'record.keep': 'रिकॉर्डिंग जारी रखें', 'record.drop': 'हटाएँ',
  'record.micError': 'कहानी सुनने के लिए माइक चाहिए।', 'record.micHelp': 'माइक की अनुमति दें, फिर दोबारा कोशिश करें।',
  'record.unsupported': 'यह ब्राउज़र रिकॉर्ड नहीं कर सकता।', 'record.unsupportedHelp': 'कृपया यह पेज Chrome में खोलें।',
  'record.tooShort': 'यह बहुत छोटी थी।', 'record.tooShortHelp': 'थोड़ा और बताइए, कम से कम 5 सेकंड।',
  'write.open': 'मेरे लिए कहानी लिखो', 'write.title': 'ऐप कहानी लिखेगा',
  'write.intro': 'कोई विचार चुनें या अपना लिखें। ऐप नानी-दादी के अंदाज़ में छोटी कहानी लिखेगा और कंप्यूटर की आवाज़ में पढ़कर सुनाएगा।',
  'write.ideas': 'कहानी किस बारे में हो?',
  'write.idea1': 'आम के पेड़ का चतुर तोता', 'write.idea2': 'गाँव में दिवाली की रात', 'write.idea3': 'चाँद तक उड़ी पतंग',
  'write.own': 'या अपना विचार', 'write.ownHint': 'कुछ शब्द काफ़ी हैं।', 'write.lang': 'कहानी की भाषा',
  'write.go': 'कहानी लिखें', 'write.need': 'कोई विचार चुनें, या लिखें।',
  'make.write': 'कहानी और सवाल लिख रहे हैं',
  'written.label': 'ऐप ने लिखी · कंप्यूटर की आवाज़', 'written.tag': 'ऐप की कहानी',
  'written.from': '{elder} ने तुम्हारे लिए चुनी कहानी',
  'lesson.readAloud': 'सुनो',
  'send.consentWritten': 'इससे कहानी अपलोड होगी। जिसके पास लिंक होगा, वह इसे 7 दिन तक खोल सकेगा।',
  'make.title': 'पाठ बन रहा है', 'make.step1': 'आपकी कहानी सुन रहे हैं', 'make.step2': 'चित्र और सवाल बना रहे हैं',
  'make.wait': 'इसमें लगभग एक मिनट लगता है। यह पेज खुला रखें।', 'make.done': 'हो गया', 'make.now': 'अभी', 'make.next': 'फिर',
  'err.noSpeech': 'कहानी सुनाई नहीं दी।', 'err.noSpeechHelp': 'फ़ोन पास रखकर फिर से बोलें।',
  'err.offline': 'इंटरनेट नहीं है', 'err.offlineHelp': 'यह पेज खुला रखें। इंटरनेट जोड़कर फिर कोशिश करें।',
  'err.busy': 'अभी बहुत कोशिशें हो गईं।', 'err.busyHelp': 'एक मिनट रुककर फिर कोशिश करें।',
  'err.failed': 'कुछ गड़बड़ हो गई।', 'err.failedHelp': 'कृपया फिर कोशिश करें।',
  'err.dailyLimit': 'आज के लिए ऐप का काम पूरा हो गया।', 'err.dailyLimitHelp': 'कृपया कल फिर आइए। आपकी सहेजी कहानियाँ फिर भी खुलेंगी।',
  'err.noCredits': 'ऐप अभी आराम कर रहा है।', 'err.noCreditsHelp': 'कृपया बाद में फिर कोशिश करें। आपकी सहेजी कहानियाँ फिर भी खुलेंगी।',
  'err.noKey': 'अभी पाठ नहीं बन सकता।', 'err.noKeyHelp': 'ऐप अभी तैयार नहीं है। बाद में कोशिश करें।',
  'action.tryAgain': 'फिर कोशिश करें', 'action.recordAgain': 'फिर से रिकॉर्ड करें', 'action.home': 'रज़ाई पर जाएँ',
  'lesson.back': 'पीछे', 'lesson.next': 'आगे', 'lesson.close': 'बंद करें', 'lesson.listen': '{elder} को सुनें', 'lesson.stopListen': 'सुनना रोकें',
  'lesson.page': 'पन्ना {n} / {total}', 'lesson.newWord': 'नया शब्द', 'lesson.hearIt': 'सुनो', 'lesson.heard': 'सुन लिया',
  'lesson.question': 'सवाल {n} / {total}', 'lesson.right': 'शाबाश! तुम्हें एक तारा मिला।',
  'lesson.wrong': 'अच्छी कोशिश! एक बार और सोचो।', 'lesson.reveal': 'जवाब है: {answer}',
  'lesson.sayIt': 'बोलकर बताओ', 'lesson.sayStop': 'हो गया', 'lesson.sayListening': 'सुन रहे हैं…', 'lesson.sayMiss': 'समझ नहीं आया। अपना जवाब छुओ।',
  'lesson.progress': 'कदम {n} / {total}', 'lesson.ready': 'आपका पाठ तैयार है!',
  'finish.title': 'कहानी पूरी हुई!', 'finish.stars': 'तुम्हें {total} में से {n} तारे मिले', 'finish.tell': '{elder} को बताओ',
  'finish.sending': 'भेज रहे हैं…', 'finish.told': 'हो गया! तारे {elder} को भेज दिए।', 'finish.sendFail': 'नहीं भेज पाए। इंटरनेट देखकर फिर कोशिश करो।',
  'finish.again': 'फिर से पढ़ो', 'finish.sample': 'यह एक नमूना कहानी थी। अपने परिवार से कहानी भेजने को कहो।',
  'finish.sampleHome': 'यह एक नमूना कहानी थी। अब अपनी कहानी सुनाइए!',
  'finish.patch': 'रज़ाई का नया टुकड़ा',
  'gift.from': '{elder} की कहानी', 'gift.for': '{name} के लिए', 'gift.open': 'खोलो',
  'gift.loading': 'कहानी खुल रही है…', 'gift.gone': 'इस कहानी का लिंक बंद हो गया है।',
  'gift.goneHelp': 'लिंक 7 दिन चलता है। परिवार से नया लिंक माँगें।', 'gift.sample': 'नमूना कहानी पढ़ें',
  'gift.offline': 'इंटरनेट नहीं है', 'gift.offlineHelp': 'कहानी खोलने के लिए इंटरनेट जोड़ें।',
  'send.title': 'बच्चे को भेजें', 'send.button': 'बच्चे को भेजें',
  'send.consent': 'इससे कहानी और आपकी आवाज़ अपलोड होगी। जिसके पास लिंक होगा, वह इसे 7 दिन तक खोल सकेगा।',
  'send.nameTitle': 'यह कहानी किसके लिए है?', 'send.nameNext': 'आगे बढ़ें', 'send.nameSkip': 'बिना नाम के भेजें', 'send.nameNeed': 'नाम लिखें, या “बिना नाम के भेजें” चुनें।',
  'send.send': 'भेजें', 'send.cancel': 'रद्द करें', 'send.sending': 'भेज रहे हैं…',
  'send.ready': 'लिंक तैयार है।', 'send.readyFor': 'लिंक तैयार है। इसे {name} को भेजें।',
  'send.whatsapp': 'WhatsApp पर भेजें', 'send.copy': 'लिंक कॉपी करें', 'send.copied': 'कॉपी हो गया', 'send.done': 'हो गया',
  'send.fail': 'नहीं भेज पाए। इंटरनेट देखकर फिर कोशिश करें।', 'send.unavailable': 'अभी भेजना काम नहीं कर रहा। बाद में कोशिश करें।',
  'send.tooBig': 'रिकॉर्डिंग भेजने के लिए बहुत लंबी है। छोटी कहानी रिकॉर्ड करें।',
  'send.copyFail': 'कॉपी नहीं हुआ। लिंक को दबाकर रखें और कॉपी करें।',
  'send.message': '{elder} की कहानी, {name} के लिए: {link}', 'send.messageNoName': '{elder} की कहानी: {link}',
  'send.until': 'लिंक {date} तक चलेगा।', 'send.link': 'कहानी का लिंक',
  'share.stop': 'भेजना बंद करें', 'share.stopped': 'भेजना बंद हो गया।', 'share.stopFail': 'भेजना बंद नहीं हुआ। इंटरनेट देखकर फिर कोशिश करें।',
  'share.stopConfirm': 'भेजना बंद करें? लिंक काम करना बंद कर देगा।', 'share.stopYes': 'भेजना बंद करें',
  'story.delete': 'कहानी हटाएँ', 'story.deleteConfirm': 'यह कहानी इस फ़ोन से हटाएँ?',
  'story.deleteShared': 'लिंक भी काम करना बंद कर देगा।', 'story.deleteYes': 'हटाएँ', 'story.deleted': 'कहानी हट गई।',
  'story.deleteFail': 'लिंक बंद नहीं हुआ, इसलिए कहानी नहीं हटी। इंटरनेट देखकर फिर कोशिश करें।',
  'family.title': 'परिवार', 'family.intro': 'ये बातें हर कहानी पर लिखी जाएँगी।',
  'family.elder': 'कहानी कौन सुना रहा है?', 'family.child': 'बच्चे का नाम', 'family.childHint': 'घर का नाम भी चलेगा।',
  'family.childLang': 'बच्चा कौन-सी भाषा पढ़ता है', 'family.appLang': 'ऐप की भाषा', 'family.save': 'सहेजें', 'family.saved': 'सहेज लिया',
  'dialog.close': 'बंद करें',
  'offline.banner': 'इंटरनेट नहीं है। इस फ़ोन की कहानियाँ फिर भी खुलेंगी।',
};

const ELDER_NAMES = {
  en: { nani: 'Nani', dadi: 'Dadi', nana: 'Nana', dada: 'Dada' },
  hi: { nani: 'नानी', dadi: 'दादी', nana: 'नाना', dada: 'दादा' },
};

const LANGUAGE_NAMES = {
  en: { 'hi-IN': 'Hindi', 'en-IN': 'English', 'bn-IN': 'Bengali', 'gu-IN': 'Gujarati', 'kn-IN': 'Kannada', 'ml-IN': 'Malayalam', 'mr-IN': 'Marathi', 'od-IN': 'Odia', 'pa-IN': 'Punjabi', 'ta-IN': 'Tamil', 'te-IN': 'Telugu' },
  hi: { 'hi-IN': 'हिंदी', 'en-IN': 'अंग्रेज़ी', 'bn-IN': 'बांग्ला', 'gu-IN': 'गुजराती', 'kn-IN': 'कन्नड़', 'ml-IN': 'मलयालम', 'mr-IN': 'मराठी', 'od-IN': 'ओड़िया', 'pa-IN': 'पंजाबी', 'ta-IN': 'तमिल', 'te-IN': 'तेलुगु' },
};

const STRINGS = { en, hi };
let lang = 'en';

export function setLang(l) {
  lang = l === 'hi' ? 'hi' : 'en';
  document.documentElement.lang = lang;
}
export const getLang = () => lang;

export function t(key, vars = {}) {
  const s = STRINGS[lang][key] ?? en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}
export const elderName = (elder) => ELDER_NAMES[lang][elder] || ELDER_NAMES[lang].nani;
export const languageName = (code) => LANGUAGE_NAMES[lang][code] || code;
export const LANGUAGE_CODES = Object.keys(LANGUAGE_NAMES.en);
export const ELDERS = ['nani', 'dadi', 'nana', 'dada'];

export function formatDate(iso) {
  try {
    return new Date(iso).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'long' });
  } catch { return ''; }
}
