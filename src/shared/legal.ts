// Privacy policy, terms and cookie notice, in English and Greek.
//
// DRAFT: written to describe what this site actually does, not reviewed by a lawyer.
// Text in [SQUARE BRACKETS] must be decided by you or your lawyer before launch.
// {legalName}, {legalAddress} and {privacyEmail} are filled in from your settings:
//   npm run set -- legalName "Your Company Ltd"
//   npm run set -- legalAddress "Street 1, 10000 City, Country"
//   npm run set -- privacyEmail privacy@yourcompany.com
// If the site changes what it stores or who it sends data to, change these texts too.
import type { Lang } from './course';

export type LegalPage = 'privacy' | 'terms' | 'cookies';
export interface LegalDoc { title: string; intro: string; sections: { h: string; p: string[] }[] }
export const LEGAL_UPDATED = '2026-12-11';

const en: Record<LegalPage, LegalDoc> = {
  privacy: {
    title: 'Privacy policy',
    intro: 'This course is designed to work without knowing who you are. You sign in with an access code, not with your name or email address. This page explains what is saved, what is not, and who else is involved.',
    sections: [
      { h: 'Who is responsible', p: ['{legalName}, {legalAddress}, runs this course and is responsible for your data. For any privacy question, write to {privacyEmail}.'] },
      { h: 'What we save', p: [
        'Your access code and a random learner number that we create for it.',
        'The three choices you make at the start (what describes you, what you want most, how much time you have).',
        'Your progress: which lessons, tasks and extra activities you finished, your task scores, and the days on which you were active.',
        'How many AI answers and spoken answers you used each day, so that the daily limits work.',
        'Your answers to the two-question survey at the end, if you give them.',
        'A sign-in cookie that keeps you signed in on your device for up to 60 days.',
        'If you turn on reminders for a device: the address your browser gives us for sending that device a notification. Reminders carry no personal content, and the address is removed when you turn them off or delete your data.',
        'For up to one hour, the internet address (IP) from which an access code was entered, only to stop people guessing codes.',
      ] },
      { h: 'What we do not save', p: [
        'Your name. The first name you may give is kept only on your own device. The name on your certificate is used only in your browser to create the certificate and is gone when you leave that page.',
        'Your email address, phone number or postal address. We never ask for them.',
        'What you type to the AI and what it answers. These are passed on to create the answer and are not stored by us.',
        'We do not use advertising or tracking cookies, and we do not build profiles of learners.',
      ] },
      { h: 'The AI and Mira’s voice', p: [
        'When you ask the AI something, your text is sent to Cloudflare, which runs the AI model, to produce the answer.',
        'When Mira speaks an answer aloud, the text of that answer is sent to ElevenLabs, which turns it into speech.',
        'If you start a live voice conversation with Mira, your microphone sound is sent to ElevenLabs while the conversation lasts, so that it can understand you and reply. ElevenLabs may keep the recording and the written transcript of that conversation in our account for [RETENTION PERIOD SET IN ELEVENLABS]. We ask for your agreement before the first live conversation, and the course works fully without it.',
        'If you use “tap to talk” or the microphone button instead, your browser turns your speech into text. Depending on your browser, its maker (for example Google or Apple) may process the sound to do this.',
        'Please do not type or say private details such as passwords, bank details, health information or other people’s personal data.',
      ] },
      { h: 'What your sponsor sees', p: ['The company that gave you your code sees only totals: how many codes were used, how many learners finished each part, and the average survey rating. It also sees survey comments, without knowing who wrote them, so please do not put personal details in a comment. It never sees an individual learner’s progress.'] },
      { h: 'Companies that help us run the course', p: [
        'Cloudflare: hosts the site and the database and runs the AI model.',
        'ElevenLabs: produces Mira’s voice and runs live voice conversations.',
        'Google Fonts: delivers the fonts of the site; your internet address reaches Google when the page loads.',
        'Resend: sends sign-in emails to sponsor companies only, never to learners.',
        'The Help assistant: if you open Help and start a conversation, what you type or say is sent to ElevenLabs to answer you and may be kept in our account there. Where screen help is switched on, a script from Pointline is loaded when the conversation starts; only if you then allow it can the assistant see the layout of the page (not what you typed into fields) and point at things on it.',
        'Some of these companies are based outside the European Union. [YOUR LAWYER TO CONFIRM THE SAFEGUARDS FOR THESE TRANSFERS.]',
      ] },
      { h: 'Why we are allowed to do this', p: ['We use your data to provide the course you chose to take (your progress and sign-in), on the basis of your agreement (live voice conversations), and because we have a legitimate interest in keeping the service safe (daily limits and protection against guessing codes). [YOUR LAWYER TO CONFIRM.]'] },
      { h: 'How long we keep it', p: ['We keep your progress until you delete it or until [RETENTION PERIOD] after you last used the course. Sign-in cookies end after 60 days. Internet addresses used against code guessing are removed within one hour.'] },
      { h: 'Your rights', p: [
        'You can delete everything saved about you yourself at any time: open the course and choose “Delete my data” in the menu. This cannot be undone.',
        'You also have the right to ask what we hold about you, to have it corrected, to object to its use, and to complain to your data protection authority (in Greece, the Hellenic Data Protection Authority, www.dpa.gr). Because we do not know who you are, we will ask for your access code to find your data.',
      ] },
      { h: 'Age', p: ['This course is meant for people aged [MINIMUM AGE] and over.'] },
      { h: 'Changes', p: ['If we change how we handle data, we will update this page and its date.'] },
    ],
  },
  terms: {
    title: 'Terms of use',
    intro: 'These are the rules for using this course. They are written to be read.',
    sections: [
      { h: 'Who provides the course', p: ['The course is provided by {legalName}, {legalAddress}. Your access was paid for by the company that gave you your code. It costs you nothing.'] },
      { h: 'Your access code', p: ['Your code is for you alone. Keep it safe: it is the only way back to your progress, and we cannot look it up for you because we do not know who you are. A code can be signed in on a few devices at the same time; signing in on more signs out the oldest one. A code that has not been started may stop working when its campaign ends.'] },
      { h: 'About the AI', p: [
        'The course lets you talk and write to an AI. AI can be wrong, even when it sounds sure. Do not rely on its answers for medical, legal, financial or other important decisions; ask a qualified person.',
        'Mira is an AI, not a person.',
        'Do not use the AI to create content that is unlawful, harmful or abusive, and do not enter private details about yourself or others. We may limit or end access that is misused.',
        'There are daily limits on AI answers and voice. They refill the next day.',
      ] },
      { h: 'Your certificate', p: ['The certificate confirms that the course was completed with your access code. It is not a formal qualification or accreditation.'] },
      { h: 'Availability', p: ['We try to keep the course available and correct, but we cannot promise it will always be online or free of mistakes, and we may change or end it.'] },
      { h: 'Our responsibility', p: ['[YOUR LAWYER TO WRITE: LIMITS OF LIABILITY UNDER THE LAW OF YOUR COUNTRY.]'] },
      { h: 'Law', p: ['These terms are governed by the law of [COUNTRY]. [YOUR LAWYER TO CONFIRM.]'] },
      { h: 'Contact', p: ['Questions about these terms: {privacyEmail}.'] },
    ],
  },
  cookies: {
    title: 'Cookies',
    intro: 'This site uses one cookie, and it is needed for the course to work. There are no advertising or tracking cookies, which is why you are not asked to accept any.',
    sections: [
      { h: 'The one cookie', p: ['“sid”: keeps you signed in after you enter your access code. It lasts up to 60 days and is removed when you sign out. Without it you would have to enter your code on every page.'] },
      { h: 'Saved in your browser', p: [
        'Your language choice (English or Greek).',
        'The first name you may give Mira, so she can greet you. It stays on your device and is removed when you sign out.',
        'Whether you agreed to live voice conversations.',
        'These stay on your device and are not sent to us.',
      ] },
      { h: 'Other companies', p: ['The site loads its fonts from Google Fonts. Google does not set cookies for this, but receives your internet address when the page loads. We do not use analytics.'] },
    ],
  },
};

const el: Record<LegalPage, LegalDoc> = {
  privacy: {
    title: 'Πολιτική απορρήτου',
    intro: 'Αυτό το πρόγραμμα έχει σχεδιαστεί ώστε να λειτουργεί χωρίς να ξέρουμε ποιος είσαι. Συνδέεσαι με έναν κωδικό πρόσβασης, όχι με το όνομα ή το email σου. Εδώ εξηγούμε τι αποθηκεύεται, τι όχι, και ποιοι άλλοι εμπλέκονται.',
    sections: [
      { h: 'Ποιος είναι υπεύθυνος', p: ['Το πρόγραμμα λειτουργεί από την {legalName}, {legalAddress}, η οποία είναι υπεύθυνη για τα δεδομένα σου. Για κάθε ερώτηση σχετικά με το απόρρητο, γράψε στο {privacyEmail}.'] },
      { h: 'Τι αποθηκεύουμε', p: [
        'Τον κωδικό πρόσβασής σου και έναν τυχαίο αριθμό εκπαιδευομένου που δημιουργούμε γι’ αυτόν.',
        'Τις τρεις επιλογές που κάνεις στην αρχή (τι σε περιγράφει, τι θέλεις περισσότερο, πόσο χρόνο έχεις).',
        'Την πρόοδό σου: ποια μαθήματα, ασκήσεις και επιπλέον δραστηριότητες ολοκλήρωσες, τις βαθμολογίες στις ασκήσεις και τις ημέρες που ήσουν ενεργός.',
        'Πόσες απαντήσεις AI και πόσες φωνητικές απαντήσεις χρησιμοποίησες κάθε μέρα, ώστε να λειτουργούν τα ημερήσια όρια.',
        'Τις απαντήσεις σου στο ερωτηματολόγιο δύο ερωτήσεων στο τέλος, αν τις δώσεις.',
        'Ένα cookie σύνδεσης που σε κρατάει συνδεδεμένο στη συσκευή σου έως 60 ημέρες.',
        'Αν ενεργοποιήσεις υπενθυμίσεις σε μια συσκευή: τη διεύθυνση που μας δίνει ο browser σου για να στέλνουμε ειδοποίηση σε εκείνη τη συσκευή. Οι υπενθυμίσεις δεν περιέχουν προσωπικό περιεχόμενο, και η διεύθυνση αφαιρείται όταν τις απενεργοποιήσεις ή διαγράψεις τα δεδομένα σου.',
        'Για έως μία ώρα, τη διεύθυνση διαδικτύου (IP) από την οποία πληκτρολογήθηκε ένας κωδικός πρόσβασης, μόνο για να εμποδίζουμε όσους δοκιμάζουν κωδικούς στην τύχη.',
      ] },
      { h: 'Τι δεν αποθηκεύουμε', p: [
        'Το όνομά σου. Το μικρό όνομα που ίσως δώσεις μένει μόνο στη δική σου συσκευή. Το όνομα στο πιστοποιητικό χρησιμοποιείται μόνο στον browser σου για να δημιουργηθεί το πιστοποιητικό και χάνεται μόλις φύγεις από εκείνη τη σελίδα.',
        'Το email, το τηλέφωνο ή τη διεύθυνσή σου. Δεν τα ζητάμε ποτέ.',
        'Όσα γράφεις στο AI και όσα σου απαντάει. Διαβιβάζονται για να δημιουργηθεί η απάντηση και δεν αποθηκεύονται από εμάς.',
        'Δεν χρησιμοποιούμε cookies διαφήμισης ή παρακολούθησης και δεν δημιουργούμε προφίλ εκπαιδευομένων.',
      ] },
      { h: 'Το AI και η φωνή της Mira', p: [
        'Όταν ρωτάς κάτι το AI, το κείμενό σου στέλνεται στην Cloudflare, που λειτουργεί το μοντέλο AI, για να παραχθεί η απάντηση.',
        'Όταν η Mira λέει μια απάντηση φωναχτά, το κείμενο της απάντησης στέλνεται στην ElevenLabs, που το μετατρέπει σε ομιλία.',
        'Αν ξεκινήσεις ζωντανή φωνητική συνομιλία με τη Mira, ο ήχος του μικροφώνου σου στέλνεται στην ElevenLabs όσο διαρκεί η συνομιλία, ώστε να σε καταλαβαίνει και να απαντάει. Η ElevenLabs μπορεί να κρατήσει την ηχογράφηση και το γραπτό κείμενο της συνομιλίας στον λογαριασμό μας για [ΔΙΑΣΤΗΜΑ ΔΙΑΤΗΡΗΣΗΣ ΠΟΥ ΟΡΙΖΕΤΑΙ ΣΤΗΝ ELEVENLABS]. Ζητάμε τη συγκατάθεσή σου πριν από την πρώτη ζωντανή συνομιλία, και το πρόγραμμα λειτουργεί πλήρως και χωρίς αυτήν.',
        'Αν χρησιμοποιήσεις το «πάτα για να μιλήσεις» ή το κουμπί του μικροφώνου, η ομιλία σου γίνεται κείμενο από τον browser σου. Ανάλογα με τον browser, ο κατασκευαστής του (για παράδειγμα η Google ή η Apple) μπορεί να επεξεργαστεί τον ήχο γι’ αυτόν τον σκοπό.',
        'Μη γράφεις και μη λες προσωπικά στοιχεία, όπως κωδικούς, τραπεζικά στοιχεία, πληροφορίες υγείας ή προσωπικά δεδομένα άλλων.',
      ] },
      { h: 'Τι βλέπει ο χορηγός σου', p: ['Η εταιρεία που σου έδωσε τον κωδικό βλέπει μόνο σύνολα: πόσοι κωδικοί χρησιμοποιήθηκαν, πόσοι εκπαιδευόμενοι ολοκλήρωσαν κάθε μέρος και τη μέση βαθμολογία του ερωτηματολογίου. Βλέπει επίσης τα σχόλια του ερωτηματολογίου, χωρίς να ξέρει ποιος τα έγραψε, γι’ αυτό μη βάζεις προσωπικά στοιχεία σε σχόλιο. Δεν βλέπει ποτέ την πρόοδο ενός συγκεκριμένου εκπαιδευομένου.'] },
      { h: 'Εταιρείες που μας βοηθούν στη λειτουργία', p: [
        'Cloudflare: φιλοξενεί την ιστοσελίδα και τη βάση δεδομένων και λειτουργεί το μοντέλο AI.',
        'ElevenLabs: παράγει τη φωνή της Mira και λειτουργεί τις ζωντανές φωνητικές συνομιλίες.',
        'Google Fonts: παρέχει τις γραμματοσειρές της ιστοσελίδας· η διεύθυνση διαδικτύου σου φτάνει στη Google όταν φορτώνει η σελίδα.',
        'Resend: στέλνει email σύνδεσης μόνο στις χορηγούς εταιρείες, ποτέ στους εκπαιδευομένους.',
        'Ο βοηθός στη «Βοήθεια»: αν ανοίξεις τη Βοήθεια και ξεκινήσεις συνομιλία, όσα γράφεις ή λες στέλνονται στην ElevenLabs για να σου απαντήσει και μπορεί να διατηρηθούν στον λογαριασμό μας εκεί. Όπου είναι ενεργοποιημένη η βοήθεια στην οθόνη, φορτώνεται ένα script της Pointline όταν ξεκινάει η συνομιλία· μόνο αν το επιτρέψεις τότε, ο βοηθός μπορεί να δει τη διάταξη της σελίδας (όχι όσα έγραψες στα πεδία) και να σου δείχνει σημεία πάνω της.',
        'Ορισμένες από αυτές τις εταιρείες έχουν έδρα εκτός Ευρωπαϊκής Ένωσης. [Ο ΔΙΚΗΓΟΡΟΣ ΣΑΣ ΝΑ ΕΠΙΒΕΒΑΙΩΣΕΙ ΤΙΣ ΕΓΓΥΗΣΕΙΣ ΓΙΑ ΑΥΤΕΣ ΤΙΣ ΔΙΑΒΙΒΑΣΕΙΣ.]',
      ] },
      { h: 'Γιατί μας επιτρέπεται', p: ['Χρησιμοποιούμε τα δεδομένα σου για να σου παρέχουμε το πρόγραμμα που επέλεξες να παρακολουθήσεις (πρόοδος και σύνδεση), με βάση τη συγκατάθεσή σου (ζωντανές φωνητικές συνομιλίες), και επειδή έχουμε έννομο συμφέρον να κρατάμε την υπηρεσία ασφαλή (ημερήσια όρια και προστασία από δοκιμές κωδικών). [Ο ΔΙΚΗΓΟΡΟΣ ΣΑΣ ΝΑ ΕΠΙΒΕΒΑΙΩΣΕΙ.]'] },
      { h: 'Για πόσο τα κρατάμε', p: ['Κρατάμε την πρόοδό σου μέχρι να τη διαγράψεις ή έως [ΔΙΑΣΤΗΜΑ ΔΙΑΤΗΡΗΣΗΣ] μετά την τελευταία χρήση του προγράμματος. Τα cookies σύνδεσης λήγουν μετά από 60 ημέρες. Οι διευθύνσεις διαδικτύου που χρησιμοποιούνται κατά των δοκιμών κωδικών αφαιρούνται μέσα σε μία ώρα.'] },
      { h: 'Τα δικαιώματά σου', p: [
        'Μπορείς να διαγράψεις μόνος σου, όποτε θέλεις, ό,τι έχει αποθηκευτεί για σένα: άνοιξε το πρόγραμμα και διάλεξε «Διαγραφή των δεδομένων μου» στο μενού. Η διαγραφή δεν αναιρείται.',
        'Έχεις επίσης δικαίωμα να ρωτήσεις τι έχουμε για σένα, να ζητήσεις διόρθωση, να αντιταχθείς στη χρήση του και να υποβάλεις καταγγελία στην αρχή προστασίας δεδομένων (στην Ελλάδα, στην Αρχή Προστασίας Δεδομένων Προσωπικού Χαρακτήρα, www.dpa.gr). Επειδή δεν ξέρουμε ποιος είσαι, θα σου ζητήσουμε τον κωδικό πρόσβασής σου για να βρούμε τα δεδομένα σου.',
      ] },
      { h: 'Ηλικία', p: ['Το πρόγραμμα απευθύνεται σε άτομα ηλικίας [ΕΛΑΧΙΣΤΗ ΗΛΙΚΙΑ] ετών και άνω.'] },
      { h: 'Αλλαγές', p: ['Αν αλλάξουμε τον τρόπο που χειριζόμαστε τα δεδομένα, θα ενημερώσουμε αυτή τη σελίδα και την ημερομηνία της.'] },
    ],
  },
  terms: {
    title: 'Όροι χρήσης',
    intro: 'Αυτοί είναι οι κανόνες για τη χρήση του προγράμματος. Είναι γραμμένοι για να διαβάζονται.',
    sections: [
      { h: 'Ποιος παρέχει το πρόγραμμα', p: ['Το πρόγραμμα παρέχεται από την {legalName}, {legalAddress}. Την πρόσβασή σου την πλήρωσε η εταιρεία που σου έδωσε τον κωδικό. Για σένα είναι δωρεάν.'] },
      { h: 'Ο κωδικός πρόσβασής σου', p: ['Ο κωδικός είναι μόνο για σένα. Φύλαξέ τον: είναι ο μόνος τρόπος να επιστρέψεις στην πρόοδό σου, και δεν μπορούμε να τον βρούμε για σένα γιατί δεν ξέρουμε ποιος είσαι. Ένας κωδικός μπορεί να είναι συνδεδεμένος σε λίγες συσκευές ταυτόχρονα· αν συνδεθείς σε περισσότερες, αποσυνδέεται η παλαιότερη. Ένας κωδικός που δεν έχει χρησιμοποιηθεί μπορεί να πάψει να ισχύει όταν λήξει η καμπάνια του.'] },
      { h: 'Σχετικά με το AI', p: [
        'Στο πρόγραμμα μιλάς και γράφεις σε ένα AI. Το AI μπορεί να κάνει λάθος, ακόμη κι όταν ακούγεται σίγουρο. Μη βασίζεσαι στις απαντήσεις του για ιατρικές, νομικές, οικονομικές ή άλλες σημαντικές αποφάσεις· ρώτα έναν ειδικό.',
        'Η Mira είναι AI, όχι άνθρωπος.',
        'Μη χρησιμοποιείς το AI για να δημιουργήσεις περιεχόμενο παράνομο, επιβλαβές ή προσβλητικό, και μη δίνεις προσωπικά στοιχεία δικά σου ή άλλων. Μπορούμε να περιορίσουμε ή να διακόψουμε πρόσβαση που χρησιμοποιείται καταχρηστικά.',
        'Υπάρχουν ημερήσια όρια στις απαντήσεις AI και στη φωνή. Ανανεώνονται την επόμενη μέρα.',
      ] },
      { h: 'Το πιστοποιητικό σου', p: ['Το πιστοποιητικό επιβεβαιώνει ότι το πρόγραμμα ολοκληρώθηκε με τον κωδικό πρόσβασής σου. Δεν είναι επίσημος τίτλος σπουδών ούτε πιστοποίηση.'] },
      { h: 'Διαθεσιμότητα', p: ['Προσπαθούμε το πρόγραμμα να είναι διαθέσιμο και σωστό, αλλά δεν μπορούμε να υποσχεθούμε ότι θα είναι πάντα σε λειτουργία ή χωρίς λάθη, και μπορεί να το αλλάξουμε ή να το σταματήσουμε.'] },
      { h: 'Η ευθύνη μας', p: ['[Ο ΔΙΚΗΓΟΡΟΣ ΣΑΣ ΝΑ ΓΡΑΨΕΙ: ΟΡΙΑ ΕΥΘΥΝΗΣ ΣΥΜΦΩΝΑ ΜΕ ΤΟ ΔΙΚΑΙΟ ΤΗΣ ΧΩΡΑΣ ΣΑΣ.]'] },
      { h: 'Εφαρμοστέο δίκαιο', p: ['Οι όροι αυτοί διέπονται από το δίκαιο [ΧΩΡΑ]. [Ο ΔΙΚΗΓΟΡΟΣ ΣΑΣ ΝΑ ΕΠΙΒΕΒΑΙΩΣΕΙ.]'] },
      { h: 'Επικοινωνία', p: ['Ερωτήσεις για αυτούς τους όρους: {privacyEmail}.'] },
    ],
  },
  cookies: {
    title: 'Cookies',
    intro: 'Αυτή η ιστοσελίδα χρησιμοποιεί ένα cookie, που είναι απαραίτητο για να λειτουργεί το πρόγραμμα. Δεν υπάρχουν cookies διαφήμισης ή παρακολούθησης, γι’ αυτό δεν σου ζητάμε να αποδεχτείς κάτι.',
    sections: [
      { h: 'Το ένα cookie', p: ['«sid»: σε κρατάει συνδεδεμένο αφού γράψεις τον κωδικό πρόσβασής σου. Διαρκεί έως 60 ημέρες και αφαιρείται όταν αποσυνδεθείς. Χωρίς αυτό θα έπρεπε να γράφεις τον κωδικό σε κάθε σελίδα.'] },
      { h: 'Αποθηκεύονται στον browser σου', p: [
        'Η γλώσσα που διάλεξες (Ελληνικά ή Αγγλικά).',
        'Το μικρό όνομα που ίσως δώσεις στη Mira, για να σε χαιρετάει. Μένει στη συσκευή σου και αφαιρείται όταν αποσυνδεθείς.',
        'Αν συμφώνησες στις ζωντανές φωνητικές συνομιλίες.',
        'Αυτά μένουν στη συσκευή σου και δεν στέλνονται σε εμάς.',
      ] },
      { h: 'Άλλες εταιρείες', p: ['Η ιστοσελίδα φορτώνει τις γραμματοσειρές της από το Google Fonts. Η Google δεν τοποθετεί cookies γι’ αυτό, αλλά λαμβάνει τη διεύθυνση διαδικτύου σου όταν φορτώνει η σελίδα. Δεν χρησιμοποιούμε εργαλεία στατιστικών επισκεψιμότητας.'] },
    ],
  },
};

export const LEGAL: Record<Lang, Record<LegalPage, LegalDoc>> = { en, el };
export const isLegalPage = (x: string | undefined): x is LegalPage => x === 'privacy' || x === 'terms' || x === 'cookies';
