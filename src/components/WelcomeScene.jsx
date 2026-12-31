export default function WelcomeScene({ visitorName }) {
  return (
    <div className="fn-scene-center">
      <h1 className="fn-welcome-title">
        Light Up <span className="gold-text">the Sky</span>
      </h1>
      <p className="fn-welcome-sub">Every little spark makes a celebration.</p>
      <p className="fn-welcome-name">
        Happy New Year, <em>{visitorName}</em>!
      </p>
      <p className="fn-tap-whisper">Tap anywhere to launch fireworks</p>
    </div>
  );
}
