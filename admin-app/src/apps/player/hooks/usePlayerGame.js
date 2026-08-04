import { useEffect, useRef, useState } from 'react';
import { createSocket } from '../../../shared/utils/socket.js';
import { saveSession, loadSession, clearSession } from '../../../shared/utils/socketSession.js';

// Portage 1:1 de la state machine de player.js, pilotée par les mêmes events
// socket.io (aucun changement de contrat ici, voir server/server.js). La
// reconnexion réutilise ces mêmes handlers : le serveur rejoue le dernier
// événement de jeu diffusé, pas besoin de logique de resync dédiée ici.
export function usePlayerGame() {
  const socketRef = useRef(null);
  const [myId, setMyId] = useState(null);
  const [bootstrapped, setBootstrapped] = useState(false);
  const [screen, setScreen] = useState('join');
  const [roomCode, setRoomCode] = useState(null);
  const [joinError, setJoinError] = useState('');
  const [waitingTitle, setWaitingTitle] = useState('');
  const [content, setContent] = useState(null);
  const [reading, setReading] = useState(null);
  const [question, setQuestion] = useState(null);
  const [questionSeq, setQuestionSeq] = useState(0);
  const [reveal, setReveal] = useState(null);
  const [end, setEnd] = useState(null);

  useEffect(() => {
    const socket = createSocket();
    socketRef.current = socket;

    socket.on('game:content', (c) => {
      setContent(c);
      setScreen('content');
    });

    socket.on('game:questionPreview', (q) => {
      setReading(q);
      setScreen('reading');
    });

    socket.on('game:answersOpen', (q) => {
      setQuestion(q);
      setQuestionSeq((n) => n + 1);
      setScreen('question');
    });

    socket.on('game:reveal', (payload) => {
      setReveal(payload);
      setScreen('reveal');
    });

    socket.on('game:pollResults', () => setScreen('pollThanks'));

    socket.on('game:end', (payload) => {
      setEnd(payload);
      setScreen('end');
    });

    socket.on('game:hostLeft', () => {
      clearSession('player');
      alert("L'hôte a quitté la partie.");
      window.location.reload();
    });

    socket.on('connect', () => {
      const session = loadSession('player');
      if (!session) {
        setBootstrapped(true);
        return;
      }
      socket.emit('player:rejoin', session, (res) => {
        if (res.error) {
          clearSession('player');
          setBootstrapped(true);
          return;
        }
        setMyId(session.playerId);
        setRoomCode(session.code);
        setWaitingTitle(res.title);
        setScreen('waiting');
        setBootstrapped(true);
      });
    });

    return () => socket.disconnect();
  }, []);

  function join(code, name, avatar) {
    setJoinError('');
    socketRef.current.emit('player:join', { code, name, avatar }, (res) => {
      if (res.error) {
        setJoinError(res.error);
        return;
      }
      saveSession('player', { code, playerId: res.playerId, playerToken: res.playerToken });
      setMyId(res.playerId);
      setRoomCode(code);
      setWaitingTitle(res.title);
      setScreen('waiting');
    });
  }

  function submitAnswer(selected) {
    socketRef.current.emit('player:answer', { code: roomCode, selected });
  }

  return {
    myId,
    bootstrapped,
    screen,
    joinError,
    waitingTitle,
    content,
    reading,
    question,
    questionSeq,
    reveal,
    end,
    join,
    submitAnswer
  };
}
