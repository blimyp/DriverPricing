import { useState } from 'react'
import { ArrowRightLeft } from 'lucide-react'

import { getPriceWithVat } from '../../../utils/driverBalance'

import './drivers_form.css'

function getTodayDate() {
    return new Date().toISOString().split('T')[0]
}

function toDateInputValue(value) {
    const date = new Date(value)

    if (!value || Number.isNaN(date.getTime())) {
        return getTodayDate()
    }

    return date.toISOString().split('T')[0]
}

function DriverTripForm({
    drivers,
    initialDriverId,
    lockDriver,
    trip = null,
    vatPercent,
    onSubmit,
    onCancel,
}) {
    const isEdit = Boolean(trip)

    const [driverId, setDriverId] = useState(
        trip?.user_id || initialDriverId || ''
    )
    const [tripDate, setTripDate] = useState(
        isEdit ? toDateInputValue(trip.created_at) : getTodayDate()
    )
    const [price, setPrice] = useState(
        isEdit ? String(trip.calculated_price ?? '') : ''
    )
    const [description, setDescription] = useState(
        trip?.description || ''
    )

    const [sending, setSending] =
        useState(false)

    const [error, setError] = useState('')

    // המחיר שהיה לפני הורדת המע״מ, כדי שלחיצה נוספת תחזיר אותו
    const [priceBeforeVatRemoval, setPriceBeforeVatRemoval] = useState(null)

    // המחיר שהוזן כולל מע״מ - מחשבים ממנו את המחיר לפני מע״מ
    const handleToggleVat = () => {
        if (priceBeforeVatRemoval !== null) {
            setPrice(priceBeforeVatRemoval)
            setPriceBeforeVatRemoval(null)
            return
        }

        const priceWithoutVat = Number(price) / (1 + vatPercent / 100)

        setPriceBeforeVatRemoval(price)
        setPrice(String(Math.round(priceWithoutVat * 100) / 100))
    }

    const vatToggleLabel = priceBeforeVatRemoval !== null
        ? 'החזר למחיר הקודם'
        : 'חשב מחיר ללא מע״מ'

    const handleSubmit = async (event) => {
        event.preventDefault()

        if (!driverId) {
            setError('יש לבחור נהג')
            return
        }

        if (!tripDate) {
            setError('יש לבחור תאריך לנסיעה')
            return
        }

        const numericPrice = Number(price)

        if (
            !Number.isFinite(numericPrice) ||
            numericPrice <= 0
        ) {
            setError('יש להזין מחיר תקין לנסיעה')
            return
        }

        try {
            setSending(true)
            setError('')

            await onSubmit({
                driverId,
                tripDate,
                price: numericPrice,
                description: description.trim(),
            })
        } catch (error) {
            console.error(
                'Error adding driver trip:',
                error
            )

            setError(
                error.message ||
                'לא הצלחנו לשמור את הנסיעה'
            )
        } finally {
            setSending(false)
        }
    }

    return (
        <div
            className="drivers-form-popup"
            dir="rtl"
        >
            <div className="drivers-form-header">
                <h2 id="driver-trip-form-title">
                    {isEdit ? 'עריכת נסיעה' : 'הוספת נסיעה'}
                </h2>

                <p>
                    {isEdit
                        ? 'עדכן את פרטי הנסיעה ושמור את השינויים'
                        : 'מלא את פרטי הנסיעה ושייך אותה לנהג הרלוונטי'}
                </p>
            </div>

            {error && (
                <div className="drivers-form-error">
                    {error}
                </div>
            )}

            <form
                className="drivers-form"
                onSubmit={handleSubmit}
            >
                <div className="drivers-form-field">
                    <label htmlFor="trip-driver">
                        נהג
                    </label>

                    <select
                        className="form-control"
                        id="trip-driver"
                        value={driverId}
                        onChange={(event) =>
                            setDriverId(
                                event.target.value
                            )
                        }
                        disabled={sending || lockDriver || isEdit}
                    >
                        <option value="">
                            בחרי נהג
                        </option>

                        {drivers.map((driver) => (
                            <option
                                key={driver.id}
                                value={driver.id}
                            >
                                {driver.full_name || driver.email}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="drivers-form-field">
                    <label htmlFor="trip-date">
                        תאריך הנסיעה
                    </label>

                    <input
                        className="form-control"
                        id="trip-date"
                        type="date"
                        value={tripDate}
                        onChange={(event) =>
                            setTripDate(
                                event.target.value
                            )
                        }
                        disabled={sending}
                    />
                </div>

                <div className="drivers-form-field">
                    <label htmlFor="trip-price">
                        מחיר הנסיעה (לפני מע״מ)
                    </label>

                    <div className="drivers-form-price-wrapper">
                        <input
                            className="form-control"
                            id="trip-price"
                            type="number"
                            min="0.01"
                            step="0.01"
                            inputMode="decimal"
                            placeholder="0.00"
                            value={price}
                            onChange={(event) => {
                                setPrice(event.target.value)
                                setPriceBeforeVatRemoval(null)
                            }}
                            disabled={sending}
                        />

                        <span>₪</span>

                        <button
                            type="button"
                            className="drivers-form-price-convert"
                            data-tooltip={vatToggleLabel}
                            aria-label={vatToggleLabel}
                            onClick={handleToggleVat}
                            disabled={sending || !(Number(price) > 0)}
                        >
                            <ArrowRightLeft size={15} />
                        </button>
                    </div>

                    {Number(price) > 0 && (
                        <p className="drivers-form-price-vat">
                            מחיר כולל מע״מ ({vatPercent}%): ₪
                            {getPriceWithVat(price, vatPercent).toLocaleString('he-IL', {
                                maximumFractionDigits: 2,
                            })}
                        </p>
                    )}
                </div>

                <div className="drivers-form-field">
                    <label htmlFor="trip-description">
                        תיאור הנסיעה
                    </label>

                    <textarea
                        className="form-control"
                        id="trip-description"
                        value={description}
                        onChange={(event) =>
                            setDescription(
                                event.target.value
                            )
                        }
                        placeholder="לדוגמה: נסיעה מתל אביב לירושלים"
                        rows="4"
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
                                ? 'שמירת שינויים'
                                : 'שמירת נסיעה'}
                    </button>
                </div>
            </form>
        </div>
    )
}

export default DriverTripForm
