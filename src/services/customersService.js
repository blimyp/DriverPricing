import { supabase } from '../lib/supabaseClient'
import { normalizeCustomerName } from '../utils/yitCustomersFile'

const CUSTOMER_COLUMNS = 'id, name, phone, email, source, created_at'

const DUPLICATE_NAME_ERROR = '23505'

function cleanCustomer({ name, phone, email }) {
    return {
        name: normalizeCustomerName(name),
        phone: (phone || '').trim() || null,
        email: (email || '').trim().toLowerCase() || null,
    }
}

function translateError(error) {
    if (error?.code === DUPLICATE_NAME_ERROR) {
        return new Error('כבר קיים לקוח עם השם הזה')
    }

    return error
}

export async function getCustomers(ownerId) {
    if (!ownerId) return []

    const { data, error } = await supabase
        .from('customers')
        .select(CUSTOMER_COLUMNS)
        .eq('owner_id', ownerId)
        .order('name')

    if (error) {
        throw error
    }

    return data
}

export async function addCustomer(ownerId, customer) {
    const { data, error } = await supabase
        .from('customers')
        .insert({
            ...cleanCustomer(customer),
            owner_id: ownerId,
            source: 'manual',
        })
        .select(CUSTOMER_COLUMNS)
        .single()

    if (error) {
        throw translateError(error)
    }

    return data
}

export async function updateCustomer(customerId, customer) {
    const { data, error } = await supabase
        .from('customers')
        .update({
            ...cleanCustomer(customer),
            updated_at: new Date().toISOString(),
        })
        .eq('id', customerId)
        .select(CUSTOMER_COLUMNS)
        .single()

    if (error) {
        throw translateError(error)
    }

    return data
}

export async function deleteCustomer(customerId) {
    const { error } = await supabase
        .from('customers')
        .delete()
        .eq('id', customerId)

    if (error) {
        throw error
    }
}

// מוסיף לקוחות חדשים ומעדכן לקוחות קיימים (לפי שם) בפעולה אחת במסד.
// מחזיר { inserted, updated }
export async function importCustomers(customers) {
    const { data, error } = await supabase.rpc('import_customers', {
        p_customers: customers.map(cleanCustomer),
    })

    if (error) {
        throw error
    }

    return data
}
