import type { Challenge } from '../types';

interface Props {
  challenge: Challenge;
  todayMinutes: number;
  onGoal: (minutes: number) => void;
  onAccept: () => void;
  onGiveUp: () => void;
  onShowReward: () => void;
}

export default function ChallengePanel({ challenge, todayMinutes, onGoal, onAccept, onGiveUp, onShowReward }: Props) {
  const goal = challenge.goalMinutes;
  const progress = goal > 0 ? Math.min(1, todayMinutes / goal) : 0;

  return (
    <section className="panel">
      <h2>Dagelijkse challenge</h2>
      {!challenge.accepted ? (
        <div className="challenge-accept">
          <p>Doel voor vandaag (uren/minuten):</p>
          <div className="num-row">
            <input
              className="input slim"
              type="number"
              min={0}
              max={23}
              value={Math.floor(goal / 60)}
              onChange={(e) => onGoal(Number(e.target.value) * 60 + (goal % 60))}
              aria-label="Uren doel"
            />
            <input
              className="input slim"
              type="number"
              min={0}
              max={59}
              value={goal % 60}
              onChange={(e) => onGoal(Math.floor(goal / 60) * 60 + Number(e.target.value))}
              aria-label="Minuten doel"
            />
          </div>
          <button className="btn primary" onClick={onAccept} disabled={goal <= 0}>
            Challenge aannemen
          </button>
        </div>
      ) : challenge.completed ? (
        <div className="challenge-done">
          <p>Challenge vandaag gehaald: {todayMinutes} van {goal} minuten gefocust.</p>
          <button className="btn primary" onClick={onShowReward}>Bekijk beloning</button>
        </div>
      ) : (
        <div className="challenge-live">
          <div className="challenge-progress" role="progressbar" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={todayMinutes}>
            <div className="challenge-bar" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <p>{todayMinutes} van {goal} minuten gefocust</p>
          <button className="btn ghost" onClick={onGiveUp}>Opgeven</button>
        </div>
      )}
    </section>
  );
}
