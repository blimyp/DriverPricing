import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Mail, Search, UserRound, CircleAlert, CircleCheck, X } from 'lucide-react'

import Popup from '../../../../components/popup/popup'
import { getCustomers } from '../../../../services/customersService'
import { sendQuoteEmail } from '../../../../services/quoteService'

import './send_quote_popup.css'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MAX_VISIBLE_CUSTOMERS = 8

// החלון נבנה מחדש בכל פתיחה, ולכן כל השדות מתאפסים מעצמם
function SendQuotePopup({ onClose, userId, rows, prices }) {
    const [mode, setMode] = useState('customer')
    const [customers, setCustomers] = useState([])
    const [customersLoading, setCustomersLoading] = useState(true)
    const [customersError, setCustomersError] = useState('')
    const [search, setSearch] = useState('')
    const [selectedCustomer, setSelectedCustomer] = useState(null)
    const [manualEmail, setManualEmail] = useState('')
    const [sending, setSending] = useState(false)
    const [sendError, setSendError] = useState('')
    const [sentTo, setSentTo] = useState('')
    const [isListOpen, setIsListOpen] = useState(false)
    const [highlightIndex, setHighlightIndex] = useState(0)

    // טוענים את יומן הלקוחות בכל פתיחה, כדי שלקוח שנוסף עכשיו יופיע
    useEffect(() => {
        let isMounted = true

        getCustomers(userId)
            .then((list) => {
                if (isMounted) setCustomers(list)
            })
            .catch((error) => {
                console.error('Error loading customers:', error)
                if (isMounted) setCustomersError('לא הצלחנו לטעון את יומן הלקוחות')
            })
            .finally(() => {
                if (isMounted) setCustomersLoading(false)
            })

        return () => {
            isMounted = false
        }
    }, [userId])

    // הרשימה הנפתחת מציגה רק לקוחות שמתאימים למה שהוקלד
    const filteredCustomers = useMemo(() => {
        const term = search.trim().toLowerCase()

        if (!term) return []

        return customers
            .filter((customer) =>
                [customer.name, customer.email, customer.phone]
                    .filter(Boolean)
                    .some((field) => field.toLowerCase().includes(term))
            )
            .slice(0, MAX_VISIBLE_CUSTOMERS)
    }, [customers, search])

    const showList = isListOpen && !selectedCustomer && search.trim() !== ''

    function selectCustomer(customer) {
        setSelectedCustomer(customer)
        setSearch(customer.name)
        setIsListOpen(false)
        setSendError('')
    }

    function clearCustomer() {
        setSelectedCustomer(null)
        setSearch('')
        setSendError('')
    }

    function handleSearchChange(event) {
        setSearch(event.target.value)
        setSelectedCustomer(null)
        setHighlightIndex(0)
        setIsListOpen(true)
        setSendError('')
    }

    // ניווט ברשימה במקלדת: חצים, אנטר לבחירה ויציאה לסגירה
    function handleSearchKeyDown(event) {
        if (!showList) return

        if (event.key === 'ArrowDown') {
            event.preventDefault()
            setHighlightIndex((index) => Math.min(index + 1, filteredCustomers.length - 1))
        } else if (event.key === 'ArrowUp') {
            event.preventDefault()
            setHighlightIndex((index) => Math.max(index - 1, 0))
        } else if (event.key === 'Enter') {
            event.preventDefault()
            const customer = filteredCustomers[highlightIndex]
            if (customer) selectCustomer(customer)
        } else if (event.key === 'Escape') {
            // סוגר רק את הרשימה ולא את כל החלון
            event.preventDefault()
            event.stopPropagation()
            setIsListOpen(false)
        }
    }

    const customerHasNoEmail = mode === 'customer' && selectedCustomer && !selectedCustomer.email

    const targetEmail =
        mode === 'customer'
            ? selectedCustomer?.email || ''
            : manualEmail.trim()

    const canSend = !sending && EMAIL_PATTERN.test(targetEmail)

    function handleClose() {
        if (!sending) onClose()
    }

    function switchToManual() {
        setMode('manual')
        setSendError('')
    }

    async function handleSubmit(event) {
        event.preventDefault()

        if (customerHasNoEmail) return

        if (!EMAIL_PATTERN.test(targetEmail)) {
            setSendError('יש לבחור לקוח או להקליד כתובת מייל תקינה')
            return
        }

        try {
            setSending(true)
            setSendError('')

            await sendQuoteEmail({
                email: targetEmail,
                customerName: mode === 'customer' ? selectedCustomer?.name : '',
                rows,
                prices,
            })

            setSentTo(targetEmail)
        } catch (error) {
            console.error('Send quote error:', error)
            setSendError(error.message || 'שליחת המייל נכשלה')
        } finally {
            setSending(false)
        }
    }

    return (
        <Popup
            isOpen
            onClose={handleClose}
            closeOnOverlayClick={!sending}
            titleId="send-quote-title"
        >
            <div className="sendQuotePopup" dir="rtl">
                <div className="sendQuoteHeader">
                    <h2 id="send-quote-title">שליחת הצעה ללקוח</h2>
                    <p>הצעת המחיר תישלח במייל עם כל פרטי הנסיעה, בלי העלויות והרווח הפנימיים.</p>
                </div>

                {sentTo ? (
                    <div className="sendQuoteSuccess">
                        <CircleCheck size={42} strokeWidth={1.8} aria-hidden="true" />
                        <p>ההצעה נשלחה בהצלחה אל</p>
                        <strong dir="ltr">{sentTo}</strong>

                        <button type="button" className="sendQuoteSubmit" onClick={onClose}>
                            סגירה
                        </button>
                    </div>
                ) : (
                    <form className="sendQuoteForm" onSubmit={handleSubmit}>
                        <div className="sendQuoteTabs" role="tablist">
                            <button
                                type="button"
                                role="tab"
                                aria-selected={mode === 'customer'}
                                className={mode === 'customer' ? 'isActive' : ''}
                                onClick={() => setMode('customer')}
                                disabled={sending}
                            >
                                <UserRound size={17} aria-hidden="true" />
                                בחירה מיומן הלקוחות
                            </button>

                            <button
                                type="button"
                                role="tab"
                                aria-selected={mode === 'manual'}
                                className={mode === 'manual' ? 'isActive' : ''}
                                onClick={switchToManual}
                                disabled={sending}
                            >
                                <Mail size={17} aria-hidden="true" />
                                הקלדת מייל
                            </button>
                        </div>

                        {mode === 'customer' ? (
                            <div className="sendQuoteField">
                                <label htmlFor="sendQuoteCustomerSearch">לקוח</label>

                                <div className="sendQuoteCombo">
                                    <div className="form-control sendQuoteInput">
                                        <Search size={18} strokeWidth={1.9} aria-hidden="true" />
                                        <input
                                            id="sendQuoteCustomerSearch"
                                            type="text"
                                            role="combobox"
                                            aria-expanded={showList}
                                            aria-controls="sendQuoteCustomerList"
                                            aria-autocomplete="list"
                                            autoComplete="off"
                                            placeholder={customersLoading ? 'טוען לקוחות...' : 'הקלדת שם, מייל או טלפון'}
                                            value={search}
                                            onChange={handleSearchChange}
                                            onKeyDown={handleSearchKeyDown}
                                            onFocus={() => setIsListOpen(true)}
                                            onBlur={() => setIsListOpen(false)}
                                            disabled={sending}
                                        />

                                        {search && (
                                            <button
                                                type="button"
                                                className="sendQuoteClear"
                                                onClick={clearCustomer}
                                                disabled={sending}
                                                aria-label="ניקוי הבחירה"
                                            >
                                                <X size={16} aria-hidden="true" />
                                            </button>
                                        )}
                                    </div>

                                    {showList && (
                                        <ul
                                            id="sendQuoteCustomerList"
                                            className="sendQuoteDropdown"
                                            role="listbox"
                                        >
                                            {customersError && (
                                                <li className="sendQuoteEmpty">{customersError}</li>
                                            )}

                                            {!customersError && !filteredCustomers.length && (
                                                <li className="sendQuoteEmpty">
                                                    {customersLoading ? 'טוען לקוחות...' : (
                                                        <>
                                                            לא נמצא לקוח מתאים.{' '}
                                                            {/* לחיצה על הקישור לפני שהרשימה נסגרת */}
                                                            <Link to="/customers" onMouseDown={(event) => event.preventDefault()}>
                                                                להוספת לקוח
                                                            </Link>
                                                        </>
                                                    )}
                                                </li>
                                            )}

                                            {filteredCustomers.map((customer, index) => (
                                                <li
                                                    key={customer.id}
                                                    role="option"
                                                    aria-selected={index === highlightIndex}
                                                    className={`sendQuoteOption ${index === highlightIndex ? 'isHighlighted' : ''}`}
                                                    // בחירה לפני שהשדה מאבד פוקוס וסוגר את הרשימה
                                                    onMouseDown={(event) => {
                                                        event.preventDefault()
                                                        selectCustomer(customer)
                                                    }}
                                                    onMouseEnter={() => setHighlightIndex(index)}
                                                >
                                                    <span className="sendQuoteCustomerName">{customer.name}</span>
                                                    <span className="sendQuoteCustomerEmail" dir="ltr">
                                                        {customer.email || 'אין מייל'}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>

                                {selectedCustomer?.email && (
                                    <p className="sendQuoteSelectedEmail">
                                        <Mail size={15} aria-hidden="true" />
                                        <span dir="ltr">{selectedCustomer.email}</span>
                                    </p>
                                )}

                                {customerHasNoEmail && (
                                    <div className="sendQuoteWarning" role="alert">
                                        <CircleAlert size={18} aria-hidden="true" />
                                        <span>
                                            ללקוח <strong>{selectedCustomer.name}</strong> לא שמור מייל.
                                        </span>
                                        <button type="button" onClick={switchToManual}>
                                            הקלדת מייל ידנית
                                        </button>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="sendQuoteField">
                                <label htmlFor="sendQuoteEmail">כתובת מייל</label>
                                <div className="form-control sendQuoteInput">
                                    <Mail size={18} strokeWidth={1.9} aria-hidden="true" />
                                    <input
                                        id="sendQuoteEmail"
                                        type="email"
                                        dir="ltr"
                                        placeholder="name@example.com"
                                        value={manualEmail}
                                        onChange={(event) => {
                                            setManualEmail(event.target.value)
                                            setSendError('')
                                        }}
                                        disabled={sending}
                                    />
                                </div>
                            </div>
                        )}


                        {sendError && <p className="sendQuoteError" role="alert">{sendError}</p>}

                        <button type="submit" className="sendQuoteSubmit" disabled={!canSend}>
                            {sending ? 'שולח...' : 'שליחת ההצעה'}
                        </button>
                    </form>
                )}
            </div>
        </Popup>
    )
}

export default SendQuotePopup
