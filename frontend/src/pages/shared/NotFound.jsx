import React from 'react';
import { Link } from 'react-router-dom';

function NotFound() {
  return (
    <div className="not-found">
      <h1>404</h1>
      <p>The page you requested could not be found.</p>
      <Link to="/" className="btn btn-primary">Return home</Link>
    </div>
  );
}

export default NotFound;
