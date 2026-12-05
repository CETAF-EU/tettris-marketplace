import { Row, Col } from "react-bootstrap";
import { Capitalize } from "app/Utilities";
import { Author, Maintainer, Funder } from "app/Types";
import githubIcon from 'webroot/img/githubLogo.png';
import ORCIDIcon from 'webroot/img/ORCIDLogo.png';
import styles from '../taxonomicService.module.scss';

type Props = { name: string; objectsArray: Maintainer[] | Author[] | Funder[] };

export const identifierUrl = (value: unknown): string | null => {
    if (typeof value !== 'string') return null;
    const id = value.trim();
    if (/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/i.test(id)) return 'https://orcid.org/' + id.toUpperCase();
    try {
        const url = new URL(id);
        return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
    } catch { return null; }
};

const textValue = (value: unknown) => typeof value === 'string' ? value : '';
const Identifier = ({ id, label }: { id: unknown; label?: string }) => {
    const url = identifierUrl(id);
    const text = label || textValue(id);
    if (!text) return null;
    if (!url) return <p>{text}</p>;
    const hostname = new URL(url).hostname.toLowerCase();
    const icon = hostname === 'orcid.org' ? ORCIDIcon : hostname === 'github.com' ? githubIcon : null;
    return <a href={url} target="_blank" rel="noopener noreferrer">
        <Row>
            {icon && <Col xs="auto" className="pe-0"><img src={icon} alt="Identifier icon" className={styles.identifierLogo} /></Col>}
            <Col><p className="tc-primary-hover">{text}</p></Col>
        </Row>
    </a>;
};

const PersonAffiliation = ({ name, objectsArray }: Props) => (
    <div className="horizontalScroll d-flex">
        {objectsArray.map((item, index) => {
            if (!item || typeof item !== 'object') return null;
            const object = item as unknown as Record<string, unknown>;
            const person = textValue(object['@type']).toLowerCase() === 'schema:person';
            const identifiers = Array.isArray(object['schema:identifier']) ? object['schema:identifier'] : [object['schema:identifier']];
            const fullName = textValue(object['schema:name']);
            const affiliation = object['schema:affiliation'] as Record<string, unknown> | undefined;
            return <div key={index} className={`${index >= 1 ? 'ms-2' : ''} d-inline-block bgc-grey-light px-2 py-1`}>
                <p className="fs-5 fw-bold">{Capitalize(name.replace(/s$/, ''))} #{index + 1}</p>
                {fullName && <p className="fw-lightBold">{fullName}</p>}
                {identifiers.map((id, i) => <Identifier key={i} id={id} />)}
                {person && affiliation && <Identifier id={affiliation['schema:identifier']} label={textValue(affiliation['schema:name'])} />}
            </div>;
        })}
    </div>
);
export default PersonAffiliation;
