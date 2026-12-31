export default function SparkProgressDots({ count = 0, total = 5 }) {
  const clamped = Math.min(Math.max(count, 0), total);
  const allFilled = clamped >= total;

  return (
    <div
      className={`spark-progress ${allFilled ? 'is-complete' : ''}`}
      role="progressbar"
      aria-label="Surprise unlock progress"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={clamped}
    >
      <div className="spark-progress-dots" aria-hidden="true">
        {Array.from({ length: total }, (_, idx) => {
          const isFilled = idx < clamped;
          const isNext = idx === clamped && !allFilled;
          return (
            <span
              key={idx}
              className={`spark-progress-dot ${isFilled ? 'is-filled' : ''} ${isNext ? 'is-next' : ''}`}
            />
          );
        })}
      </div>
    </div>
  );
}
