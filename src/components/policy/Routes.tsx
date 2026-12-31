import { lazy } from "react";
/* Import Dependencies */
import { Route } from "react-router-dom";

/* Import Components */
const Policy = lazy(() => import('./Policy'));

/* Routes associated with the policy page */
const routes = [
    <Route key="policy" path="/policy" element={<Policy />} />
];

export default routes;
