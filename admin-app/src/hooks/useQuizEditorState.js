import { useReducer } from 'react';
import { emptyQuestion } from '../utils/emptyQuestion.js';
import { mergeOnTypeChange } from '../utils/typeChangeMerge.js';
import { DEFAULT_THEME_ID } from '../shared/themes.js';

export function newQuizState() {
  return { quiz: { id: null, title: '', shuffleQuestions: false, theme: DEFAULT_THEME_ID, questions: [emptyQuestion('quiz')] }, selectedIndex: 0 };
}

function clampSelected(index, length) {
  if (length === 0) return 0;
  return Math.min(Math.max(index, 0), length - 1);
}

function reducer(state, action) {
  const { quiz } = state;

  switch (action.type) {
    case 'LOAD_QUIZ':
      return { quiz: action.quiz, selectedIndex: clampSelected(action.selectedIndex ?? 0, action.quiz.questions.length) };

    case 'RESET_NEW_QUIZ':
      return newQuizState();

    case 'SET_QUIZ_ID':
      return { ...state, quiz: { ...quiz, id: action.id } };

    case 'SET_TITLE':
      return { ...state, quiz: { ...quiz, title: action.value } };

    case 'SET_SHUFFLE_QUESTIONS':
      return { ...state, quiz: { ...quiz, shuffleQuestions: action.value } };

    case 'SET_THEME':
      return { ...state, quiz: { ...quiz, theme: action.id } };

    case 'SELECT_QUESTION':
      return { ...state, selectedIndex: action.index };

    case 'ADD_QUESTION': {
      const questions = [...quiz.questions, emptyQuestion('quiz')];
      return { quiz: { ...quiz, questions }, selectedIndex: questions.length - 1 };
    }

    case 'REMOVE_QUESTION': {
      const questions = quiz.questions.filter((_, i) => i !== action.index);
      return { quiz: { ...quiz, questions }, selectedIndex: clampSelected(state.selectedIndex, questions.length) };
    }

    case 'DUPLICATE_QUESTION': {
      const copy = JSON.parse(JSON.stringify(quiz.questions[action.index]));
      const questions = quiz.questions.slice();
      questions.splice(action.index + 1, 0, copy);
      return { quiz: { ...quiz, questions }, selectedIndex: action.index + 1 };
    }

    case 'REORDER_QUESTIONS': {
      const { fromIndex, toIndex } = action;
      if (toIndex < 0 || toIndex >= quiz.questions.length) return state;
      const questions = quiz.questions.slice();
      const [moved] = questions.splice(fromIndex, 1);
      questions.splice(toIndex, 0, moved);
      let selectedIndex = state.selectedIndex;
      if (selectedIndex === fromIndex) selectedIndex = toIndex;
      else if (fromIndex < selectedIndex && toIndex >= selectedIndex) selectedIndex -= 1;
      else if (fromIndex > selectedIndex && toIndex <= selectedIndex) selectedIndex += 1;
      return { quiz: { ...quiz, questions }, selectedIndex };
    }

    case 'SET_QUESTION_TYPE': {
      const questions = quiz.questions.map((q, i) => (i === action.index ? mergeOnTypeChange(q, action.newType) : q));
      return { ...state, quiz: { ...quiz, questions } };
    }

    case 'SET_QUESTION_FIELD': {
      const questions = quiz.questions.map((q, i) => (i === action.index ? { ...q, [action.field]: action.value } : q));
      return { ...state, quiz: { ...quiz, questions } };
    }

    case 'SET_ALLOW_MULTIPLE': {
      const questions = quiz.questions.map((q, i) => {
        if (i !== action.index) return q;
        const allowMultiple = action.value;
        const correctAnswers = allowMultiple ? q.correctAnswers : q.correctAnswers.slice(0, 1);
        return { ...q, allowMultiple, correctAnswers };
      });
      return { ...state, quiz: { ...quiz, questions } };
    }

    case 'ADD_OPTION': {
      const questions = quiz.questions.map((q, i) => {
        if (i !== action.index || q.options.length >= 6) return q;
        const letter = String.fromCharCode(65 + q.options.length);
        return { ...q, options: [...q.options, `Réponse ${letter}`] };
      });
      return { ...state, quiz: { ...quiz, questions } };
    }

    case 'REMOVE_OPTION': {
      const questions = quiz.questions.map((q, i) => {
        if (i !== action.index || q.options.length <= 2) return q;
        const options = q.options.filter((_, oi) => oi !== action.optionIndex);
        const correctAnswers = q.correctAnswers
          .filter((x) => x !== action.optionIndex)
          .map((x) => (x > action.optionIndex ? x - 1 : x));
        return { ...q, options, correctAnswers };
      });
      return { ...state, quiz: { ...quiz, questions } };
    }

    case 'SET_OPTION_TEXT': {
      const questions = quiz.questions.map((q, i) => {
        if (i !== action.index) return q;
        const options = q.options.map((opt, oi) => (oi === action.optionIndex ? action.value : opt));
        return { ...q, options };
      });
      return { ...state, quiz: { ...quiz, questions } };
    }

    case 'TOGGLE_CORRECT': {
      const questions = quiz.questions.map((q, i) => {
        if (i !== action.index) return q;
        const has = q.correctAnswers.includes(action.optionIndex);
        let correctAnswers;
        if (has) {
          correctAnswers = q.correctAnswers.filter((x) => x !== action.optionIndex);
        } else if (q.allowMultiple) {
          correctAnswers = [...q.correctAnswers, action.optionIndex];
        } else {
          correctAnswers = [action.optionIndex];
        }
        return { ...q, correctAnswers };
      });
      return { ...state, quiz: { ...quiz, questions } };
    }

    default:
      return state;
  }
}

export function useQuizEditorState() {
  return useReducer(reducer, undefined, newQuizState);
}
