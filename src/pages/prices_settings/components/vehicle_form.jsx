import { useEffect, useRef, useState } from 'react'
import { Info, X } from 'lucide-react'

import { VEHICLE_TYPE_LABELS } from '../../../utils/vehicles'
import '../../drivers/components/drivers_form.css'
import './vehicle_form.css'

const NUMBER_FIELDS = [
    {
        key: 'purchase_price',
        label: 'מחיר רכישה (ללא מע״מ)',
        suffix: '₪',
        step: '1',
        required: true,
        positive: true,
    },
    {
        key: 'financing_monthly_interest',
        label: 'ריבית מימון חודשית (ללא קרן)',
        suffix: '₪',
        step: '1',
    },
    {
        key: 'insurance_yearly',
        label: 'ביטוח שנתי',
        suffix: '₪',
        step: '1',
        required: true,
    },
    {
        key: 'test_license_yearly',
        label: 'רישוי וטסט (שנתי)',
        suffix: '₪',
        step: '1',
        required: true,
        defaultValue: '2500',
        hint: 'ברירת מחדל: 2,500 ₪ לשנה – אגרת רישוי ומבחן רישוי שנתי. אפשר לעדכן לפי הרכב.',
    },
    {
        key: 'safety_officer_yearly',
        label: 'קצין בטיחות (שנתי)',
        suffix: '₪',
        step: '1',
        required: true,
        defaultValue: '3000',
        hint: 'ברירת מחדל: 3,000 ₪ לשנה – שירותי קצין בטיחות בתעבורה לרכב. אפשר לעדכן לפי הרכב.',
    },
    {
        key: 'tracking_yearly',
        label: 'איתוראן (שנתי)',
        suffix: '₪',
        step: '1',
        required: true,
        defaultValue: '1500',
        hint: 'ברירת מחדל: 1,500 ₪ לשנה – מנוי איתוראן (איתור ומיגון). אפשר לעדכן לפי הרכב.',
    },
    {
        key: 'annual_km_estimate',
        label: 'צפי ק״מ שנתי',
        step: '1000',
        required: true,
        positive: true,
        defaultValue: '80000',
    },
]

const DEFAULT_FIELDS = NUMBER_FIELDS.filter((field) => field.defaultValue)

const formatDefault = (field) =>
    `${Number(field.defaultValue).toLocaleString('he-IL')}${
        field.suffix ? ` ${field.suffix}` : ''
    }`

function getInitialValues(vehicle) {
    const values = {
        name: vehicle?.name || '',
        vehicle_type: vehicle?.vehicle_type || 'bus',
        manufacture_year: vehicle?.manufacture_year
            ? String(vehicle.manufacture_year)
            : '',
    }

    NUMBER_FIELDS.forEach((field) => {
        const saved = vehicle?.[field.key]

        values[field.key] =
            saved !== undefined && saved !== null ? String(saved) : ''
    })

    return values
}

const isEmpty = (value) => String(value ?? '').trim() === ''

function VehicleForm({ vehicle = null, onSubmit, onCancel }) {
    const isEdit = Boolean(vehicle)

    const [values, setValues] = useState(() =>
        getInitialValues(vehicle)
    )
    const [sending, setSending] = useState(false)
    const [error, setError] = useState('')
    const [askDefaults, setAskDefaults] = useState(!isEdit)
    const [focusedKey, setFocusedKey] = useState(null)
    const [touched, setTouched] = useState({})
    const [submitAttempted, setSubmitAttempted] = useState(false)

    const confirmDefaultsRef = useRef(null)

    useEffect(() => {
        if (askDefaults) confirmDefaultsRef.current?.focus()
    }, [askDefaults])

    const answerDefaults = (accept) => {
        if (accept) {
            setValues((current) => {
                const next = { ...current }

                DEFAULT_FIELDS.forEach((field) => {
                    next[field.key] = field.defaultValue
                })

                return next
            })
        }

        setAskDefaults(false)
    }

    const setValue = (key, value) => {
        setValues((current) => ({ ...current, [key]: value }))
    }

    const isMissing = (key) => {
        if (key === 'manufacture_year') return isEmpty(values.manufacture_year)

        const field = NUMBER_FIELDS.find((item) => item.key === key)

        if (!field?.required) return false
        if (isEmpty(values[key])) return true

        return field.positive && Number(values[key]) <= 0
    }

    const showMissing = (key) =>
        (submitAttempted || touched[key]) && isMissing(key)

    const markTouched = (key) => {
        setTouched((current) => ({ ...current, [key]: true }))
    }

    const focusField = (key) => {
        document.getElementById(`vehicle-${key}`)?.focus()
    }

    const handleSubmit = async (event) => {
        event.preventDefault()
        setSubmitAttempted(true)

        const missing = [
            { key: 'manufacture_year', label: 'שנת ייצור' },
            ...NUMBER_FIELDS,
        ].filter((field) => isMissing(field.key))

        if (missing.length > 0) {
            setError(
                `יש למלא את שדות החובה: ${missing
                    .map((field) => field.label)
                    .join(', ')}`
            )
            focusField(missing[0].key)
            return
        }

        const currentYear = new Date().getFullYear()
        const year = Number(values.manufacture_year)

        if (
            !Number.isInteger(year) ||
            year < 1980 ||
            year > currentYear + 1
        ) {
            setError('יש להזין שנת ייצור תקינה')
            focusField('manufacture_year')
            return
        }

        const payload = {
            name: values.name.trim(),
            vehicle_type: values.vehicle_type,
            manufacture_year: year,
        }

        for (const field of NUMBER_FIELDS) {
            const number = Number(values[field.key] || 0)

            if (!Number.isFinite(number) || number < 0) {
                setError(`יש להזין ערך תקין בשדה "${field.label}"`)
                focusField(field.key)
                return
            }

            payload[field.key] = number
        }

        try {
            setSending(true)
            setError('')

            await onSubmit(payload)
        } catch (error) {
            console.error('Error saving vehicle:', error)

            setError(error.message || 'לא הצלחנו לשמור את הרכב')
        } finally {
            setSending(false)
        }
    }

    return (
        <>
        <div
            className="drivers-form-popup vehicle-form-popup"
            dir="rtl"
            inert={askDefaults}
        >
            <div className="drivers-form-header">
                <h2 id="vehicle-form-title">{isEdit ? 'עריכת רכב' : 'הוספת רכב'}</h2>

                <p>
                    הנתונים משמשים לחישוב העלות הקבועה והמשתנה של
                    כל נסיעה ברכב. שדות המסומנים ב־
                    <span className="vehicle-form-required-mark">*</span>{' '}
                    הם שדות חובה.
                </p>
            </div>

            {error && (
                <div className="drivers-form-error">{error}</div>
            )}

            <form className="drivers-form" onSubmit={handleSubmit} noValidate>
                <div className="vehicle-form-grid">
                    <div className="drivers-form-field">
                        <label htmlFor="vehicle-name">
                            שם / מספר רישוי
                        </label>

                        <input
                            className="form-control"
                            id="vehicle-name"
                            type="text"
                            placeholder="לדוגמה: אוטובוס 12-345-67"
                            value={values.name}
                            onChange={(event) =>
                                setValue('name', event.target.value)
                            }
                            disabled={sending}
                        />
                    </div>

                    <div className="drivers-form-field">
                        <label htmlFor="vehicle-type">
                            סוג רכב
                            <span className="vehicle-form-required-mark">*</span>
                        </label>

                        <select
                            className="form-control"
                            id="vehicle-type"
                            value={values.vehicle_type}
                            onChange={(event) =>
                                setValue(
                                    'vehicle_type',
                                    event.target.value
                                )
                            }
                            disabled={sending}
                        >
                            {Object.entries(VEHICLE_TYPE_LABELS).map(
                                ([type, label]) => (
                                    <option key={type} value={type}>
                                        {label}
                                    </option>
                                )
                            )}
                        </select>
                    </div>

                    <div
                        className={`drivers-form-field${
                            showMissing('manufacture_year')
                                ? ' vehicle-form-field-missing'
                                : ''
                        }`}
                    >
                        <label htmlFor="vehicle-manufacture_year">
                            שנת ייצור
                            <span className="vehicle-form-required-mark">*</span>
                        </label>

                        <input
                            className="form-control"
                            id="vehicle-manufacture_year"
                            type="number"
                            min="1980"
                            step="1"
                            inputMode="numeric"
                            required
                            aria-invalid={showMissing('manufacture_year')}
                            onBlur={() => markTouched('manufacture_year')}
                            placeholder={String(
                                new Date().getFullYear()
                            )}
                            value={values.manufacture_year}
                            onChange={(event) =>
                                setValue(
                                    'manufacture_year',
                                    event.target.value
                                )
                            }
                            disabled={sending}
                        />
                    </div>

                    {NUMBER_FIELDS.map((field) => {
                        const missing = showMissing(field.key)

                        return (
                            <div
                                key={field.key}
                                className={`drivers-form-field${
                                    missing
                                        ? ' vehicle-form-field-missing'
                                        : ''
                                }`}
                            >
                                <label htmlFor={`vehicle-${field.key}`}>
                                    {field.label}

                                    {field.required && (
                                        <span className="vehicle-form-required-mark">
                                            *
                                        </span>
                                    )}

                                    {field.hint && (
                                        <span
                                            className="vehicle-form-hint-icon"
                                            title={field.hint}
                                        >
                                            <Info size={14} />
                                        </span>
                                    )}
                                </label>

                                <div className="drivers-form-price-wrapper">
                                    <input
                                        className="form-control"
                                        id={`vehicle-${field.key}`}
                                        type="number"
                                        min="0"
                                        step={field.step}
                                        inputMode="decimal"
                                        placeholder="0"
                                        required={field.required}
                                        aria-invalid={missing}
                                        value={values[field.key]}
                                        onChange={(event) =>
                                            setValue(
                                                field.key,
                                                event.target.value
                                            )
                                        }
                                        onFocus={() =>
                                            setFocusedKey(field.key)
                                        }
                                        onBlur={() => {
                                            setFocusedKey(null)
                                            markTouched(field.key)
                                        }}
                                        disabled={sending}
                                    />

                                    {field.suffix && (
                                        <span>{field.suffix}</span>
                                    )}
                                </div>

                                {field.hint && focusedKey === field.key && (
                                    <div className="vehicle-form-hint">
                                        {field.hint}
                                    </div>
                                )}
                            </div>
                        )
                    })}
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
                                : 'שמירת רכב'}
                    </button>
                </div>
            </form>
        </div>

        {askDefaults && (
            <div className="vehicle-defaults-overlay" dir="rtl">
                <div
                    className="vehicle-defaults-dialog"
                    role="alertdialog"
                    aria-modal="true"
                    aria-labelledby="vehicle-defaults-question"
                >
                    <button
                        type="button"
                        className="vehicle-defaults-close"
                        onClick={() => answerDefaults(false)}
                        aria-label="סגירה בלי למלא נתוני ברירת מחדל"
                    >
                        <X size={18} strokeWidth={2.2} />
                    </button>

                    <div className="vehicle-defaults-icon">
                        <Info size={22} />
                    </div>

                    <h3 id="vehicle-defaults-question">
                        למלא נתוני ברירת מחדל?
                    </h3>

                    <ul>
                        {DEFAULT_FIELDS.map((field) => (
                            <li key={field.key}>
                                <span>{field.label}</span>
                                <strong>{formatDefault(field)}</strong>
                            </li>
                        ))}
                    </ul>

                    <p>אפשר לשנות כל סכום אחר כך לפי הרכב.</p>

                    <div className="vehicle-defaults-actions">
                        <button
                            ref={confirmDefaultsRef}
                            type="button"
                            className="drivers-form-submit"
                            onClick={() => answerDefaults(true)}
                        >
                            כן, למלא
                        </button>

                        <button
                            type="button"
                            className="drivers-form-cancel"
                            onClick={() => answerDefaults(false)}
                        >
                            לא, אמלא בעצמי
                        </button>
                    </div>
                </div>
            </div>
        )}
        </>
    )
}

export default VehicleForm
