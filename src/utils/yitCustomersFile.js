import CFB from 'cfb'

// קריאת דו"ח "רשימת לקוחות" שמיוצא מ־YIT.
// הקובץ שמור בפורמט הישן של אקסל (xls), שספריות רגילות לא מצליחות לקרוא,
// ולכן התאים נקראים כאן ישירות מתוך הקובץ.

const RECORD = {
    BOF: 0x0809,
    EOF: 0x000a,
    SST: 0x00fc,
    CONTINUE: 0x003c,
    LABEL_SST: 0x00fd,
    LABEL: 0x0204,
    NUMBER: 0x0203,
    RK: 0x027e,
    MULRK: 0x00bd,
}

const HEADERS = {
    name: 'שם הלקוח',
    mainPhone: 'טלפון ראשי',
    secondaryPhone: 'טלפון משני',
    mobilePhone: 'טלפון נייד',
}

const utf16 = new TextDecoder('utf-16le')
const latin1 = new TextDecoder('latin1')

export function normalizeCustomerName(name) {
    return String(name ?? '').replace(/\s+/g, ' ').trim()
}

function readRecords(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    const records = []
    let offset = 0

    while (offset + 4 <= bytes.length) {
        const type = view.getUint16(offset, true)
        const length = view.getUint16(offset + 2, true)
        const start = offset + 4

        records.push({
            type,
            data: bytes.subarray(start, start + length),
        })

        offset = start + length
    }

    return records
}

function dataView(data) {
    return new DataView(data.buffer, data.byteOffset, data.byteLength)
}

// טבלת הטקסטים המשותפת של הקובץ. היא יכולה להתפרס על כמה רשומות המשך,
// ומחרוזת יכולה להיחתך באמצע ולהמשיך ברשומה הבאה.
function readSharedStrings(records, index) {
    const parts = [records[index].data]

    for (
        let next = index + 1;
        records[next]?.type === RECORD.CONTINUE;
        next++
    ) {
        parts.push(records[next].data)
    }

    let partIndex = 0
    let data = parts[0]
    let view = dataView(data)
    let offset = 8

    const nextPart = () => {
        partIndex++
        data = parts[partIndex]
        view = dataView(data)
        offset = 0
    }

    const count = view.getUint32(4, true)
    const strings = []

    for (let i = 0; i < count; i++) {
        if (offset >= data.length) nextPart()

        const length = view.getUint16(offset, true)
        let flags = data[offset + 2]
        offset += 3

        let richRuns = 0
        let extraSize = 0

        if (flags & 0x08) {
            richRuns = view.getUint16(offset, true)
            offset += 2
        }

        if (flags & 0x04) {
            extraSize = view.getUint32(offset, true)
            offset += 4
        }

        let text = ''
        let left = length

        while (left > 0) {
            const wide = flags & 0x01
            const available = wide
                ? Math.floor((data.length - offset) / 2)
                : data.length - offset
            const take = Math.min(left, available)
            const end = offset + (wide ? take * 2 : take)

            text += (wide ? utf16 : latin1).decode(data.subarray(offset, end))
            offset = end
            left -= take

            if (left > 0) {
                nextPart()
                flags = data[offset]
                offset += 1
            }
        }

        offset += richRuns * 4 + extraSize

        while (offset > data.length) {
            offset -= data.length
            partIndex++
            data = parts[partIndex]
            view = dataView(data)
        }

        strings.push(text)
    }

    return strings
}

function decodeRk(value) {
    let number

    if (value & 0x02) {
        number = value >> 2
    } else {
        const buffer = new DataView(new ArrayBuffer(8))
        buffer.setInt32(4, value & 0xfffffffc, true)
        number = buffer.getFloat64(0, true)
    }

    return value & 0x01 ? number / 100 : number
}

// מחזיר את התאים של הגיליון הראשון כמערך של שורות
function readFirstSheet(records) {
    const sstIndex = records.findIndex(
        (record) => record.type === RECORD.SST
    )
    const strings =
        sstIndex === -1 ? [] : readSharedStrings(records, sstIndex)

    const rows = []
    const setCell = (row, column, value) => {
        rows[row] = rows[row] || []
        rows[row][column] = value
    }

    let bofCount = 0

    for (const { type, data } of records) {
        if (type === RECORD.BOF) {
            bofCount++
            continue
        }

        // הרשומה הראשונה שייכת לחוברת כולה, השנייה לגיליון הראשון
        if (bofCount < 2) continue
        if (type === RECORD.EOF) break

        const view = dataView(data)
        const row = () => view.getUint16(0, true)
        const column = () => view.getUint16(2, true)

        if (type === RECORD.LABEL_SST) {
            setCell(row(), column(), strings[view.getUint32(6, true)] ?? '')
        } else if (type === RECORD.NUMBER) {
            setCell(row(), column(), view.getFloat64(6, true))
        } else if (type === RECORD.RK) {
            setCell(row(), column(), decodeRk(view.getInt32(6, true)))
        } else if (type === RECORD.MULRK) {
            const firstColumn = column()
            const cellCount = (data.length - 6) / 6

            for (let i = 0; i < cellCount; i++) {
                setCell(
                    row(),
                    firstColumn + i,
                    decodeRk(view.getInt32(4 + i * 6 + 2, true))
                )
            }
        } else if (type === RECORD.LABEL) {
            const length = view.getUint16(6, true)
            const wide = data[8] & 0x01
            const end = 9 + (wide ? length * 2 : length)

            setCell(
                row(),
                column(),
                (wide ? utf16 : latin1).decode(data.subarray(9, end))
            )
        }
    }

    return rows
}

function cellText(value) {
    return value === undefined || value === null
        ? ''
        : String(value).replace(/\s+/g, ' ').trim()
}

// מחזיר רשימת לקוחות: { name, phone, email }
export async function parseYitCustomersFile(file) {
    const bytes = new Uint8Array(await file.arrayBuffer())

    let workbookStream

    try {
        const container = CFB.read(bytes, { type: 'array' })
        workbookStream =
            CFB.find(container, 'Workbook') || CFB.find(container, 'Book')
    } catch {
        workbookStream = null
    }

    if (!workbookStream?.content) {
        throw new Error(
            'לא הצלחנו לקרוא את הקובץ. יש להעלות את קובץ ה־xls כמו שהוא יוצא מ־YIT.'
        )
    }

    const rows = readFirstSheet(
        readRecords(new Uint8Array(workbookStream.content))
    )

    const headerRowIndex = rows.findIndex((row) =>
        row?.some((value) => cellText(value) === HEADERS.name)
    )

    if (headerRowIndex === -1) {
        throw new Error(
            'לא נמצאה בקובץ עמודה בשם "שם הלקוח". יש לוודא שזה דו"ח רשימת לקוחות מ־YIT.'
        )
    }

    const headerRow = rows[headerRowIndex]
    const columnOf = (header) =>
        headerRow.findIndex((value) => cellText(value) === header)

    const columns = {
        name: columnOf(HEADERS.name),
        mainPhone: columnOf(HEADERS.mainPhone),
        secondaryPhone: columnOf(HEADERS.secondaryPhone),
        mobilePhone: columnOf(HEADERS.mobilePhone),
    }

    const customers = []
    const seenNames = new Set()

    for (const row of rows.slice(headerRowIndex + 1)) {
        if (!row) continue

        const name = normalizeCustomerName(row[columns.name])

        if (!name || name === HEADERS.name || seenNames.has(name)) continue

        seenNames.add(name)

        // טלפון נייד קודם, ואם אין אז הראשי ואחריו המשני
        const phone =
            [columns.mobilePhone, columns.mainPhone, columns.secondaryPhone]
                .filter((column) => column !== -1)
                .map((column) => cellText(row[column]))
                .find(Boolean) || ''

        customers.push({ name, phone, email: '' })
    }

    return customers
}
