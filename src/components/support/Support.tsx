import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Col, Container, Row } from 'react-bootstrap';

import { useFetch } from 'app/Hooks';
import Header from 'components/general/header/Header';
import Footer from 'components/general/footer/Footer';
import { Spinner } from 'components/general/CustomComponents';
import { SUPPORT_EMAIL, SUPPORT_TICKET_LINK } from './supportContact';

const Support = () => {
    const fetch = useFetch();
    const [errorMessage] = useState<string | undefined>();
    const [displaySpinner, setDisplaySpinner] = useState<boolean>(false);
    
    // Spinner timeout
    useEffect(() => {
        const timer = setTimeout(() => {
            if (fetch.loading) setDisplaySpinner(true);
        }, 1500);
        return () => clearTimeout(timer);
    }, [fetch.loading]);

    return (
        <div className="h-100 d-flex flex-column">
            <Header />
            <Container fluid className="flex-grow-1 overflow-auto">
                <Row className="h-100">
                    <Col lg={{ span: 10, offset: 1 }} className="h-100 d-flex flex-column pt-3 pt-lg-5 px-4 px-lg-3">
                        {(fetch.loading && displaySpinner) &&
                            <Row className="flex-grow-1">
                                <Col className="d-flex justify-content-center align-items-center">
                                    <div className="text-center">
                                        <p className="fs-2 fw-lightBold pb-2">Loading the support page</p>
                                        <Spinner />
                                    </div>
                                </Col>
                            </Row>
                        }
                        {!fetch.loading && !errorMessage &&
                            <Col>
                                <Row className="mt-3 mb-4">
                                    <Col lg={{ span: 10, offset: 1 }} className="p-4 bg-light rounded shadow-sm">
                                        <h3 className="fw-bold mb-4">About the Taxonomic Marketplace</h3>
                                        <p>
                                            The Taxonomic Marketplace is part of the TETTRIs Work Package 3 initiative, aiming to create a unified platform for accessing both 
                                            taxonomic services and expertise. It is designed to connect users—such as researchers, institutions, and citizen scientists—with 
                                            taxonomists and analytical tools to support specimen identification, classification, and broader scientific collaboration.
                                        </p>
                                        <p>
                                            The Marketplace is a catalogue of taxonomic services and expert profiles, bringing both resources together in one place.
                                        </p>

                                        <h4 className="fw-bold mt-4 mb-3">Catalogue and review</h4>
                                        <p>Both expert profiles and taxonomic services are available in the catalogue. CETAF reviews submissions before publication. The Marketplace connects visitors with relevant expertise and services; it is not a transaction or booking platform.</p>

                                        <h4 className="fw-bold mt-4 mb-3">How to Use the Marketplace</h4>
                                        <div className="d-flex flex-column gap-3">
                                            <p>Search the catalogue for taxonomic services and published expert profiles. Use the filters to narrow your results, open a listing to view details, and use the provided contact mechanism for experts or the service's own contact information.</p>
                                            <p>To register your expertise, sign in with ORCID or a verified email, complete the expert form, accept the privacy notice and submit for CETAF review. Returning experts can sign in to update their profile. To suggest a service, use the service registration form. Reference collection requests are handled by the support desk.</p>
                                            <p>Publication follows CETAF moderation. The Marketplace does not manage project requests, proposals, payments or delivery of results.</p>
                                        </div>
                                        <h4 className="fw-bold mt-4 mb-3">Frequently asked questions</h4>
                                        {[
                                            ['Who can register as an expert?', 'Taxonomic experts, including independent experts without an institutional affiliation, can register their expertise for CETAF review.'],
                                            ['Do I need an ORCID account?', 'You can sign in with ORCID or verify an email address. Your verified identity is used to locate your profile when you return.'],
                                            ['When will my profile or service appear?', 'CETAF reviews proposed submissions before publication. Pending and rejected submissions are not available in the public catalogue.'],
                                            ['How can I change my information?', 'Return to the expert registration form and sign in using the same verified identity. Changes to a profile are submitted for review.'],
                                            ['Can I withdraw or delete my profile?', 'Sign in to your existing expert profile to withdraw consent or request deletion. Withdrawal removes public visibility; CETAF reviews the erasure request.'],
                                            ['How can I provide EPIC certificates or diplomas?', 'After submitting your expert profile, sign in again to manage it. When private evidence uploads are enabled, you can add up to five PDF files (10 MB each) under Private certificate and diploma evidence. Only you and authorized CETAF staff can access them. Do not include personal documents in your public biography. If uploading is unavailable, contact CETAF support.'],
                                            ['Where can I learn about EPIC?', <>The <a href="https://epic-pollinators.com/about/" target="_blank" rel="noopener noreferrer">European Pollinator Identification Courses (EPIC)</a> provide training in bee, hoverfly and butterfly identification. Find learning materials at the Pollinator Academy: <a href="https://www.pollinatoracademy.eu/training/bee-learning" target="_blank" rel="noopener noreferrer">bees</a>, <a href="https://www.pollinatoracademy.eu/training/hoverfly-learning" target="_blank" rel="noopener noreferrer">hoverflies</a> and <a href="https://www.pollinatoracademy.eu/training/butterfly-learning" target="_blank" rel="noopener noreferrer">butterflies</a>. Consult the programme for its qualification requirements; uploading evidence to the Marketplace does not award a certificate.</>],
                                            ['Who can see my contact email?', 'Your expert contact email is not displayed on the public profile. Visitors can use the Marketplace contact form.'],
                                        ].map(([question, answer]) => <details className="border rounded p-3 mb-2" key={String(question)}><summary className="fw-semibold">{question}</summary><p className="mt-2 mb-0">{answer}</p></details>)}
                                        <Col className="d-flex flex-column align-items-center mt-5">
                                            <Row><Col><h2 className="fs-2 fw-lightBold">Support</h2></Col></Row>
                                            <Row className="mt-2"><Col><p>You can contact us at {SUPPORT_EMAIL} for any questions or issues you may have.</p></Col></Row>
                                            <Row className="mt-2">
                                                <Col>
                                                    <p>
                                                        Need further assistance? <a href={SUPPORT_TICKET_LINK} className="tc-tertiary">Create a support ticket by email</a>.
                                                    </p>
                                                </Col>
                                            </Row>
                                            <Row className="mt-2"><Col><p>Thank you for using the Taxonomic Marketplace!</p></Col></Row>
                                        </Col>
                                    </Col>
                                    
                                </Row>
                            </Col>
                        }
                        {errorMessage &&
                            <Row className="h-100">
                                <Col className="d-flex flex-column justify-content-center align-items-center">
                                    <Row><Col><p>An error occurred whilst searching for the support page</p></Col></Row>
                                    <Row className="mt-2"><Col><p>{errorMessage}</p></Col></Row>
                                    <Row className="mt-2">
                                        <Col>
                                            <p>Retry or go back to <Link to="/" className="tc-tertiary">home</Link></p>
                                        </Col>
                                    </Row>
                                </Col>
                            </Row>
                        }
                    </Col>
                </Row>
            </Container>
            <Footer />
        </div>
    );
};

export default Support;
