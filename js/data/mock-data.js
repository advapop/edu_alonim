/* ==========================================================
   !!! נתוני הדגמה בלבד (DEMO DATA) !!!
   כל השמות, ההחלטות, הישיבות והמסמכים בקובץ זה בדויים.
   אין להזין לקובץ זה מידע אמיתי או רגיש.
   ========================================================== */
(function (A) {
  'use strict';

  A.data.mock = {
    meta: { isDemo: true },

    users: [
      { id: 'u1', displayName: 'מיכל ברק', username: 'demo.chair', role: 'chair', title: 'יו״ר ועדת החינוך', active: true, createdAt: '2026-08-20' },
      { id: 'u2', displayName: 'נועה פרידמן', username: 'demo.noa', role: 'member', title: 'מנהלת גיל רך', active: true, createdAt: '2026-08-20' },
      { id: 'u3', displayName: 'אורי רוזן', username: 'demo.uri', role: 'member', title: 'מנהל חינוך חברתי', active: true, createdAt: '2026-08-20' },
      { id: 'u4', displayName: 'יואב שגיא', username: 'demo.yoav', role: 'member', title: 'חבר ועדה', active: true, createdAt: '2026-08-20' },
      { id: 'u5', displayName: 'שירה כרמי', username: 'demo.shira', role: 'member', title: 'חברת ועדה', active: true, createdAt: '2026-08-20' },
      { id: 'u6', displayName: 'דניאל אבן', username: 'demo.daniel', role: 'member', title: 'חבר ועדה', active: true, createdAt: '2026-08-20' },
      { id: 'u7', displayName: 'טל מור', username: 'demo.tal', role: 'member', title: 'חברת ועדה', active: true, createdAt: '2026-08-20' }
    ],

    /* שמונת ערכי היסוד (סעיף 8.1) */
    values: [
      { id: 'v1', name: 'שייכות' },
      { id: 'v2', name: 'חברות' },
      { id: 'v3', name: 'כבוד' },
      { id: 'v4', name: 'ביטחון' },
      { id: 'v5', name: 'שונות', description: 'קבלת האחר' },
      { id: 'v6', name: 'אמון' },
      { id: 'v7', name: 'מקצועיות' },
      { id: 'v8', name: 'שותפות' }
    ],

    /* סעיפי "מדיניות מערכת החינוך", מאורגנים לפי ערכים (סעיף 8).
       status: 'published' = מדיניות בתוקף · 'draft' = סעיף חדש שטרם אושר.
       draft (בסעיף שפורסם) = טיוטת שינוי שאינה מדיניות רשמית עד לאישור הוועדה.
       history = כל הגרסאות שפורסמו, כולל הנוכחית. */
    policySections: [
      {
        id: 'ps1', valueId: 'v1', title: 'קליטת ילדים ומשפחות חדשות', status: 'published', version: 2, updatedAt: '2026-10-20',
        body: 'כל ילד ומשפחה חדשים יילוו על ידי איש צוות קבוע בחודשים הראשונים.\nמערכת החינוך תקיים מפגש היכרות עם המשפחה לפני תחילת המסגרת.\nהליווי יותאם לגיל הילד ולצרכיו.',
        draft: null,
        history: [
          { version: 1, title: 'קליטת ילדים חדשים', body: 'כל ילד חדש יילווה על ידי איש צוות בחודש הראשון.\nמערכת החינוך תקיים מפגש היכרות עם המשפחה.', changeNote: 'נוסח ראשון', publishedAt: '2026-09-22', protocolId: 'pr1' },
          { version: 2, title: 'קליטת ילדים ומשפחות חדשות', body: 'כל ילד ומשפחה חדשים יילוו על ידי איש צוות קבוע בחודשים הראשונים.\nמערכת החינוך תקיים מפגש היכרות עם המשפחה לפני תחילת המסגרת.\nהליווי יותאם לגיל הילד ולצרכיו.', changeNote: 'הרחבת הליווי למשפחות ולתקופה ארוכה יותר', publishedAt: '2026-10-20', protocolId: 'pr2' }
        ]
      },
      {
        id: 'ps2', valueId: 'v4', title: 'בטיחות במבני חינוך ובהסעות', status: 'published', version: 1, updatedAt: '2026-09-22',
        body: 'כל מבני החינוך ייבדקו בבדיקת בטיחות לפחות פעם בשנה.\nהסעות ילדים יתבצעו לפי נוהל בטיחות מאושר.', draft: null,
        history: [{ version: 1, title: 'בטיחות במבני חינוך ובהסעות', body: 'כל מבני החינוך ייבדקו בבדיקת בטיחות לפחות פעם בשנה.\nהסעות ילדים יתבצעו לפי נוהל בטיחות מאושר.', changeNote: 'נוסח ראשון', publishedAt: '2026-09-22', protocolId: 'pr1' }]
      },
      {
        id: 'ps3', valueId: 'v7', title: 'הכשרה והתפתחות מקצועית של צוותים', status: 'published', version: 1, updatedAt: '2026-09-22',
        body: 'לכל צוות חינוכי תוקצה מסגרת שנתית להשתלמות מקצועית.', draft: null,
        history: [{ version: 1, title: 'הכשרה והתפתחות מקצועית של צוותים', body: 'לכל צוות חינוכי תוקצה מסגרת שנתית להשתלמות מקצועית.', changeNote: 'נוסח ראשון', publishedAt: '2026-09-22', protocolId: 'pr1' }]
      },
      {
        id: 'ps4', valueId: 'v8', title: 'שיתוף הורים בתהליכי חינוך', status: 'published', version: 1, updatedAt: '2026-09-22',
        body: 'ההורים יעודכנו בשינויים מהותיים במסגרות החינוך.\nיתקיים מפגש הורים לפחות פעמיים בשנה.',
        draft: { title: 'שיתוף הורים בתהליכי חינוך', body: 'ההורים יעודכנו מראש בשינויים מהותיים במסגרות החינוך, ויוכלו להעיר עליהם.\nיתקיים מפגש הורים לפחות שלוש פעמים בשנה.', changeNote: 'הוספת אפשרות להעיר והגדלת מספר המפגשים', createdAt: '2026-11-22' },
        history: [{ version: 1, title: 'שיתוף הורים בתהליכי חינוך', body: 'ההורים יעודכנו בשינויים מהותיים במסגרות החינוך.\nיתקיים מפגש הורים לפחות פעמיים בשנה.', changeNote: 'נוסח ראשון', publishedAt: '2026-09-22', protocolId: 'pr1' }]
      },
      {
        id: 'ps5', valueId: 'v5', title: 'התאמות לילדים עם צרכים ייחודיים', status: 'draft', version: 0, updatedAt: '2026-11-18',
        body: 'מסגרות החינוך והחוגים יותאמו לשילוב ילדים עם צרכים ייחודיים.\nההתאמה תיעשה בליווי איש מקצוע ובשיתוף המשפחה.', draft: null, history: []
      },
      {
        id: 'ps6', valueId: 'v3', title: 'שיח מכבד בין צוותים, הורים וילדים', status: 'published', version: 1, updatedAt: '2026-10-20',
        body: 'השיח בין כל הגורמים במערכת החינוך יתנהל בכבוד הדדי, גם במצבי מחלוקת.', draft: null,
        history: [{ version: 1, title: 'שיח מכבד בין צוותים, הורים וילדים', body: 'השיח בין כל הגורמים במערכת החינוך יתנהל בכבוד הדדי, גם במצבי מחלוקת.', changeNote: 'נוסח ראשון', publishedAt: '2026-10-20', protocolId: 'pr2' }]
      },
      {
        id: 'ps7', valueId: 'v6', title: 'שקיפות מול הקהילה', status: 'published', version: 1, updatedAt: '2026-09-22',
        body: 'עיקרי תוכנית העבודה השנתית יוצגו לקהילה.', draft: null,
        history: [{ version: 1, title: 'שקיפות מול הקהילה', body: 'עיקרי תוכנית העבודה השנתית יוצגו לקהילה.', changeNote: 'נוסח ראשון', publishedAt: '2026-09-22', protocolId: 'pr1' }]
      }
    ],

    /* agenda item: status = 'pending' | 'discussed' | 'not_discussed'
       notes = נקודות שהיו״ר רשמה במהלך הישיבה (גלויות ליו״ר בלבד) */
    meetings: [
      {
        id: 'mt1', title: 'ישיבת ועדה – ספטמבר', date: '2026-09-15', time: '20:00', location: 'חדר הישיבות', agendaPublishedAt: '2026-09-08',
        agenda: [
          { id: 'a11', title: 'אישור תוכנית העבודה השנתית', details: 'הצגת התוכנית שגובשה מאיסוף הצרכים.', notes: 'התוכנית הוצגה ונדונה. הוחלט לאשר.', status: 'discussed', hasDecision: true },
          { id: 'a12', title: 'מדיניות קליטת ילדים ומשפחות', details: 'פתיחת תהליך לגיבוש עקרונות.', notes: 'הוחלט להקים צוות של שלושה חברים.', status: 'discussed', hasDecision: true }
        ]
      },
      {
        id: 'mt2', title: 'ישיבת ועדה – אוקטובר', date: '2026-10-13', time: '20:00', location: 'חדר הישיבות', agendaPublishedAt: '2026-10-06',
        agenda: [
          { id: 'a21', title: 'שעות הפעילות של הצהרון', details: 'בקשת הורים להארכת שעות.', notes: 'הוחלט על הארכה של חצי שעה לתקופת ניסיון.', status: 'discussed', hasDecision: true },
          { id: 'a22', title: 'השתלמות צוותי גיל רך', details: '', notes: 'אושרה הקצאה מתקציב ההדרכה.', status: 'discussed', hasDecision: true },
          { id: 'a23', title: 'מסמך עקרונות לשיח מכבד', details: 'המשך הדיון מספטמבר.', notes: 'המסמך אומץ.', status: 'discussed', hasDecision: true }
        ]
      },
      {
        id: 'mt3', title: 'ישיבת ועדה – נובמבר', date: '2026-11-10', time: '20:00', location: 'חדר הישיבות', agendaPublishedAt: '2026-11-03',
        agenda: [
          { id: 'a31', title: 'בטיחות במבני החינוך', details: 'סקירת מצב לפני החורף.', notes: 'הוחלט על בדיקת בטיחות שנתית עד סוף ינואר.', status: 'discussed', hasDecision: true },
          { id: 'a32', title: 'שילוב ילדים עם צרכים ייחודיים בחוגים', details: '', notes: 'דיון ער. הוחלט להתאים את החוגים בליווי איש מקצוע.', status: 'discussed', hasDecision: true },
          { id: 'a33', title: 'עדכון תקציב – רבעון ראשון', details: '', notes: '', status: 'not_discussed', hasDecision: false }
        ]
      },
      {
        id: 'mt4', title: 'ישיבת ועדה – דצמבר', date: '2026-12-08', time: '20:00', location: 'חדר הישיבות', agendaPublishedAt: '2026-11-26',
        agenda: [
          { id: 'a1', title: 'תקציב החינוך 2027 – טיוטה ראשונה', details: 'הצגת עקרונות הטיוטה ופתיחת דיון לפני אישור סופי בינואר.', notes: '', status: 'pending', hasDecision: false },
          { id: 'a2', title: 'סיכום תהליך קליטת ילדים חדשים בגיל הרך', details: 'עדכון מצב ולמידה מהתהליך לקראת השנה הבאה.', notes: '', status: 'pending', hasDecision: false },
          { id: 'a3', title: 'נוהל בטיחות בהסעות – טיוטה לדיון', details: 'עיון בטיוטת הנוהל והערות לפני אישור.', notes: '', status: 'pending', hasDecision: false },
          { id: 'a4', title: 'שונות', details: '', notes: '', status: 'pending', hasDecision: false }
        ]
      },
      {
        id: 'mt5', title: 'ישיבת ועדה – ינואר', date: '2027-01-12', time: '20:00', location: 'חדר הישיבות', agendaPublishedAt: null,
        agenda: [
          { id: 'a51', title: 'אישור תקציב החינוך 2027', details: '', notes: '', status: 'pending', hasDecision: false },
          { id: 'a52', title: 'טיוטת פרק השייכות במדיניות', details: '', notes: '', status: 'pending', hasDecision: false }
        ]
      }
    ],

    /* פרוטוקול = פריט מנוהל במערכת, מחולק לסעיפים (לא קובץ שהועלה).
       המבנה הוא תבנית זמנית עד לקבלת תבנית הפרוטוקול הקיימת. */
    protocols: [
      {
        id: 'pr1', meetingId: 'mt1', title: 'פרוטוקול ישיבה – ספטמבר 2026', status: 'published', updatedAt: '2026-09-22', publishedAt: '2026-09-22',
        sections: [
          { id: 's11', heading: 'פתיחה', body: 'היו״ר פתחה את הישיבה הראשונה של שנת הפעילות.' },
          { id: 's12', heading: 'אישור תוכנית העבודה השנתית', body: 'התוכנית הוצגה ונדונה. הוועדה אישרה את התוכנית (החלטה 001).' },
          { id: 's13', heading: 'מדיניות קליטת ילדים ומשפחות', body: 'הוחלט להקים צוות של שלושה חברי ועדה לגיבוש עקרונות (החלטה 002).' }
        ]
      },
      {
        id: 'pr2', meetingId: 'mt2', title: 'פרוטוקול ישיבה – אוקטובר 2026', status: 'published', updatedAt: '2026-10-20', publishedAt: '2026-10-20',
        sections: [
          { id: 's21', heading: 'שעות הפעילות של הצהרון', body: 'הוחלט על הארכה של חצי שעה לתקופת ניסיון (החלטה 003).' },
          { id: 's22', heading: 'השתלמות צוותי גיל רך', body: 'אושרה הקצאה מתקציב ההדרכה (החלטה 004).' },
          { id: 's23', heading: 'מסמך עקרונות לשיח מכבד', body: 'המסמך אומץ (החלטה 005).' }
        ]
      },
      {
        id: 'pr3', meetingId: 'mt3', title: 'פרוטוקול ישיבה – נובמבר 2026', status: 'comments', updatedAt: '2026-11-24', commentsUntil: '2026-12-01',
        sections: [
          { id: 's31', heading: 'בטיחות במבני החינוך', body: 'נסקר מצב המבנים לקראת החורף. הוחלט על בדיקת בטיחות שנתית לכל מבני החינוך עד סוף ינואר (החלטה 006).' },
          { id: 's32', heading: 'שילוב ילדים עם צרכים ייחודיים בחוגים', body: 'התקיים דיון ער. הוחלט להתאים את החוגים לשילוב ילדים עם צרכים ייחודיים, בליווי איש מקצוע (החלטה 007).' },
          { id: 's33', heading: 'נושאים שלא נדונו', body: 'עדכון תקציב – רבעון ראשון. יועבר לישיבה הבאה.' }
        ]
      }
    ],

    /* הערות ותיקונים לטיוטת פרוטוקול. status: open | accepted | rejected */
    protocolComments: [
      { id: 'pcm1', protocolId: 'pr3', sectionId: 's31', userId: 'u3', text: 'כדאי לציין שהבדיקה כוללת גם את מגרשי המשחקים.', createdAt: '2026-11-25T10:12:00', status: 'open' },
      { id: 'pcm2', protocolId: 'pr3', sectionId: 's32', userId: 'u2', text: 'מציעה לנסח: "בליווי איש מקצוע מתחום החינוך המיוחד".', createdAt: '2026-11-25T21:40:00', status: 'open' },
      { id: 'pcm3', protocolId: 'pr3', sectionId: 's33', userId: 'u6', text: 'הנושא יעלה בישיבת דצמבר במסגרת דיון התקציב.', createdAt: '2026-11-26T08:05:00', status: 'open' },
      { id: 'pcm4', protocolId: 'pr3', sectionId: 's31', userId: 'u4', text: 'תיקון כתיב בשורה הראשונה.', createdAt: '2026-11-24T19:30:00', status: 'accepted', handledAt: '2026-11-25T09:00:00' }
    ],

    decisions: [
      { id: 'd1', number: '001', title: 'אישור תוכנית העבודה השנתית', text: 'הוועדה מאשרת את תוכנית העבודה לשנת הפעילות ספטמבר 2026 – ספטמבר 2027.', date: '2026-09-15', valueIds: ['v7', 'v8'], policySectionIds: ['ps3'], protocolId: 'pr1', documentIds: ['doc1'] },
      { id: 'd2', number: '002', title: 'הקמת צוות לגיבוש מדיניות קליטה', text: 'יוקם צוות של שלושה חברי ועדה לגיבוש עקרונות לקליטת ילדים ומשפחות חדשות.', date: '2026-09-15', valueIds: ['v1', 'v2'], policySectionIds: ['ps1'], protocolId: 'pr1', documentIds: [] },
      { id: 'd3', number: '003', title: 'עדכון שעות הפעילות של הצהרון', text: 'שעות הפעילות של הצהרון יוארכו בחצי שעה החל מנובמבר, לתקופת ניסיון.', date: '2026-10-13', valueIds: ['v8', 'v6'], policySectionIds: ['ps4'], protocolId: 'pr2', documentIds: [] },
      { id: 'd4', number: '004', title: 'הקצאה להשתלמות צוותי גיל רך', text: 'הוועדה מאשרת הקצאה מתוך תקציב ההדרכה להשתלמות מקצועית לצוותי הגיל הרך.', date: '2026-10-13', valueIds: ['v7'], policySectionIds: ['ps3'], protocolId: 'pr2', documentIds: [] },
      { id: 'd5', number: '005', title: 'אימוץ עקרונות לשיח מכבד', text: 'הוועדה מאמצת מסמך עקרונות לשיח מכבד בין צוותים, הורים וילדים.', date: '2026-10-13', valueIds: ['v3', 'v6'], policySectionIds: ['ps6'], protocolId: 'pr2', previousProtocolId: 'pr1', documentIds: ['doc3'] },
      { id: 'd6', number: '006', title: 'בדיקת בטיחות שנתית למבני החינוך', text: 'תתבצע בדיקת בטיחות שנתית לכל מבני החינוך עד סוף ינואר.', date: '2026-11-10', valueIds: ['v4'], policySectionIds: ['ps2'], protocolId: 'pr3', documentIds: [] },
      { id: 'd7', number: '007', title: 'שילוב ילדים עם צרכים ייחודיים בחוגים', text: 'החוגים יותאמו לשילוב ילדים עם צרכים ייחודיים, בליווי איש מקצוע.', date: '2026-11-10', valueIds: ['v5', 'v1'], policySectionIds: ['ps5'], protocolId: 'pr3', documentIds: [] }
    ],

    decisionComments: [
      { id: 'c1', decisionId: 'd3', userId: 'u4', text: 'כדאי לבחון את ההשפעה על הצוות אחרי חודש.', createdAt: '2026-11-19' },
      { id: 'c2', decisionId: 'd3', userId: 'u5', text: 'מבקשת לצרף נתוני השתתפות לדיון הבא.', createdAt: '2026-11-21' },
      { id: 'c3', decisionId: 'd5', userId: 'u3', text: 'מציע להציג את המסמך גם לצוותי הנוער.', createdAt: '2026-11-15' },
      { id: 'c4', decisionId: 'd7', userId: 'u2', text: 'חשוב להגדיר מי מלווה מקצועית בכל חוג.', createdAt: '2026-11-25' }
    ],

    /* תוכנית עבודה – מאורגנת לפי תהליכים (סעיף 12) */
    workProcesses: [
      { id: 'wp1', name: 'גיבוש ואישור תוכנית עבודה שנתית', order: 1 },
      { id: 'wp2', name: 'בניית תקציב ואישורו', order: 2 },
      { id: 'wp3', name: 'גיבוש מדיניות', order: 3 },
      { id: 'wp4', name: 'כתיבת נהלים', order: 4 },
      { id: 'wp5', name: 'הסדרת תהליכי עבודה', order: 5 },
      { id: 'wp6', name: 'בחינת איכות ומקצועיות', order: 6 }
    ],

    /* addedLater = משימה שנוספה במהלך השנה, אחרי אישור התוכנית המקורית */
    workTasks: [
      { id: 't1', processId: 'wp1', name: 'איסוף צרכים מהמערכות', description: 'פגישות עם מנהלי המערכות לאיסוף צרכים לשנה.', ownerId: 'u1', start: '2026-09-01', end: '2026-09-10', status: 'done', progress: 100, createdAt: '2026-09-01', addedLater: false },
      { id: 't2', processId: 'wp1', name: 'אישור התוכנית בוועדה', description: '', ownerId: 'u1', start: '2026-09-15', end: '2026-09-15', status: 'done', progress: 100, createdAt: '2026-09-01', addedLater: false },
      { id: 't3', processId: 'wp1', name: 'הצגת התוכנית לקהילה', description: 'מפגש פתוח והפצת עיקרי התוכנית.', ownerId: 'u4', start: '2026-10-01', end: '2026-10-15', status: 'done', progress: 100, createdAt: '2026-09-01', addedLater: false },
      { id: 't4', processId: 'wp2', name: 'הכנת טיוטת תקציב 2027', description: 'ריכוז נתונים מהמערכות והכנת טיוטה לדיון.', ownerId: 'u6', start: '2026-10-15', end: '2026-11-30', status: 'in_progress', progress: 65, createdAt: '2026-09-01', addedLater: false },
      { id: 't5', processId: 'wp2', name: 'דיון בטיוטת התקציב בוועדה', description: '', ownerId: 'u1', start: '2026-12-08', end: '2026-12-08', status: 'planned', progress: 0, createdAt: '2026-09-01', addedLater: false },
      { id: 't6', processId: 'wp2', name: 'אישור תקציב סופי', description: '', ownerId: 'u1', start: '2026-12-15', end: '2027-01-15', status: 'planned', progress: 0, createdAt: '2026-09-01', addedLater: false },
      { id: 't7', processId: 'wp3', name: 'מיפוי מדיניות קיימת', description: '', ownerId: 'u5', start: '2026-09-15', end: '2026-10-31', status: 'done', progress: 100, createdAt: '2026-09-01', addedLater: false },
      { id: 't8', processId: 'wp3', name: 'כתיבת פרק שייכות', description: 'גיבוש סעיפי מדיניות לערך השייכות.', ownerId: 'u5', start: '2026-11-01', end: '2026-12-31', status: 'in_progress', progress: 40, createdAt: '2026-09-01', addedLater: false },
      { id: 't9', processId: 'wp3', name: 'כתיבת פרק שונות', description: '', ownerId: 'u7', start: '2027-01-01', end: '2027-02-28', status: 'planned', progress: 0, createdAt: '2026-09-01', addedLater: false },
      { id: 't10', processId: 'wp4', name: 'נוהל בטיחות בהסעות', description: 'כתיבת נוהל והבאתו לאישור.', ownerId: 'u3', start: '2026-10-15', end: '2026-11-20', status: 'delayed', progress: 70, createdAt: '2026-09-01', addedLater: false },
      { id: 't11', processId: 'wp4', name: 'נוהל היערכות לחירום', description: '', ownerId: 'u3', start: '2027-01-01', end: '2027-02-15', status: 'planned', progress: 0, createdAt: '2026-09-01', addedLater: false },
      { id: 't12', processId: 'wp5', name: 'תהליך קליטת ילדים חדשים', description: 'ליווי הקליטה ותיעוד הלמידה.', ownerId: 'u2', start: '2026-09-01', end: '2026-12-06', status: 'in_progress', progress: 80, createdAt: '2026-09-01', addedLater: false },
      { id: 't13', processId: 'wp6', name: 'ביקורי עמיתים בגנים', description: 'ביקורים הדדיים בין צוותי הגנים.', ownerId: 'u2', start: '2026-11-15', end: '2027-06-30', status: 'in_progress', progress: 15, createdAt: '2026-11-10', addedLater: true },
      { id: 't14', processId: 'wp6', name: 'סקר שביעות רצון הורים', description: '', ownerId: 'u7', start: '2027-03-01', end: '2027-04-30', status: 'planned', progress: 0, createdAt: '2026-09-01', addedLater: false }
    ],

    /* היסטוריית שינויים בגאנט (סעיף 12.3): מי, מתי, ערך קודם וחדש */
    workChanges: [
      { id: 'wc1', taskId: 't3', taskName: 'הצגת התוכנית לקהילה', userId: 'u1', at: '2026-10-15T18:20:00', type: 'updated', field: 'status', label: 'סטטוס', from: 'בביצוע', to: 'הושלם' },
      { id: 'wc2', taskId: 't4', taskName: 'הכנת טיוטת תקציב 2027', userId: 'u1', at: '2026-10-20T09:05:00', type: 'updated', field: 'ownerId', label: 'אחראי', from: 'מיכל ברק', to: 'דניאל אבן' },
      { id: 'wc3', taskId: 't10', taskName: 'נוהל בטיחות בהסעות', userId: 'u1', at: '2026-11-02T20:40:00', type: 'updated', field: 'dates', label: 'מועד', from: '15.10.26 – 6.11.26', to: '15.10.26 – 20.11.26' },
      { id: 'wc4', taskId: 't13', taskName: 'ביקורי עמיתים בגנים', userId: 'u1', at: '2026-11-10T21:15:00', type: 'created', field: 'created', label: 'משימה חדשה', from: '', to: '15.11.26 – 30.6.27' },
      { id: 'wc5', taskId: 't12', taskName: 'תהליך קליטת ילדים חדשים', userId: 'u1', at: '2026-11-18T10:00:00', type: 'updated', field: 'progress', label: 'התקדמות', from: '60%', to: '80%' },
      { id: 'wc6', taskId: 't10', taskName: 'נוהל בטיחות בהסעות', userId: 'u1', at: '2026-11-21T09:10:00', type: 'updated', field: 'status', label: 'סטטוס', from: 'בביצוע', to: 'נדחה' }
    ],

    documentTopics: [
      { id: 'tp1', name: 'תקציבים וכספים' }, { id: 'tp2', name: 'כוח אדם' }, { id: 'tp3', name: 'גיל רך' },
      { id: 'tp4', name: 'חינוך חברתי' }, { id: 'tp5', name: 'תשתיות ובטיחות' }, { id: 'tp6', name: 'תוכניות עבודה' },
      { id: 'tp7', name: 'חוזים והתקשרויות' }, { id: 'tp8', name: 'שונות' }
    ],

    /* בפרוטוטייפ נשמרים רק פרטי הקובץ (שם, סוג, גודל) – לא הקובץ עצמו */
    documents: [
      { id: 'doc1', name: 'תוכנית עבודה שנתית 2026–2027', description: 'התוכנית שאושרה בישיבת ספטמבר.', fileType: 'PDF', fileName: 'tochnit-avoda-2026.pdf', sizeKb: 420, topicIds: ['tp6'], uploadedAt: '2026-09-16' },
      { id: 'doc2', name: 'טבלת תקציב חינוך – טיוטה', description: 'טיוטה לדיון בישיבת דצמבר.', fileType: 'Excel', fileName: 'taktziv-2027-draft.xlsx', sizeKb: 85, topicIds: ['tp1'], uploadedAt: '2026-11-20' },
      { id: 'doc3', name: 'עקרונות לשיח מכבד', description: '', fileType: 'Word', fileName: 'siach-mechabed.docx', sizeKb: 64, topicIds: ['tp4', 'tp3'], uploadedAt: '2026-10-14' },
      { id: 'doc4', name: 'סקר בטיחות מבנים – תבנית', description: 'תבנית לבדיקה השנתית.', fileType: 'Word', fileName: 'seker-betichut.docx', sizeKb: 48, topicIds: ['tp5'], uploadedAt: '2026-11-12' },
      { id: 'doc5', name: 'מצגת – תהליך קליטת ילדים', description: 'הוצגה בישיבת ספטמבר.', fileType: 'PowerPoint', fileName: 'klita-matzeget.pptx', sizeKb: 2300, topicIds: ['tp3'], uploadedAt: '2026-09-15' },
      { id: 'doc6', name: 'מבנה כוח אדם בגיל הרך', description: '', fileType: 'Excel', fileName: 'koach-adam.xlsx', sizeKb: 40, topicIds: ['tp2', 'tp3'], uploadedAt: '2026-10-05' },
      { id: 'doc7', name: 'הסכם התקשרות – הסעות (דוגמה)', description: 'מסמך דוגמה בלבד.', fileType: 'PDF', fileName: 'heskem-hasaot.pdf', sizeKb: 310, topicIds: ['tp7', 'tp5'], uploadedAt: '2026-10-28' },
      { id: 'doc8', name: 'תרשים מבני חינוך', description: '', fileType: 'תמונה', fileName: 'tarshim-mivnim.png', sizeKb: 780, topicIds: ['tp5'], uploadedAt: '2026-11-03' }
    ],

    /* נהלים והסדרים – אופן פעולה מעשי (בנפרד ממדיניות) */
    procedures: [
      { id: 'pc1', title: 'נוהל איסוף ילדים מהגנים', topicId: 'tp3', date: '2026-09-22', description: 'מי רשאי לאסוף ילדים, ומה עושים כשמגיע אדם שאינו מוכר לצוות.', fileName: 'nohal-isuf.pdf', fileType: 'PDF' },
      { id: 'pc2', title: 'הסדר שעות פעילות צהרון', topicId: 'tp4', date: '2026-10-20', description: 'שעות הפעילות בתקופת הניסיון, לפי החלטה 003.', fileName: 'hesder-tzaharon.docx', fileType: 'Word' },
      { id: 'pc3', title: 'נוהל דיווח על אירוע חריג', topicId: 'tp5', date: '2026-10-05', description: 'שלבי הדיווח ולמי מדווחים, לפי סוג האירוע.', fileName: 'nohal-divuach.pdf', fileType: 'PDF' },
      { id: 'pc4', title: 'הסדר החלפת אנשי צוות', topicId: 'tp2', date: '2026-11-02', description: 'איך מאתרים מחליפים בהיעדרות של איש צוות.', fileName: '', fileType: '' }
    ],

    activity: [
      { id: 'ac1', type: 'agenda', action: 'סדר היום פורסם', refId: 'mt4', userId: 'u1', at: '2026-11-26' },
      { id: 'ac2', type: 'protocol', action: 'נפתח להערות', refId: 'pr3', userId: 'u1', at: '2026-11-24' },
      { id: 'ac3', type: 'comment', action: 'הערה חדשה להחלטה', refId: 'd7', userId: 'u2', at: '2026-11-25' },
      { id: 'ac4', type: 'document', action: 'מסמך הועלה', refId: 'doc2', userId: 'u1', at: '2026-11-20' },
      { id: 'ac5', type: 'policy', action: 'טיוטת מדיניות נוצרה', refId: 'ps5', userId: 'u1', at: '2026-11-18' },
      { id: 'ac6', type: 'task', action: 'סטטוס משימה עודכן ל״נדחה״', refId: 't10', userId: 'u1', at: '2026-11-21' },
      { id: 'ac7', type: 'decision', action: 'החלטה נוספה', refId: 'd7', userId: 'u1', at: '2026-11-11' }
    ],

    /* עדכונים פנימיים בלבד – ללא שליחה חיצונית (סעיף 16) */
    notifications: [
      { id: 'n1', text: 'סדר היום לישיבת דצמבר פורסם', href: '#/meetings/mt4', at: '2026-11-26' },
      { id: 'n2', text: 'פרוטוקול נובמבר פתוח להערות עד 1.12', href: '#/protocols/pr3', at: '2026-11-24' },
      { id: 'n3', text: 'מסמך חדש: טבלת תקציב חינוך – טיוטה', href: '#/knowledge/documents', at: '2026-11-20' }
    ]
  };
})(window.Alonim);
