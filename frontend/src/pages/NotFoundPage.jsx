import { Link } from 'react-router-dom';

// Any address the app does not know. The server answers these with "not found" as well.
function NotFoundPage() {
  return (
    <div className="not-found-page">
      <h1>Page not found</h1>
      <p>There&rsquo;s nothing at this address.</p>
      <p><Link to="/">Go to the home page</Link></p>
    </div>
  );
}

export default NotFoundPage;
