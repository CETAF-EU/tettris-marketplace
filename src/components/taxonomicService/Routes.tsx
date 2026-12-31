import { lazy } from "react";
/* Import Dependencies */
import { Route } from "react-router-dom";

/* Import Components */
const TaxonomicService = lazy(() => import('./TaxonomicService'));
const TaxonomicForm = lazy(() => import('components/general/FormComponents/TaxonomicForm'));


/* Routes associated with the Taxonomic Service page */
const routes = [
    <Route key="taxonomicService" path="/ts/:prefix/:suffix" element={<TaxonomicService />} />,
    <Route key="TaxonomicForm" path="/ts/suggestNewTaxonomicService" element={<TaxonomicForm />} />,
    <Route key="ReferenceCollectionForm" path="/rf/suggestNewReferenceCollection" element={<TaxonomicForm />} />
];

export default routes;