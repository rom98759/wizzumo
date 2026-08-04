import { useState } from 'react';
import TimerBar from '../../../shared/components/TimerBar.jsx';
import AnswerGrid from '../../../shared/components/AnswerGrid.jsx';

// Portage de player.js:99-156. Le flux single/multi-select est géré ici en
// state local (remis à zéro à chaque nouvelle question via la key posée par
// le parent, cf. App.jsx `questionSeq`). `question.alreadyAnswered` (posé par
// le serveur lors d'un rejoin en pleine question) évite de rejouer le flux de
// réponse pour un joueur qui avait déjà répondu avant de se déconnecter.
export default function QuestionScreen({ reading, question, onSubmit }) {
  const [hasAnswered, setHasAnswered] = useState(!!question.alreadyAnswered);
  const [selectedIndices, setSelectedIndices] = useState([]);
  const allowMultiple = !!question.allowMultiple;

  function handleToggle(index) {
    if (hasAnswered) return;

    if (!allowMultiple) {
      setHasAnswered(true);
      onSubmit([index]);
      return;
    }

    setSelectedIndices((prev) => (
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    ));
  }

  function handleConfirm() {
    if (hasAnswered || selectedIndices.length === 0) return;
    setHasAnswered(true);
    onSubmit(selectedIndices);
  }

  return (
    <div style={{ width: '100%', maxWidth: 600 }}>
      <p className="muted">Question {reading.index + 1}/{reading.total}</p>
      <TimerBar durationSec={question.timeLimit} initialRemainingSec={question.remainingSec} />
      {!hasAnswered ? (
        <>
          <AnswerGrid
            mode="player"
            options={question.options}
            selected={selectedIndices}
            onToggle={handleToggle}
          />
          {allowMultiple && (
            <button
              style={{ maxWidth: 300, margin: '16px auto' }}
              disabled={selectedIndices.length === 0}
              onClick={handleConfirm}
            >
              Valider
            </button>
          )}
        </>
      ) : (
        <p className="muted" style={{ marginTop: 20 }}>✅ Réponse envoyée, en attente des autres...</p>
      )}
    </div>
  );
}
