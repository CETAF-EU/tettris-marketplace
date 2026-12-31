/* Import Dependencies */
import { Suspense } from 'react';
import { BrowserRouter as Router, Routes } from 'react-router-dom';
import 'bootstrap-icons/font/bootstrap-icons.css';

/* Import Routes */
import AppRoutes from 'app/Routes';

/* Import Styles */
import './App.css';


/**
 * Function to render the application body and its routes
 * @returns JSX component
 */
const App = () => {
  return (
    <div className="h-100 w-100">
      <Router>
        <Suspense fallback={<div className="d-flex justify-content-center align-items-center h-100" role="status">Loading Marketplace…</div>}>
          <Routes>{AppRoutes}</Routes>
        </Suspense>
      </Router>
    </div>
  );
};

export default App;
