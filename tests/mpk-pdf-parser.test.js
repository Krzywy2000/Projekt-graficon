const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'pages', 'dodaj-sluzbe.html'), 'utf8');
const start = html.indexOf('            const normalizeMpkLabel =');
const end = html.indexOf('            const setupPdfImport =', start);
assert.ok(start >= 0 && end > start, 'Nie znaleziono parsera MPK.');

const validDate = (value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return /^\d{4}-\d{2}-\d{2}$/.test(value)
        && !Number.isNaN(date.getTime())
        && date.toISOString().slice(0, 10) === value;
};
const parse = new Function(
    'getSelectedMpkEmployment',
    'isValidIsoDate',
    `${html.slice(start, end)}\nreturn parseMpkPdf;`
)(() => ({ employee_number: '473' }), validDate);

const OPS = { save: 1, restore: 2, transform: 3, constructPath: 4, stroke: 5, moveTo: 6, lineTo: 7 };
const pdfjs = {
    OPS,
    Util: {
        transform: (a, b) => [
            a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1],
            a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
            a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5],
        ],
        applyTransform: ([x, y], m) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]],
    },
};
const item = (str, x, y, width = 20) => ({ str, transform: [1, 0, 0, 1, x, y], width });
const createPdf = ({ plan = '', planHours = '', update = '', date = '2026.12.12', lines = true, rowLines = true, header = true, number = '473' } = {}) => {
    const items = [
        item(date, 300, 780),
        ...(header ? [
            item('Nr Sl', 41.7, 747.6, 18),
            item('Plan', 110.6, 747.6, 16.2),
            item('Aktualizacja', 291.5, 747.6, 43.2),
            item('Komentarz', 477.4, 748.3, 39.2),
            item('Godz', 546, 751.6),
            item('w pl.', 547, 741.4),
        ] : []),
        item(number, 41.55, 395.6, 16.43),
        ...(plan ? [item(plan, 129.95, 395.95, 24.64)] : []),
        ...(planHours ? [item(planHours, 94.3, 371.9, 45)] : []),
        ...(update ? [item(update, 188.3, 395.95, 24.64)] : []),
        item('A-1-UNLU', 453.25, 395.95, 45.42),
        item('+UCZEŃ', 453.75, 371.9, 40),
        item('9.47', 545.75, 395.95, 19.17),
    ];
    const fnArray = [OPS.transform];
    const argsArray = [[1, 0, 0, 1, 0, 791.65]];
    if (lines) {
        [33.5, 69.95, 174.5, 453.75, 541.25, 570.3].forEach((x) => {
            fnArray.push(OPS.constructPath, OPS.stroke);
            argsArray.push([[OPS.moveTo, OPS.lineTo], [x, -32, x, -715]], []);
        });
        if (rowLines) {
            [-385.4, -440.35].forEach((y) => {
                fnArray.push(OPS.constructPath, OPS.stroke);
                argsArray.push([[OPS.moveTo, OPS.lineTo], [33.5, y, 570.3, y]], []);
            });
        }
    }
    return {
        numPages: 1,
        getPage: async () => ({
            getTextContent: async () => ({ items }),
            getOperatorList: async () => ({ fnArray, argsArray }),
        }),
    };
};

async function main() {
    for (const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)) {
        if (match[1].trim()) new vm.Script(match[1]);
    }

    let rows = await parse(createPdf({ plan: '193/1 4:18 14:05', update: '194/1 4:19 14:06-' }), () => {}, pdfjs);
    assert.deepEqual(rows[0], {
        date: '2026-12-12', service_name: '194/1', start_time: '04:19', end_time: '14:06',
        start_place: 'A-1', end_place: 'UNLU',
    });

    rows = await parse(createPdf({ plan: '193/1', planHours: '4:18 14:05', date: '12.12.26' }), () => {}, pdfjs);
    assert.equal(rows[0].service_name, '193/1');
    assert.equal(rows[0].start_time, '04:18');
    assert.equal(rows[0].end_time, '14:05');
    assert.equal(rows[0].date, '2026-12-12');

    rows = await parse(createPdf({ plan: '193/1 4:18 14:05', update: '194/1 4:19' }), () => {}, pdfjs);
    assert.equal(rows[0].service_name, '194/1');
    assert.equal(rows[0].end_time, '');
    rows = await parse(createPdf({ update: '194/1 4:19 14:06' }), () => {}, pdfjs);
    assert.equal(rows[0].service_name, '194/1');
    await assert.rejects(() => parse(createPdf({ update: '194/1 4:19 14:06', lines: false }), () => {}, pdfjs), /granic/);
    await assert.rejects(() => parse(createPdf({ update: '194/1 4:19 14:06', header: false }), () => {}, pdfjs), /nagłówka/);
    await assert.rejects(() => parse(createPdf({ update: '194/1 4:19 14:06', rowLines: false }), () => {}, pdfjs), /granic wiersza/);
    await assert.rejects(() => parse(createPdf({ number: '999' }), () => {}, pdfjs), /Nie znaleziono numeru/);
    console.log('Testy parsera MPK zakończone pomyślnie.');
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
