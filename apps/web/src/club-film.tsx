import { useEffect, useState } from 'react';

const filmURL = '/assets/ampm-club/club-walkthrough.mp4';
const posterURL = '/assets/ampm-club/poster.jpg';

export function useClubFilmAvailable(enabled: boolean) {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    setAvailable(false);
    if (!enabled) return;
    const controller = new AbortController();
    // The film is optional: a missing or still-rendering asset must not create a broken action.
    void fetch(filmURL, { method: 'HEAD', cache: 'no-store', signal: controller.signal })
      .then(response => {
        if (!controller.signal.aborted) setAvailable(response.ok &&
          response.headers.get('content-type')?.split(';')[0] === 'video/mp4' &&
          Number(response.headers.get('content-length')) > 0);
      }).catch(() => {});
    return () => controller.abort();
  }, [enabled]);
  return enabled && available;
}

export function ClubFilm() {
  const [failed, setFailed] = useState(false);
  return <div className="source-detail club-film">
    <video controls playsInline preload="metadata" poster={posterURL} src={filmURL}
      aria-label="Club walkthrough" onError={() => setFailed(true)}
      style={{ width: '100%', aspectRatio: '16 / 9', objectFit: 'contain', background: '#000' }} />
    {failed && <p className="form-error" role="alert">The film could not be loaded. Close this window and try again.</p>}
    <details><summary>About this film</summary>
      <p className="muted">AI-generated concept film made with Higgsfield. It depicts a fictional night out, not footage recorded inside AMPM. The separate place view shows the real exterior through Google Street View.</p>
    </details>
  </div>;
}
