/**
 * Dates and times in each person's own time zone and format (display only).
 *
 * On every web page, whatever its layout: in the app's scripts (public/js, the
 * bundle), and added before </body> on any other page by
 * Http\Middleware\InjectLocalTimeScript (settings local_time_script,
 * local_time_exclude; a page opts out with <meta name="iq-local-time" content="off">).
 *
 * 1. Stores the device's time zone and date format in cookies (iq_tz
 *    "Asia/Kolkata", iq_fmt "dmy-12"), so the server shows times that way
 *    (foundation LocalTime). Set on every page, so a new session or a trip to
 *    another country is picked up straight away.
 * 2. On a visitor's first page the server doesn't know them yet: the times it
 *    marked (<time data-local="style" datetime="...Z">, LocalTime::html) are
 *    rewritten here in the browser's own zone and format.
 */
(function () {
    // Once per page (it can arrive both in the bundle and on its own).
    if (window.iqLocalTime) return;
    window.iqLocalTime = true;

    var secure = location.protocol === 'https:' ? '; Secure' : '';
    var setCookie = function (name, value) {
        document.cookie = name + '=' + encodeURIComponent(value) + '; path=/; max-age=31536000; SameSite=Lax' + secure;
    };
    var tz, order = 'dmy', clock = '12';
    try {
        tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (tz) setCookie('iq_tz', tz);
        // Which comes first in this device's dates: day, month or year (3 Jan 2027 → day).
        var first = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
            .formatToParts(new Date(2027, 0, 3)).map(function (p) { return p.type; })
            .filter(function (t) { return t === 'day' || t === 'month' || t === 'year'; })[0];
        order = first === 'year' ? 'ymd' : (first === 'month' ? 'mdy' : 'dmy');
        var cycle = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle;
        clock = cycle === 'h23' || cycle === 'h24' ? '24' : '12';
        setCookie('iq_fmt', order + '-' + clock);
    } catch (e) {
        return; // No Intl: the server's text stays.
    }

    var two = function (n) { return ('0' + n).slice(-2); };
    var parts = function (date, options) {
        var out = {};
        new Intl.DateTimeFormat('en-US', Object.assign({ timeZone: tz }, options)).formatToParts(date)
            .forEach(function (p) { out[p.type] = p.value; });
        return out;
    };
    // The same styles as foundation LocalTime::style(), in this device's order and clock.
    var format = function (date, style, withZone) {
        var s = parts(date, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
        var l = parts(date, { weekday: 'long', month: 'long' });
        var m = parts(date, { month: '2-digit' }).month;
        var day = String(parseInt(s.day, 10)), hour = parseInt(s.hour, 10) % 24;
        var time = clock === '24' ? two(hour) + ':' + s.minute : ((hour % 12) || 12) + ':' + s.minute + ' ' + (hour < 12 ? 'AM' : 'PM');
        var date_ = order === 'mdy' ? s.month + ' ' + day + ', ' + s.year : (order === 'ymd' ? s.year + '-' + m + '-' + two(day) : day + ' ' + s.month + ' ' + s.year);
        var short = order === 'mdy' ? s.month + ' ' + day : (order === 'ymd' ? m + '-' + two(day) : day + ' ' + s.month);
        var long = order === 'mdy' ? l.month + ' ' + day + ', ' + s.year : (order === 'ymd' ? date_ : day + ' ' + l.month + ' ' + s.year);
        var longday = l.weekday + ', ' + (order === 'mdy' ? l.month + ' ' + day : (order === 'ymd' ? m + '-' + two(day) : day + ' ' + l.month));
        var styles = {
            month: s.month, daynum: day, time: time, date: date_, day: s.weekday + ', ' + date_, short: short, long: long, longday: longday,
            datetime: date_ + ', ' + time, daytime: s.weekday + ', ' + date_ + ' · ' + time, shorttime: short + ', ' + time
        };
        var text = styles[style] || styles.datetime;
        if (withZone) {
            var zone = parts(date, { timeZoneName: 'short' }).timeZoneName;
            if (zone) text += ' ' + zone;
        }
        return text;
    };
    var run = function () {
        document.querySelectorAll('time[data-local][datetime]').forEach(function (el) {
            var date = new Date(el.getAttribute('datetime'));
            if (!isNaN(date)) el.textContent = format(date, el.getAttribute('data-local'), el.hasAttribute('data-zone'));
        });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
    // Times added later (e.g. a list's "Load more" cards): call window.iqLocalTimeRun().
    window.iqLocalTimeRun = run;
})();
