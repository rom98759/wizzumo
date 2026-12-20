import { LIMITS } from '../../shared/validation.ts';
import { THEME_IDS } from '../../shared/themes.ts';

/** The quiz JSON format, built from the validator's own limits so the two cannot drift apart. */
export const QUIZ_FORMAT = `Quiz JSON format:
{ "title": string (1-${LIMITS.title} chars), "theme": ${THEME_IDS.map((t) => `"${t}"`).join(' | ')} (default "classique"), "dark": boolean (default false: the theme's light palette),
  "questions": [1-${LIMITS.questions} slides] }
(Whether the slides are shuffled is chosen when the game is launched, not in the quiz.)

Every scored slide has: "question" (1-${LIMITS.question} chars), optional "timeLimit" (seconds, ${LIMITS.timeLimit[0]}-${LIMITS.timeLimit[1]}, default 20),
"readTime" (seconds the question shows before answers open, ${LIMITS.readTime[0]}-${LIMITS.readTime[1]}, default 3),
"points" (0 = no points, 1 = normal, 2 = double; default 1), "media" (null or an object, see below),
"keepPlace" (true = this slide keeps its number when the game shuffles the slides; default false).

"media": {"type": "image" | "video" | "audio" | "youtube", "url": string, "place": "auto" | "top" | "left" | "right" | "full" (default "auto"),
  "start": seconds into a video/audio/YouTube clip (default 0)}. "youtube" takes any YouTube link (watch, youtu.be, shorts);
  "audio" suits a blind test (the TV plays the clip while players answer); "auto" puts the media above the answers or beside
  the question, whichever shows it bigger; "full" puts it behind the whole slide. Leave "auto" unless asked otherwise.

Slide types ("type" field):
- "quiz": multiple choice. "options": 2-6 strings (max ${LIMITS.option} chars), "correct": array of 0-based option indexes (at least one),
  "shuffleAnswers": boolean.
- "true_false": statement to judge. "correct": 0 = true (Vrai), 1 = false (Faux).
- "poll": opinion vote, no right answer, no points. "options": 2-6 strings, "allowMultiple": boolean.
- "slider": guess a number. "min", "max" (min < max), "step" (> 0, at most 10000 steps), "correct" (between min and max),
  "margin" (full points within ±margin), "strict" (boolean, default false: false = points then fade to 0 at twice the margin, true = nothing outside the margin), "unit" (max ${LIMITS.unit} chars, e.g. "km").
- "open": short typed answer. "accepted": 1-${LIMITS.openAccepted} accepted answers (max ${LIMITS.openAnswer} chars each);
  case, accents and extra spaces are ignored when comparing.
- "word_cloud": each player types up to "maxWords" (1-3, default 3) short words, the TV shows them as a cloud;
  no right answer, no points. Great for icebreakers ("Un mot pour décrire…").
- "brainstorm": two rounds, no right answer, no points. Round 1 ("timeLimit" seconds): each player sends up to "maxIdeas" (1-3, default 3)
  ideas (max ${LIMITS.idea} chars each) that appear as sticky notes on the TV; the same idea typed twice is one note. Round 2 ("voteTime"
  seconds, ${LIMITS.voteTime[0]}-${LIMITS.voteTime[1]}, default 30): each player spends "votes" (1-5, default 3) votes on the others' ideas, never their own; "votes": 0 = no vote round, an open question whose answers fill the wall (use "maxIdeas": 1).
  The ranking is shown at the end; authors stay hidden unless the animator shows them from the remote. Suggest "timeLimit" 60.
- "scale": opinion on a scale, no right answer, no points. "scale": "1-5" (default) or "0-10" (NPS: the TV shows the net
  promoter score), "low"/"high": optional words under the smallest/largest value (max ${LIMITS.scaleLabel} chars,
  e.g. "Pas du tout" / "Fan absolu"). The TV shows one bar per value and the average.
- "pin": place a pin on a map or a photo, scored by distance. "board": {"kind":"map","map":"france"|"europe"|"monde"}
  or {"kind":"image","url":"/uploads/…","ratio": width/height}; "target": on a map {"lat":45.65,"lon":0.16} (or {"x","y"} in 0-1
  from the top left, the only form for a photo); "radius": full points within it (km on a map, default france 50 / europe 200 /
  monde 800; % of the width on a photo, default 5), then fewer up to 4× that distance; "label": the place's name (max ${LIMITS.pinLabel}
  chars), shown with the answer. Maps cover lon -5.6…10 lat 41.2…51.3 (france), lon -25…45 lat 34…72 (europe), the world (monde).
  "opinion": true = an opinion pin ("where are you from?"): no target, radius or label, no points; the TV shows every pin.
- "order": put items in order. "items": 3-6 strings listed in the CORRECT order (the game shuffles them).
  "partial" (boolean, default false: all or nothing; true = a share of the points per item in its place).
- "content": an information slide between questions, no answer. "title" (max ${LIMITS.contentTitle} chars), "body" (max ${LIMITS.body} chars),
  "media"; needs at least a title, a body or an image. No question/timeLimit/points. Optional "layout": "classic" (default),
  "title" (big title, body = subtitle), "list" (body = one bullet per line), "quote" (body = the quote, title = its author),
  "media" (the image or video fills the screen, title = caption).

Tips: the game is played on a TV with phones as buzzers, in French by default; keep questions short enough to read
from a sofa and answers short enough for a phone button. Mix types, and a light, funny tone suits party games.`;
