import type { Challenge } from '../types';
import { useT } from '../lib/lang';

interface Props {
  challenge: Challenge;
  todayMinutes: number;
  onGoal: (minutes: number) => void;
  onAccept: () => void;
  onGiveUp: () => void;
  onShowReward: () => void;
}

export default function ChallengePanel({ challenge, todayMinutes, onGoal, onAccept, onGiveUp, onShowReward }: Props) {
  const t = useT();
  const goal = challenge.goalMinutes;
  const progress = goal > 0 ? Math.min(1, todayMinutes / goal) : 0;

  return (
    <section className="panel">
      <h2>{t('challengeTitle')}</h2>
      {!challenge.accepted ? (
        <div className="challenge-accept">
          <p>{t('challengeGoalIntro')}</p>
          <div className="num-row">
            <input
              className="input slim"
              type="number"
              min={0}
              max={23}
              value={Math.floor(goal / 60)}
              onChange={(e) => onGoal(Number(e.target.value) * 60 + (goal % 60))}
              aria-label={t('challengeGoalIntro')}
            />
            <input
              className="input slim"
              type="number"
              min={0}
              max={59}
              value={goal % 60}
              onChange={(e) => onGoal(Math.floor(goal / 60) * 60 + Number(e.target.value))}
              aria-label={t('challengeGoalIntro')}
            />
          </div>
          <button className="btn primary" onClick={onAccept} disabled={goal <= 0}>
            {t('challengeAccept')}
          </button>
        </div>
      ) : challenge.completed ? (
        <div className="challenge-done">
          <p>
            {t('challengeDone')} {todayMinutes} {t('challengeOf')} {goal} {t('challengeMinutesFocused')}.
          </p>
          <button className="btn primary" onClick={onShowReward}>{t('challengeShowReward')}</button>
        </div>
      ) : (
        <div className="challenge-live">
          <div
            className="challenge-progress"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={goal}
            aria-valuenow={todayMinutes}
          >
            <div className="challenge-bar" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <p>
            {todayMinutes} {t('challengeOf')} {goal} {t('challengeMinutesFocused')}
          </p>
          <button className="btn ghost" onClick={onGiveUp}>{t('challengeGiveUp')}</button>
        </div>
      )}
    </section>
  );
}
