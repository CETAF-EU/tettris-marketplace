import { lazy } from "react";
/* Import Dependencies */
import { Route } from "react-router-dom";

/* Import Components */
const Search = lazy(() => import('./Search'));
const PollinatorCollections = lazy(() => import('../pollinatorCollections/PollinatorCollections'));


/* Routes associated with the Search page */
const routes = [
    <Route key="search" path="/search" element={<Search />} />,
    <Route key="pollinatorCollections" path="/pollinator-collections" element={<PollinatorCollections />} />
];

export default routes;
