const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'assets', 'grafik.js'), 'utf8');
const start = source.indexOf('const renderCalendarWeekTimeline =');
const end = source.indexOf('const getNextScheduledService =', start);
assert.ok(start >= 0 && end > start, 'Nie znaleziono widoku taśmy czasu.');

class Element {
    constructor(tagName) {
        this.tagName = tagName;
        this.children = [];
        this.style = {};
        this.dataset = {};
        this.attributes = {};
        this.listeners = {};
        this.classes = new Set();
        this.classList = {
            add: (...names) => names.forEach((name) => this.classes.add(name)),
            remove: (...names) => names.forEach((name) => this.classes.delete(name)),
            toggle: (name, enabled) => enabled ? this.classes.add(name) : this.classes.delete(name),
        };
    }

    set className(value) {
        this.classes = new Set(value.split(/\s+/).filter(Boolean));
    }

    get className() {
        return [...this.classes].join(' ');
    }

    setAttribute(name, value) {
        this.attributes[name] = String(value);
    }

    getAttribute(name) {
        return this.attributes[name];
    }

    append(...elements) {
        this.children.push(...elements);
    }

    appendChild(element) {
        this.append(element);
    }

    replaceChildren(...elements) {
        this.children = elements;
    }

    addEventListener(name, callback) {
        this.listeners[name] = callback;
    }
}

const dateKey = (date) => [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
].join('-');
const bounds = (date, startTime, endTime) => {
    const startDate = new Date(`${date}T${startTime}`);
    const endDate = new Date(`${date}T${endTime}`);
    if (endDate <= startDate) endDate.setDate(endDate.getDate() + 1);
    return { start: startDate, end: endDate };
};
const segment = (value, dayStart, dayEnd) => {
    if (!value || value.end <= dayStart || value.start >= dayEnd) return null;
    return {
        startMinute: Math.max(0, (value.start - dayStart) / 60000),
        endMinute: Math.min(1440, (value.end - dayStart) / 60000),
    };
};
const makeRenderer = (compact) => {
    const grid = new Element('div');
    const layout = new Element('div');
    const weekdays = new Element('div');
    const renders = [];
    const create = new Function(
        'document', 'mobileCalendarQuery', 'calendarGrid', 'formatCalendarDate',
        'parseServiceBounds', 'getTimelineBounds', 'getTimelineDaySegment',
        'formatTimelineTime', 'updateTimelineNowIndicator', 'renderCalendar',
        `${source.slice(start, end)}
        let selectedCalendarDate = '2026-12-13';
        return { renderCalendarWeekTimeline, getSelectedDate: () => selectedCalendarDate };`
    );
    const renderer = create(
        {
            createElement: (tag) => new Element(tag),
            querySelector: () => layout,
            getElementById: () => weekdays,
        },
        { matches: compact },
        grid,
        dateKey,
        (service) => bounds(service.Data, service.godzina_rozpoczecia, service.godzina_zakoczenia),
        bounds,
        segment,
        (minute) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`,
        () => {},
        (mode) => renders.push(mode)
    );
    return { ...renderer, grid, renders };
};
const service = (date, startTime, endTime, name) => ({
    Data: date,
    godzina_rozpoczecia: startTime,
    godzina_zakoczenia: endTime,
    nazwa_sluzby: name,
    firma: 'Test',
});
const services = {
    '2026-12-12': [service('2026-12-12', '23:50', '00:10', 'Nocna')],
    '2026-12-13': [
        service('2026-12-13', '18:00', '18:15', 'Pierwsza'),
        service('2026-12-13', '18:15', '18:30', 'Druga'),
    ],
};

const compact = makeRenderer(true);
compact.renderCalendarWeekTimeline(new Date('2026-12-07T00:00:00'), services, new Map(), {});
const timeline = compact.grid.children[1];
const sunday = timeline.children[0].children.find((row) => row.dataset.date === '2026-12-13');
const track = sunday.children[1];
const buttons = track.children.filter((child) => child.className === 'calendar-timeline-hit-target');
const labels = track.children.filter((child) => child.className === 'calendar-timeline-short-label');
assert.equal(buttons.length, 3);
assert.deepEqual(labels.map((label) => label.textContent), ['Nocna', 'Pierwsza', 'Druga']);
assert.equal(new Set(buttons.map((button) => button.style.top)).size, 3, 'Pola dotykowe nie mogą się nakładać.');
for (const button of buttons) {
    assert.match(button.style.width, /^max\(44px,/);
    assert.match(button.style.left, /^clamp\(0px,/);
    assert.equal(track.children[track.children.indexOf(button) - 1].getAttribute('aria-hidden'), 'true');
}
assert.match(buttons[0].getAttribute('aria-label'), /kontynuuje z poprzedniego dnia/);
labels[0].listeners.click({ stopPropagation() {} });
assert.equal(compact.getSelectedDate(), '2026-12-12');
buttons[2].listeners.click({ stopPropagation() {} });
assert.equal(compact.getSelectedDate(), '2026-12-13');
assert.deepEqual(compact.renders, ['push', 'push']);

const desktop = makeRenderer(false);
desktop.renderCalendarWeekTimeline(new Date('2026-12-07T00:00:00'), services, new Map(), {});
const desktopSunday = desktop.grid.children[0].children[0].children.find((row) => row.dataset.date === '2026-12-13');
const desktopButtons = desktopSunday.children[1].children.filter((child) => child.tagName === 'button');
assert.equal(desktopButtons.length, 3);
assert.equal(new Set(desktopButtons.map((button) => button.style.top)).size, 1, 'Rozłączne służby na desktopie powinny pozostać w jednym wierszu.');

console.log('Testy mobilnej i desktopowej taśmy czasu zakończone powodzeniem.');
