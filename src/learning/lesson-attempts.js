// A correct answer belongs to the lesson revision that the learner answered.
// Existing completed lessons remain completed; this applies to unfinished work.
export function isCurrentLessonAttempt(attempt,lesson){
 if(!attempt?.correct||!lesson)return false;
 const answered=Date.parse(attempt.created_at),revised=Date.parse(lesson.updated_at);
 return Number.isFinite(answered)&&Number.isFinite(revised)&&answered>=revised;
}
