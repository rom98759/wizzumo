import { usePlayerGame } from './hooks/usePlayerGame.js';
import JoinScreen from './screens/JoinScreen.jsx';
import WaitingScreen from './screens/WaitingScreen.jsx';
import ContentScreen from './screens/ContentScreen.jsx';
import ReadingScreen from './screens/ReadingScreen.jsx';
import QuestionScreen from './screens/QuestionScreen.jsx';
import RevealScreen from './screens/RevealScreen.jsx';
import PollThanksScreen from './screens/PollThanksScreen.jsx';
import EndScreen from './screens/EndScreen.jsx';

export default function App() {
  const game = usePlayerGame();

  if (!game.bootstrapped) return null;

  switch (game.screen) {
    case 'waiting':
      return <WaitingScreen title={game.waitingTitle} />;
    case 'content':
      return <ContentScreen content={game.content} />;
    case 'reading':
      return <ReadingScreen reading={game.reading} />;
    case 'question':
      return (
        <QuestionScreen
          key={game.questionSeq}
          reading={game.reading}
          question={game.question}
          onSubmit={game.submitAnswer}
        />
      );
    case 'reveal':
      return <RevealScreen reveal={game.reveal} myId={game.myId} />;
    case 'pollThanks':
      return <PollThanksScreen />;
    case 'end':
      return <EndScreen end={game.end} myId={game.myId} />;
    case 'join':
    default:
      return <JoinScreen error={game.joinError} onJoin={game.join} />;
  }
}
