import { lazy } from "react";
/* Import Dependencies */
import { Route } from "react-router-dom";

/* Import Components */
const Home = lazy(() => import('./Home'));
const ReferenceCollection = lazy(() => import('components/referenceCollection/ReferenceCollection'));


/* Routes associated with the Home page */
const routes = [
    <Route key="home" path="/" element={<Home />} />,
    <Route key="Collection" path="/referenceCollection" element={<ReferenceCollection />} />,
];

export default routes;