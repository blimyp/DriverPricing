import { Mail, Pencil, Phone, Trash2 } from 'lucide-react'

const SOURCE_LABELS = {
    manual: 'הוזן ידנית',
    import: 'מקובץ YIT',
}

// במסך רחב: כל הפרטים בשורה אחת, ועוברים לשורה הבאה רק כשאין מקום.
// במסך צר: הפרטים בטור אחד, ובצד השני המקור ומתחתיו הכפתורים.
function CustomerItem({ customer, onEdit, onDelete }) {
    return (
        <article className="customer-item">
            <div className="customer-item-details">
                <h3 className="customer-item-name">{customer.name}</h3>

                {customer.phone && (
                    <span className="customer-item-detail">
                        <Phone size={13} strokeWidth={2} aria-hidden="true" />
                        <a href={`tel:${customer.phone}`} dir="ltr">
                            {customer.phone}
                        </a>
                    </span>
                )}

                {customer.email && (
                    <span className="customer-item-detail">
                        <Mail size={13} strokeWidth={2} aria-hidden="true" />
                        <a href={`mailto:${customer.email}`}>
                            {customer.email}
                        </a>
                    </span>
                )}

                {!customer.phone && !customer.email && (
                    <span className="customer-item-detail">
                        אין פרטי קשר
                    </span>
                )}
            </div>

            <div className="customer-item-end">
                <span
                    className={`customer-source customer-source-${customer.source}`}
                >
                    {SOURCE_LABELS[customer.source] || customer.source}
                </span>

                <div className="customer-item-buttons">
                    <button
                        type="button"
                        className="driver-edit-button"
                        onClick={onEdit}
                        aria-label={`עריכת הלקוח ${customer.name}`}
                        data-tooltip="עריכת לקוח"
                    >
                        <Pencil size={14} strokeWidth={2} />
                    </button>

                    <button
                        type="button"
                        className="driver-edit-button driver-delete-button"
                        onClick={onDelete}
                        aria-label={`מחיקת הלקוח ${customer.name}`}
                        data-tooltip="מחיקת לקוח"
                    >
                        <Trash2 size={14} strokeWidth={2} />
                    </button>
                </div>
            </div>
        </article>
    )
}

export default CustomerItem
