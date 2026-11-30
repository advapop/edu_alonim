/* ==========================================================
   Domain: entity shapes, statuses, permissions
   מבוסס על סעיפים 4.2 ו-22 במסמך האפיון.
   ========================================================== */
(function (A) {
  'use strict';

  /**
   * @typedef {{id:string, displayName:string, username:string, role:'chair'|'admin'|'member', title:string, active:boolean, createdAt:string}} User
   * @typedef {{id:string, name:string, description?:string}} Value
   * @typedef {{id:string, valueId:string, title:string, status:'published'|'draft', version:number, updatedAt:string}} PolicySection
   * @typedef {{id:string, title:string, details?:string, notes:string, status:'pending'|'discussed'|'not_discussed', hasDecision:boolean, addedDuringMeeting?:boolean}} AgendaItem
   * @typedef {{id:string, title:string, date:string, time:string, location:string, agendaPublishedAt:string|null, agenda:AgendaItem[]}} Meeting
   *   מצב הישיבה (מתוכננת / היום / התקיימה) נגזר מהתאריך.
   * @typedef {{id:string, meetingId:string, title:string, status:'draft'|'comments'|'published'|'archived', sections:{id:string,heading:string,body:string}[], updatedAt:string, publishedAt?:string, commentsUntil?:string}} Protocol
   * @typedef {{id:string, protocolId:string, sectionId:string, userId:string, text:string, createdAt:string, status:'open'|'accepted'|'rejected', handledAt?:string}} ProtocolComment
   * @typedef {{id:string, number:string, title:string, text:string, date:string, valueIds:string[], policySectionIds:string[], protocolId:string, previousProtocolId?:string, documentIds:string[]}} Decision
   *   הערה: להחלטה אין אחראי, תאריך יעד או סטטוס ביצוע (סעיף 10.2).
   * @typedef {{id:string, decisionId:string, userId:string, text:string, createdAt:string}} DecisionComment
   * @typedef {{id:string, name:string, order:number}} WorkProcess
   * @typedef {{id:string, processId:string, name:string, description?:string, ownerId:string, start:string, end:string, status:'planned'|'in_progress'|'done'|'delayed'|'cancelled', progress:number}} WorkTask
   * @typedef {{id:string, name:string, description?:string, fileType:string, topicIds:string[], uploadedAt:string}} Document
   * @typedef {{id:string, type:string, action:string, refId:string, userId:string, at:string}} ActivityEvent
   */

  /* לכל ישיבה שני מסמכים נפרדים: פנימי מורחב, ולפרסום בקהילה. kind חסר = פנימי (נתונים ישנים) */
  A.domain.PROTOCOL_KIND = {
    internal: { label: 'פרוטוקול פנימי', short: 'פנימי', cls: 'kind-internal', note: 'תיעוד מלא לשימוש הוועדה. לא להפצה מחוץ לוועדה.' },
    public: { label: 'פרוטוקול לפרסום בקהילה', short: 'לפרסום', cls: 'kind-public', note: 'הגרסה שיוצאת לקהילה. בלי מידע אישי, רגיש או פרטים שהוחלט לא לפרסם.' }
  };
  A.domain.protocolKind = (p) => (p && p.kind === 'public' ? 'public' : 'internal');

  A.domain.PROTOCOL_STATUS = {
    draft: { label: 'טיוטה', tone: 'neutral' },
    comments: { label: 'בבדיקה', tone: 'attention' },
    approved: { label: 'מאושר · ממתין לפרסום', tone: 'progress' },
    published: { label: 'מאושר', tone: 'success' },
    archived: { label: 'בארכיון', tone: 'neutral' }
  };
  /* סטטוס לפי סוג: בפנימי "published" = מאושר (סופי); בציבורי = פורסם */
  A.domain.protocolStatus = (p) => {
    const st = A.domain.PROTOCOL_STATUS[p.status] || A.domain.PROTOCOL_STATUS.draft;
    if (p.status === 'published' && A.domain.protocolKind(p) === 'public') return { label: 'פורסם', tone: 'success' };
    return st;
  };

  A.domain.TASK_STATUS = {
    done: { label: 'הושלם', tone: 'success', color: 'var(--c-green-deep)' },
    in_progress: { label: 'בביצוע', tone: 'progress', color: 'var(--c-sage)' },
    planned: { label: 'מתוכנן', tone: 'neutral', color: 'var(--c-sage-light)' },
    delayed: { label: 'נדחה', tone: 'attention', color: 'var(--c-peach)' },
    cancelled: { label: 'בוטל', tone: 'neutral', color: 'var(--c-border-strong)' }
  };

  /* מטריצת ההרשאות כפי שהיא מוצגת למשתמשים (טבלה 4.2 באפיון) */
  A.domain.PERMISSION_TABLE = [
    { label: 'צפייה בתוכן המערכת', chair: true, member: true },
    { label: 'יצירה, עריכה ופרסום של פרוטוקול', chair: true, member: false },
    { label: 'הערות ותיקונים לטיוטת פרוטוקול', chair: 'צפייה וניהול', member: true },
    { label: 'עריכת נוסח החלטה ואישורה', chair: true, member: false },
    { label: 'הוספת הערה או הסתייגות להחלטה', chair: true, member: true },
    { label: 'מחיקת הערה להחלטה', chair: true, member: false },
    { label: 'עריכת מדיניות ופרסומה לאחר אישור', chair: true, member: false },
    { label: 'הוספה, עריכה ומחיקה של מסמכים', chair: true, member: false },
    { label: 'ניהול גאנט ותוכנית עבודה', chair: true, member: 'צפייה בלבד' },
    { label: 'ניהול משתמשים והרשאות', chair: true, member: false },
    { label: 'צפייה בדוחות ובנתונים', chair: true, member: true }
  ];

  A.domain.ROLES = {
    chair: { label: 'יו״ר הוועדה · מנהלת מערכת' },
    admin: { label: 'מנהל/ת מערכת' },
    viewer: { label: 'עותק לצפייה בלבד' },
    member: { label: 'חבר/ת ועדה' }
  };

  /* מטריצת הרשאות (סעיף 4.2).
     חשוב: בפרוטוטייפ זו בדיקה בצד הלקוח בלבד, לצורך התאמת הממשק.
     בגרסת השרת, כל פעולה תיבדק גם בצד השרת (סעיף 21). */
  const MATRIX = {
    'content.view': ['chair', 'member', 'viewer'],
    'meeting.manage': ['chair'],
    'protocol.edit': ['chair'],
    'protocol.comment': ['chair', 'member'],
    'decision.edit': ['chair'],
    'decision.comment': ['chair', 'member'],
    'decision.comment.delete': ['chair'],
    'policy.edit': ['chair'],
    'documents.manage': ['chair'],
    'workplan.manage': ['chair'],
    'users.manage': ['chair'],
    'reports.view': ['chair', 'member', 'viewer']
  };
  A.domain.permissions = {
    /* מנהל/ת מערכת (למשל מנהלת הקהילה) מקבל/ת את כל הרשאות היו״ר */
    can(user, action) {
      if (!user) return false;
      const role = user.role === 'admin' ? 'chair' : user.role;
      return (MATRIX[action] || []).includes(role);
    }
  };
})(window.Alonim);
