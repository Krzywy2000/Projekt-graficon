(() => {
    const formatKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

    const computeEasterSunday = (year) => {
        const a = year % 19;
        const b = Math.floor(year / 100);
        const c = year % 100;
        const d = Math.floor(b / 4);
        const e = b % 4;
        const f = Math.floor((b + 8) / 25);
        const g = Math.floor((b - f + 1) / 3);
        const h = (19 * a + b - d - g + 15) % 30;
        const i = Math.floor(c / 4);
        const k = c % 4;
        const l = (32 + 2 * e + 2 * i - h - k) % 7;
        const m = Math.floor((a + 11 * h + 22 * l) / 451);
        const month = Math.floor((h + l - 7 * m + 114) / 31) - 1;
        const day = ((h + l - 7 * m + 114) % 31) + 1;
        return new Date(year, month, day);
    };

    window.getPolishHolidays = (year) => {
        const holidays = new Map();
        const addDate = (date, name) => holidays.set(formatKey(date), name);

        [
            [1, 1, 'Nowy Rok'],
            [1, 6, 'Trzech Króli'],
            [5, 1, 'Święto Pracy'],
            [5, 3, 'Święto Narodowe Trzeciego Maja'],
            [8, 15, 'Wniebowzięcie Najświętszej Maryi Panny'],
            [11, 1, 'Wszystkich Świętych'],
            [11, 11, 'Dzień Niepodległości'],
            [12, 25, 'Boże Narodzenie'],
            [12, 26, 'Boże Narodzenie'],
        ].forEach(([month, day, name]) => addDate(new Date(year, month - 1, day), name));
        if (year >= 2025) {
            addDate(new Date(year, 11, 24), 'Wigilia Bożego Narodzenia');
        }

        const easterSunday = computeEasterSunday(year);
        const offsetFromEaster = (days) => new Date(easterSunday.getFullYear(), easterSunday.getMonth(), easterSunday.getDate() + days);
        addDate(offsetFromEaster(1), 'Wielkanoc');
        addDate(offsetFromEaster(60), 'Boże Ciało');

        return holidays;
    };
})();
