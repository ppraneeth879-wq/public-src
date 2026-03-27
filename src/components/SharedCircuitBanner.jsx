import { Icon } from './icons';

export default function SharedCircuitBanner({
    title,
    createdAt,
    onDuplicate,
    onDismiss,
}) {
    const createdText = createdAt ? new Date(createdAt).toLocaleString() : null;

    return (
        <div className="shared-circuit-banner" role="status" aria-live="polite">
            <div className="shared-circuit-banner-meta">
                <span className="shared-circuit-banner-chip">
                    <Icon name="send" size={12} />
                    Shared Circuit
                </span>
                <span className="shared-circuit-banner-title">{title || 'Shared circuit'}</span>
                {createdText ? <span className="shared-circuit-banner-time">Created {createdText}</span> : null}
            </div>

            <div className="shared-circuit-banner-actions">
                <button type="button" className="shared-circuit-btn shared-circuit-btn--primary" onClick={onDuplicate}>
                    Duplicate to Edit
                </button>
                <button type="button" className="shared-circuit-btn" onClick={onDismiss}>
                    Continue Read-only
                </button>
            </div>
        </div>
    );
}
