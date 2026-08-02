import { fieldVisibility } from '../../utils/fieldVisibility.js';
import { hasMissingCorrectAnswer } from '../../utils/validation.js';

export default function SettingsPanel({ question, index, dispatch }) {
  const vis = fieldVisibility(question.type);

  function setField(field, value) {
    dispatch({ type: 'SET_QUESTION_FIELD', index, field, value });
  }

  return (
    <div className="editor-right">
      {hasMissingCorrectAnswer(question) && (
        <p className="settings-warning">⚠️ Aucune bonne réponse sélectionnée pour cette question.</p>
      )}

      <section className="settings-section">
        <h3>Type</h3>
        <select
          value={question.type}
          onChange={(e) => dispatch({ type: 'SET_QUESTION_TYPE', index, newType: e.target.value })}
        >
          <option value="quiz">Quiz (choix multiples)</option>
          <option value="true_false">Vrai / Faux</option>
          <option value="poll">Sondage (pas de bonne réponse)</option>
          <option value="content">Diapo de contenu (pas de question)</option>
        </select>
      </section>

      {(vis.showAllowMultiple || vis.showShuffleAnswers) && (
        <section className="settings-section">
          <h3>Réponses</h3>
          {vis.showAllowMultiple && (
            <label className="settings-checkbox">
              <input
                type="checkbox"
                checked={!!question.allowMultiple}
                onChange={(e) => dispatch({ type: 'SET_ALLOW_MULTIPLE', index, value: e.target.checked })}
              />
              Autoriser plusieurs bonnes réponses
            </label>
          )}
          {vis.showShuffleAnswers && (
            <label className="settings-checkbox">
              <input
                type="checkbox"
                checked={!!question.shuffleAnswers}
                onChange={(e) => setField('shuffleAnswers', e.target.checked)}
              />
              Mélanger l'ordre des réponses
            </label>
          )}
        </section>
      )}

      {vis.showTiming && (
        <section className="settings-section">
          <h3>Timing</h3>
          <label>Temps de lecture (s)</label>
          <input
            type="number" min={0} max={15}
            value={question.readTime}
            onChange={(e) => setField('readTime', parseInt(e.target.value, 10) || 0)}
          />
          <label>Temps pour répondre (s)</label>
          <input
            type="number" min={5} max={120}
            value={question.timeLimit}
            onChange={(e) => setField('timeLimit', parseInt(e.target.value, 10) || 5)}
          />
        </section>
      )}

      {vis.showPoints && (
        <section className="settings-section">
          <h3>Points</h3>
          <select value={question.points} onChange={(e) => setField('points', parseInt(e.target.value, 10))}>
            <option value={0}>Aucun</option>
            <option value={1}>Simple</option>
            <option value={2}>Double</option>
          </select>
        </section>
      )}
    </div>
  );
}
