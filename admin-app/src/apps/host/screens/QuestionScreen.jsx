import TimerBar from '../../../shared/components/TimerBar.jsx';
import AnswerGrid from '../../../shared/components/AnswerGrid.jsx';

// Portage de host.js:142-156 + le bloc #screen-question de host.html.
// L'index/total ne sont pas repris dans le payload answersOpen (voir contrat
// socket.io) : comme host.js le faisait via le DOM (copie depuis rIndex/rText),
// on les reprend ici depuis le dernier `reading` connu.
export default function QuestionScreen({ reading, question, answerProgress, onSkipTimer }) {
  return (
    <div className="game-frame">
      <div className="top-bar">
        <p className="muted">Question {reading.index + 1}/{reading.total}</p>
        <button className="next-btn-top" onClick={onSkipTimer}>Révéler ▶</button>
      </div>
      <div className="question-box">{reading.question}</div>
      <TimerBar durationSec={question.timeLimit} initialRemainingSec={question.remainingSec} />
      <p className="big-count">{answerProgress.count}/{answerProgress.total} ont répondu</p>
      <AnswerGrid mode="host" options={question.options} phase="open" />
    </div>
  );
}
