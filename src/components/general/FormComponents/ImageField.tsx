import classNames from 'classnames';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useField, useFormikContext } from "formik";
import jp from 'jsonpath';
import { faTrashCan } from '@fortawesome/free-solid-svg-icons';

/* Types */
import { FormField, Dict } from "app/Types";
import FormFieldTitle from './FormFieldTitle';
import { useEffect, useState } from 'react';
import axios from 'axios';
import { getStoredAuthToken } from 'api/auth/session';
import { Col } from 'react-bootstrap';

type Props = {
    field: FormField;
    values: Dict;
};

const MAX_SIZE = 2 * 1024 * 1024; // 2 MB

const ImageField = ({ field, values }: Props) => {
    const { setFieldValue } = useFormikContext();
    const [collectionEnabled, setCollectionEnabled] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [formikField] = useField(field.jsonPath.replace('$', ''));

    const fieldValue = jp.value(values, field.jsonPath);
    const isRequiredAndEmpty = field.required && (!fieldValue || typeof fieldValue !== 'string');
    const currentImageSrc = typeof fieldValue === 'string' && fieldValue.trim() !== '' ? fieldValue : null;

    useEffect(() => {
        const controller = new AbortController();
        axios.get(import.meta.env.VITE_API_URL + '/privacy/features', {
            signal: controller.signal,
            headers: { 'x-marketplace-token': import.meta.env.VITE_MARKETPLACE_API_TOKEN },
        }).then(response => { if (!controller.signal.aborted) setCollectionEnabled(response.data.profile_photo_collection === true); })
        .catch(() => { /* Keep new collection disabled on failure. */ });
        return () => controller.abort();
    }, []);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    useEffect(() => {
        setPreviewUrl(null);
        if (!currentImageSrc) return;
        // Never send the bearer token to a user-supplied host. Only this
        // application's own upload endpoint can receive authenticated previews.
        const api = new URL(import.meta.env.VITE_API_URL || '/', globalThis.location.origin);
        let image: URL;
        try { image = new URL(currentImageSrc, globalThis.location.origin); }
        catch { return; }
        const expectedPath = api.pathname.replace(/\/$/, '') + '/uploads/files/';
        if (image.origin !== api.origin || !image.pathname.startsWith(expectedPath)) {
            setPreviewUrl(currentImageSrc);
            return;
        }
        const token = getStoredAuthToken();
        const controller = new AbortController();
        let blobUrl: string | undefined;
        axios.get(image.href, {
            responseType: 'blob',
            signal: controller.signal,
            headers: token ? { Authorization: 'Bearer ' + token } : undefined,
        }).then(response => {
            if (controller.signal.aborted) return;
            blobUrl = URL.createObjectURL(response.data);
            setPreviewUrl(blobUrl);
        }).catch(() => { /* Keep the remove/replace controls available. */ });
        return () => {
            controller.abort();
            if (blobUrl) URL.revokeObjectURL(blobUrl);
        };
    }, [currentImageSrc]);

    const formFieldClass = classNames({
        'b-error': isRequiredAndEmpty || error,
    });

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.currentTarget.files?.[0];
        if (file) {
            if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
                setError('Choose a PNG, JPEG or WebP image.');
                return;
            }
            if (file.size > MAX_SIZE) {
                setError('File size exceeds 2 MB');
                return;
            }
            setError(null); // Clear previous error
            const reader = new FileReader();
            reader.onloadend = () => {
                setFieldValue(formikField.name, reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleRemoveImage = () => {
        setFieldValue(formikField.name, '');
        setError(null);
    };

    return (
        <div>
            <FormFieldTitle field={field} values={values} />
            {currentImageSrc && (
                <div className="mt-2 mb-2">
                    {previewUrl ? <img
                        src={previewUrl}
                        alt="Current profile"
                        style={{ maxWidth: '12rem', maxHeight: '12rem', objectFit: 'contain' }}
                    /> : <p className="fs-5">Profile picture saved. Preview is unavailable; you can remove it.</p>}
                    <div className="mt-2">
                        <button
                            type="button"
                            className="btn btn-link p-0"
                            onClick={handleRemoveImage}
                            aria-label="Remove image"
                        >
                            <FontAwesomeIcon icon={faTrashCan} size="lg" />
                        </button>
                    </div>
                </div>
            )}
            {collectionEnabled ? <input
                name={formikField.name}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className={`${formFieldClass} w-100 mt-1 py-1 px-2 br-corner`}
                onChange={handleFileChange}
            /> : <p className="mt-2 text-muted">New profile photo collection is paused during the prototype. You can remove an existing photo.</p>}

            {(isRequiredAndEmpty || error) && (
                <Col className="d-flex align-items-center">
                    <p className="fs-5 fs-lg-4 tc-error mb-0">
                        {error ?? "This field is required"}
                    </p>
                </Col>
            )}
        </div>
    );
};

export default ImageField;