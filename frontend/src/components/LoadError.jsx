// The one "could not load" state for the Explore pages, so a busy moment looks the same wherever it lands:
// centred, one plain sentence, a Try again button. `children` adds a link or note under the button.
function LoadError({ message = 'This could not be loaded. The site may be busy, so please try again in a minute.', onRetry, children }) {
  return (
    <div className="load-error" role="alert">
      <p>{message}</p>
      <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry || (() => window.location.reload())}>Try again</button>
      {children}
    </div>
  );
}

export default LoadError;
