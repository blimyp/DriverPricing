import { useState } from 'react'

import '../../drivers/components/drivers_form.css'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function CustomerForm({ customer, onSubmit, onCancel }) {
    const isEdit = Boolean(customer)

    const [name, setName] = useState(customer?.name || '')
    const [phone, setPhone] = useState(customer?.phone || '')
    const [email, setEmail] = useState(customer?.email || '')

    const [sending, setSending] = useState(false)
    const [error, setError] = useState('')

    const handleSubmit = async (event) => {
        event.preventDefault()

        if (!name.trim()) {
            setError('יש להזין שם לקוח')
            return
        }

        if (email.trim() && !EMAIL_PATTERN.test(email.trim())) {
            setError('כתובת המייל אינה תקינה')
            return
        }

        try {
            setSending(true)
            setError('')

            await onSubmit({ name, phone, email })
        } catch (error) {
            console.error('Error saving customer:', error)

            setError(error.message || 'לא הצלחנו לשמור את הלקוח')
            setSending(false)
        }
    }

    return (
        <div className="drivers-form-popup" dir="rtl">
            <div className="drivers-form-header">
                <h2 id="customer-form-title">
                    {isEdit ? 'עריכת לקוח' : 'הוספת לקוח'}
                </h2>
            </div>

            {error && (
                <div className="drivers-form-error">
                    {error}
                </div>
            )}

            <form className="drivers-form" onSubmit={handleSubmit}>
                <div className="drivers-form-field">
                    <label htmlFor="customer-name">
                        שם הלקוח
                    </label>

                    <input
                        className="form-control"
                        id="customer-name"
                        type="text"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        disabled={sending}
                    />
                </div>

                <div className="drivers-form-field">
                    <label htmlFor="customer-phone">
                        טלפון
                    </label>

                    <input
                        className="form-control"
                        id="customer-phone"
                        type="tel"
                        dir="ltr"
                        style={{ textAlign: 'right' }}
                        value={phone}
                        onChange={(event) => setPhone(event.target.value)}
                        placeholder="050-0000000"
                        disabled={sending}
                    />
                </div>

                <div className="drivers-form-field">
                    <label htmlFor="customer-email">
                        מייל
                    </label>

                    <input
                        className="form-control"
                        id="customer-email"
                        type="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        placeholder="customer@example.com"
                        disabled={sending}
                    />
                </div>

                <div className="drivers-form-actions">
                    <button
                        type="button"
                        className="drivers-form-cancel"
                        onClick={onCancel}
                        disabled={sending}
                    >
                        ביטול
                    </button>

                    <button
                        type="submit"
                        className="drivers-form-submit"
                        disabled={sending}
                    >
                        {sending
                            ? 'שומר...'
                            : isEdit
                                ? 'שמירה'
                                : 'הוספת לקוח'}
                    </button>
                </div>
            </form>
        </div>
    )
}

export default CustomerForm
