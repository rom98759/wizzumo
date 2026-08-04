import { useEffect, useRef, useState } from 'react';
import { createSocket } from '../../../shared/utils/socket.js';
import { saveSession, loadSession, clearSession } from '../../../shared/utils/socketSession.js';

// Portage 1:1 de la state machine de host.js : un écran courant + les données
// associées, entièrement pilotés par les events socket.io existants (aucun
// changement de contrat ici, voir server/server.js). La reconnexion (rejoin
// au montage si une session existe) réutilise ces mêmes handlers : le serveur
// rejoue le dernier événement de jeu diffusé, pas besoin de logique dédiée.
export function useHostGame() {
  const socketRef = useRef(null);
  const playersCountRef = useRef(0);

  const [bootstrapped, setBootstrapped] = useState(false);
  const [screen, setScreen] = useState('setup');
  const [roomCode, setRoomCode] = useState(null);
  const [setupError, setSetupError] = useState('');
  const [lobby, setLobby] = useState(null);
  const [players, setPlayers] = useState([]);
  const [content, setContent] = useState(null);
  const [reading, setReading] = useState(null);
  const [question, setQuestion] = useState(null);
  const [answerProgress, setAnswerProgress] = useState({ count: 0, total: 0 });
  const [reveal, setReveal] = useState(null);
  const [poll, setPoll] = useState(null);
  const [end, setEnd] = useState(null);

  useEffect(() => {
    playersCountRef.current = players.length;
  }, [players]);

  useEffect(() => {
    const socket = createSocket();
    socketRef.current = socket;

    socket.on('host:playersUpdate', (list) => setPlayers(list));
    socket.on('host:answerReceived', (progress) => setAnswerProgress(progress));

    socket.on('game:content', (c) => {
      setContent(c);
      setScreen('content');
    });

    socket.on('game:questionPreview', (q) => {
      setReading(q);
      setScreen('reading');
    });

    socket.on('game:answersOpen', (q) => {
      // `answeredCount`/`activeTotal` ne sont posés que lors d'un rejoin en
      // pleine question (cf. replayLastBroadcast côté serveur) : sinon c'est
      // un vrai lancement de question, le compteur repart bien de 0.
      setAnswerProgress({
        count: q.answeredCount ?? 0,
        total: q.activeTotal ?? playersCountRef.current
      });
      setQuestion(q);
      setScreen('question');
    });

    socket.on('game:reveal', (payload) => {
      setReveal(payload);
      setScreen('reveal');
    });

    socket.on('game:pollResults', (payload) => {
      setPoll(payload);
      setScreen('poll');
    });

    socket.on('game:end', (payload) => {
      setEnd(payload);
      setScreen('end');
    });

    socket.on('connect', () => {
      const session = loadSession('host');
      if (!session) {
        setBootstrapped(true);
        return;
      }
      socket.emit('host:rejoin', session, (res) => {
        if (res.error) {
          clearSession('host');
          setBootstrapped(true);
          return;
        }
        setRoomCode(session.code);
        setLobby({
          title: res.title,
          theme: res.theme,
          shuffleQuestions: res.shuffleQuestions,
          joinUrl: res.joinUrl,
          qrDataUrl: null
        });
        setScreen('lobby');
        setBootstrapped(true);
      });
    });

    return () => socket.disconnect();
  }, []);

  function createRoom(quizId) {
    setSetupError('');
    socketRef.current.emit('host:createRoom', { quizId }, (res) => {
      if (res.error) {
        setSetupError(res.error);
        return;
      }
      saveSession('host', { code: res.code, hostId: res.hostId, hostToken: res.hostToken });
      setRoomCode(res.code);
      setLobby({
        title: res.title,
        theme: res.theme,
        shuffleQuestions: res.shuffleQuestions,
        joinUrl: res.joinUrl,
        qrDataUrl: res.qrDataUrl
      });
      setScreen('lobby');
    });
  }

  function startGame(shuffleQuestions) {
    socketRef.current.emit('host:startGame', { code: roomCode, shuffleQuestions });
  }

  // Classement intermédiaire animé : purement local (pas d'event socket dédié,
  // les données de reveal.leaderboard suffisent), affiché entre le reveal et
  // le passage effectif à la question suivante.
  function goToRanking() {
    setScreen('ranking');
  }

  function nextQuestion() {
    socketRef.current.emit('host:nextQuestion', { code: roomCode });
  }

  function skipTimer() {
    socketRef.current.emit('host:skipTimer', { code: roomCode });
  }

  return {
    bootstrapped,
    screen,
    roomCode,
    setupError,
    lobby,
    players,
    content,
    reading,
    question,
    answerProgress,
    reveal,
    poll,
    end,
    createRoom,
    startGame,
    goToRanking,
    nextQuestion,
    skipTimer
  };
}
