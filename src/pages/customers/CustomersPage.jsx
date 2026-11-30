import { useEffect, useRef, useState } from 'react'
import { Contact, FileUp, Plus, Search } from 'lucide-react'

import { useAuth } from '../../contexts/AuthContext'
import {
    addCustomer,
    deleteCustomer,
    getCustomers,
    importCustomers,
    updateCustomer,
} from '../../services/customersService'
import Popup from '../../components/popup/popup'
import ConfirmDeleteForm from '../drivers/components/confirm_delete_form'
import CustomerForm from './components/customer_form'
import CustomerItem from './components/customer_item'
import { parseYitCustomersFile } from '../../utils/yitCustomersFile'

import '../drivers/DriversPage.css'
import './CustomersPage.css'

const byName = (a, b) => a.name.localeCompare(b.name, 'he')

function CustomersPage() {
    const { user } = useAuth()

    const [customers, setCustomers] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    const [search, setSearch] = useState('')

    // null = סגור, 'new' = לקוח חדש, אחרת הלקוח שעורכים
    const [formCustomer, setFormCustomer] = useState(null)
    const fileInputRef = useRef(null)
    const [importing, setImporting] = useState(false)
    // { type: 'success' | 'error', text }
    const [importMessage, setImportMessage] = useState(null)
    const [deleteTarget, setDeleteTarget] = useState(null)

    const userId = user?.id

    const loadCustomers = () =>
        getCustomers(userId)
            .then((data) => {
                setCustomers(data)
                setError('')
            })
            .catch((error) => {
                console.error('Error loading customers:', error)
                setError('לא הצלחנו לטעון את רשימת הלקוחות')
            })
            .finally(() => setLoading(false))

    useEffect(() => {
        if (!userId) return

        loadCustomers()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [userId])

    const searchText = search.trim().toLowerCase()

    const filteredCustomers = searchText
        ? customers.filter((customer) =>
            [customer.name, customer.phone, customer.email]
                .filter(Boolean)
                .some((value) => value.toLowerCase().includes(searchText))
        )
        : customers

    const handleSaveCustomer = async (values) => {
        if (formCustomer === 'new') {
            const created = await addCustomer(user.id, values)

            setCustomers((current) => [...current, created].sort(byName))
        } else {
            const updated = await updateCustomer(formCustomer.id, values)

            setCustomers((current) =>
                current
                    .map((item) => (item.id === updated.id ? updated : item))
                    .sort(byName)
            )
        }

        setFormCustomer(null)
    }

    const handleDeleteCustomer = async () => {
        await deleteCustomer(deleteTarget.id)

        setCustomers((current) =>
            current.filter((item) => item.id !== deleteTarget.id)
        )
        setDeleteTarget(null)
    }

    const handleFileChosen = async (event) => {
        const file = event.target.files?.[0]

        // מאפשר לבחור שוב את אותו קובץ
        event.target.value = ''

        if (!file) return

        try {
            setImporting(true)
            setImportMessage(null)

            const importedCustomers = await parseYitCustomersFile(file)

            if (importedCustomers.length === 0) {
                throw new Error('לא נמצאו לקוחות בקובץ')
            }

            const result = await importCustomers(importedCustomers)

            await loadCustomers()

            setImportMessage({
                type: 'success',
                text: `הקובץ נקלט: נוספו ${result.inserted} לקוחות חדשים, ועודכנו ${result.updated} לקוחות קיימים.`,
            })
        } catch (error) {
            console.error('Error importing customers:', error)

            setImportMessage({
                type: 'error',
                text: error.message || 'לא הצלחנו לקלוט את הקובץ',
            })
        } finally {
            setImporting(false)
        }
    }

    return (
        <div className="drivers-page">
            <div className="drivers-container">
                {error && (
                    <div className="drivers-error">
                        {error}
                    </div>
                )}

                <section className="drivers-section open">
                    <div className="drivers-by-driver-header customers-header">
                        <div>
                            <h2>יומן לקוחות</h2>

                            <div className="drivers-section-span">
                                <Contact size={15} aria-hidden="true" />
                                <p>כל הלקוחות במקום אחד</p>
                            </div>
                        </div>

                        <div className="drivers-section-header-extra">
                            <div className="drivers-search">
                                <Search size={15} strokeWidth={2.2} aria-hidden="true" />

                                <input
                                    type="search"
                                    value={search}
                                    onChange={(event) =>
                                        setSearch(event.target.value)
                                    }
                                    placeholder="חיפוש לקוח"
                                    aria-label="חיפוש לקוח לפי שם, טלפון או מייל"
                                />
                            </div>
                        </div>

                        <span className="drivers-count">
                            סך לקוחות {customers.length}
                        </span>
                    </div>

                    <div className="customers-actions">
                        <button
                            type="button"
                            className="customers-action-button primary"
                            onClick={() => setFormCustomer('new')}
                        >
                            <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
                            הוספת לקוח
                        </button>

                        <button
                            type="button"
                            className="customers-action-button"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={importing}
                        >
                            <FileUp size={16} strokeWidth={2.2} aria-hidden="true" />
                            {importing ? 'קולט את הקובץ...' : 'העלאת קובץ מ־YIT'}
                        </button>

                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".xls"
                            hidden
                            onChange={handleFileChosen}
                        />
                    </div>

                    {importMessage && (
                        <div
                            className={`customers-import-message ${importMessage.type}`}
                            role={importMessage.type === 'error' ? 'alert' : 'status'}
                        >
                            {importMessage.text}
                        </div>
                    )}

                    <div className="drivers-section-body customers-body">
                        {loading ? (
                            <div className="drivers-empty">
                                טוען לקוחות...
                            </div>
                        ) : customers.length === 0 ? (
                            <div className="drivers-empty">
                                <div className="drivers-empty-icon">
                                    <Contact size={28} strokeWidth={1.8} aria-hidden="true" />
                                </div>

                                <h3>אין עדיין לקוחות</h3>

                                <p>
                                    אפשר להוסיף לקוח ידנית, או להעלות את קובץ
                                    הלקוחות מ־YIT
                                </p>
                            </div>
                        ) : filteredCustomers.length === 0 ? (
                            <div className="drivers-empty">
                                <p>לא נמצאו לקוחות התואמים לחיפוש</p>
                            </div>
                        ) : (
                            <div className="drivers-list">
                                {filteredCustomers.map((customer) => (
                                    <CustomerItem
                                        key={customer.id}
                                        customer={customer}
                                        onEdit={() => setFormCustomer(customer)}
                                        onDelete={() => setDeleteTarget(customer)}
                                    />
                                ))}
                            </div>
                        )}
                    </div>
                </section>
            </div>

            <Popup
                isOpen={Boolean(formCustomer)}
                onClose={() => setFormCustomer(null)}
                titleId="customer-form-title"
            >
                <CustomerForm
                    key={formCustomer?.id || 'new-customer'}
                    customer={formCustomer === 'new' ? null : formCustomer}
                    onSubmit={handleSaveCustomer}
                    onCancel={() => setFormCustomer(null)}
                />
            </Popup>

            <Popup
                isOpen={Boolean(deleteTarget)}
                onClose={() => setDeleteTarget(null)}
                titleId="confirm-delete-title"
            >
                {deleteTarget && (
                    <ConfirmDeleteForm
                        title="מחיקת לקוח"
                        itemLabel={`הלקוח ${deleteTarget.name}`}
                        details={[
                            { label: 'שם', value: deleteTarget.name },
                            { label: 'טלפון', value: deleteTarget.phone || 'לא צוין' },
                            { label: 'מייל', value: deleteTarget.email || 'לא צוין' },
                        ]}
                        onConfirm={handleDeleteCustomer}
                        onCancel={() => setDeleteTarget(null)}
                    />
                )}
            </Popup>
        </div>
    )
}

export default CustomersPage
