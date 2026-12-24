import { Container, Row, Col } from 'react-bootstrap';
import EUFundedLogo from 'webroot/img/euFundedLogo.png';
import styles from './footer.module.scss';

const Footer = () => {
    const currentYear = new Date().getFullYear();
    const apiDocs = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '') + '/docs';
    const links = <><a href="/staff">CETAF moderation panel</a>
        <a href="/support">Support</a>
        <a href={apiDocs}>API Docs</a>
        <a href="/policy">Privacy policy</a></>;

    return <Container fluid>
        <Row className="bgc-dark py-2 px-2 px-lg-0">
            <Col lg={{ span: 10, offset: 1 }}>
                <div className="d-flex d-lg-none flex-column gap-2 fs-5 tc-white fw-lightBold">
                    <div className="d-flex justify-content-between align-items-center gap-2">
                        <p>TETTRIs Grant Agreement 101081903</p>
                        <p className="text-nowrap">{`CETAF ${currentYear}`}</p>
                    </div>
                    <img src={EUFundedLogo} alt="Funded by EU logo" className={`${styles.EUFundedLogo} align-self-start`} />
                    <nav aria-label="Footer navigation" className={styles.footerLinks}>{links}</nav>
                </div>
                <div className="d-none d-lg-flex flex-wrap gap-3 align-items-center fs-5 tc-white fw-lightBold">
                    <img src={EUFundedLogo} alt="Funded by EU logo" className={styles.EUFundedLogo} />
                    <p className="me-auto">TETTRIs Grant Agreement 101081903</p>
                    <nav aria-label="Footer navigation" className={styles.footerLinks}>{links}<span>{`CETAF ${currentYear}`}</span></nav>
                </div>
            </Col>
        </Row>
    </Container>;
};

export default Footer;
