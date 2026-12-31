import { lazy } from "react";
/* Import Dependencies */
import { Route } from "react-router-dom";

/* Import Components */
const TaxonomicForm = lazy(() => import('components/general/FormComponents/TaxonomicForm'));
const TaxonomicExpert = lazy(() => import('./TaxonomicExpert'));


/* Routes associated with the Expertise page */
const routes = [
    <Route key="taxonomicExpert" path="/te/:prefix/:suffix" element={<TaxonomicExpert />} />,
    <Route key="TaxonomicForm" path="/te/registerYourExpertise" element={<TaxonomicForm />} />
];

export default routes;