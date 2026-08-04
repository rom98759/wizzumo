import { useHostGame } from './hooks/useHostGame.js';
import SetupScreen from './screens/SetupScreen.jsx';
import LobbyScreen from './screens/LobbyScreen.jsx';
import ContentScreen from './screens/ContentScreen.jsx';
import ReadingScreen from './screens/ReadingScreen.jsx';
import QuestionScreen from './screens/QuestionScreen.jsx';
import RevealScreen from './screens/RevealScreen.jsx';
import RankingScreen from './screens/RankingScreen.jsx';
import PollResultsScreen from './screens/PollResultsScreen.jsx';
import EndScreen from './screens/EndScreen.jsx';

export default function App() {
  const game = useHostGame();

  if (!game.bootstrapped) return null;

  switch (game.screen) {
    case 'lobby':
      return <LobbyScreen roomCode={game.roomCode} lobby={game.lobby} players={game.players} onStartGame={game.startGame} />;
    case 'content':
      return <ContentScreen content={game.content} onNext={game.nextQuestion} />;
    case 'reading':
      return <ReadingScreen reading={game.reading} />;
    case 'question':
      return (
        <QuestionScreen
          reading={game.reading}
          question={game.question}
          answerProgress={game.answerProgress}
          onSkipTimer={game.skipTimer}
        />
      );
    case 'reveal':
      return <RevealScreen reveal={game.reveal} onNext={game.goToRanking} />;
    case 'ranking':
      return <RankingScreen reveal={game.reveal} onNext={game.nextQuestion} />;
    case 'poll':
      return <PollResultsScreen poll={game.poll} onNext={game.nextQuestion} />;
    case 'end':
      return <EndScreen end={game.end} />;
    case 'setup':
    default:
      return <SetupScreen error={game.setupError} onCreateRoom={game.createRoom} />;
  }
}
