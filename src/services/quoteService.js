import { supabase } from '../lib/supabaseClient'

// שולח ללקוח מייל עם הצעת המחיר, דרך פונקציית השרת send-quote
export async function sendQuoteEmail({ email, customerName, rows, prices }) {
    const { data, error } = await supabase.functions.invoke('send-quote', {
        body: { email, customerName, rows, prices },
    })

    if (error) {
        // מנסים להוציא את הודעת השגיאה שהשרת החזיר
        let message = 'שליחת המייל נכשלה'

        try {
            const details = await error.context?.json()
            if (details?.error) message = details.error
        } catch {
            // נשארים עם ההודעה הכללית
        }

        throw new Error(message)
    }

    return data
}
