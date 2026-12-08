import { useEffect, useState } from 'react';
import { api } from '../services/api';

export type NotificationPerson = { phone: string; code: string; opens?: number };

const rows = (response: any): any[] =>
  [response?.data?.data?.items, response?.data?.items, response?.data?.data?.data?.items]
    .find(Array.isArray) ?? [];
const openedAt = (row: any) => String(row.opened_at || row.created_at || '');
const datePart = (value?: string) => value?.slice(0, 10) ?? '';
const identity = (row: any) => String(row.phone || row.reader_id || row.client_session_id || '');
const person = (row: any): NotificationPerson => ({ phone: row.phone || 'Sin teléfono', code: row.code || row.code_bbva || 'Sin banca' });
const platformOf = (row: any) => {
  const value = String(row.platform || '').toLowerCase();
  return value === 'ios' ? 'iOS' : value === 'android' ? 'Android' : 'Otra';
};

export const notificationText = (row: any) => String(
  row.article_title || row.notification_title || row.title || row.notification_body
  || row.notification_description || row.description || row.body || row.message
  || [row.section_name, row.category_name].filter(Boolean).join(' · ')
  || 'Notificación sin título',
).trim();

export const READER_TYPE_LABELS: Record<string, string> = {
  'wealth-planning': 'Wealth Planning',
  'banca-privada': 'Banca Privada',
  uhn: 'UHN',
};
export const WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

const bounds = (period: string) => {
  const now = new Date();
  const [mode, yearText, monthText] = period.split(':');
  const year = Number(yearText) || now.getFullYear();
  if (mode === 'year') return { from: `${year}-01-01`, to: year === now.getFullYear() ? now.toISOString().slice(0, 10) : `${year}-12-31`, mode };
  const parsed = Number(monthText);
  const month = Number.isInteger(parsed) && parsed >= 0 && parsed <= 11 ? parsed : now.getMonth();
  const current = year === now.getFullYear() && month === now.getMonth();
  return {
    from: `${year}-${String(month + 1).padStart(2, '0')}-01`,
    to: current ? now.toISOString().slice(0, 10) : `${year}-${String(month + 1).padStart(2, '0')}-${String(new Date(year, month + 1, 0).getDate()).padStart(2, '0')}`,
    mode: 'month',
  };
};

const periodDays = (from: string, to: string) => {
  const result: string[] = [];
  const cursor = new Date(`${from}T12:00:00`);
  const end = new Date(`${to}T12:00:00`);
  while (cursor <= end) { result.push(cursor.toISOString().slice(0, 10)); cursor.setDate(cursor.getDate() + 1); }
  return result;
};

/** Agrupa filas por una clave y cuenta aperturas y usuarios únicos. */
const groupBy = (items: any[], keyOf: (row: any) => string) => {
  const map = new Map<string, { name: string; opens: number; users: Map<string, NotificationPerson> }>();
  items.forEach((row) => {
    const name = keyOf(row);
    const current = map.get(name) ?? { name, opens: 0, users: new Map() };
    current.opens += 1;
    const id = identity(row);
    if (id) current.users.set(id, person(row));
    map.set(name, current);
  });
  return [...map.values()]
    .map((item) => ({ name: item.name, opens: item.opens, uniqueUsers: item.users.size, users: [...item.users.values()] }))
    .sort((a, b) => b.opens - a.opens);
};

export const useNotificationsData = () => {
  const now = new Date();
  const [period] = useState(() => {
    const fallback = `month:${now.getFullYear()}:${now.getMonth()}`;
    if (typeof window === 'undefined') return fallback;
    return new URLSearchParams(window.location.search).get('period') || fallback;
  });
  const [state, setState] = useState<any>({ loading: true, error: '', data: null });

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const range = bounds(period);
        const payload = { date_from: range.from, date_to: range.to, all: true, max_all: 20000 };
        const notifications = rows(await api.post('/analytics/query/notifications', payload));

        // Ranking por notificación
        const notificationMap = new Map<string, any>();
        notifications.forEach((row) => {
          const notificationId = row.notification_id == null ? '' : String(row.notification_id);
          // Solo textos visibles: título del artículo o texto de la notificación, nunca IDs.
          const title = notificationText(row);
          const description = String(row.notification_body || row.notification_description || row.description || row.body || row.message || '').trim();
          const key = title.toLowerCase();
          const current = notificationMap.get(key) ?? {
            key, title, description, sends: new Set<string>(),
            section: row.section_name || 'Sin sección',
            category: row.category_name || 'Sin categoría',
            opens: 0, ios: 0, android: 0, users: new Map<string, NotificationPerson>(),
            firstOpen: '', lastOpen: '', byDay: new Map<string, number>(),
          };
          current.opens += 1;
          if (notificationId) current.sends.add(notificationId);
          if (!current.description && description) current.description = description;
          const platform = platformOf(row);
          if (platform === 'iOS') current.ios += 1;
          if (platform === 'Android') current.android += 1;
          const id = identity(row);
          if (id) {
            const user = current.users.get(id) ?? { ...person(row), opens: 0 };
            user.opens = (user.opens ?? 0) + 1;
            current.users.set(id, user);
          }
          const at = openedAt(row);
          if (at && (!current.firstOpen || at < current.firstOpen)) current.firstOpen = at;
          if (at && at > current.lastOpen) current.lastOpen = at;
          const day = datePart(at);
          if (day) current.byDay.set(day, (current.byDay.get(day) ?? 0) + 1);
          notificationMap.set(key, current);
        });
        const notificationRanking = [...notificationMap.values()].map((item) => {
          const firstDay = datePart(item.firstOpen);
          const firstDayOpens = item.byDay.get(firstDay) ?? 0;
          const users = [...item.users.values()].sort((a: any, b: any) => (b.opens ?? 0) - (a.opens ?? 0));
          return {
            key: item.key, title: item.title, description: item.description, sends: Math.max(item.sends.size, 1), section: item.section, category: item.category,
            opens: item.opens, uniqueUsers: users.length, ios: item.ios, android: item.android,
            reopenRate: users.length ? Math.round(((item.opens - users.length) / item.opens) * 100) : 0,
            firstDayShare: item.opens ? Math.round((firstDayOpens / item.opens) * 100) : 0,
            firstOpen: item.firstOpen, lastOpen: item.lastOpen, activeDays: item.byDay.size,
            users,
          };
        }).sort((a, b) => b.uniqueUsers - a.uniqueUsers || b.opens - a.opens);

        // Usuarios que abren notificaciones
        const userMap = new Map<string, any>();
        notifications.forEach((row) => {
          const id = identity(row);
          if (!id) return;
          const current = userMap.get(id) ?? {
            ...person(row), readerType: READER_TYPE_LABELS[row.reader_type] || row.reader_type || 'Sin tipo',
            platform: platformOf(row), opens: 0, notifications: new Set<string>(), lastOpen: '',
          };
          current.opens += 1;
          current.notifications.add(notificationText(row).toLowerCase());
          const at = openedAt(row);
          if (at > current.lastOpen) current.lastOpen = at;
          userMap.set(id, current);
        });
        const userRanking = [...userMap.values()]
          .map((item) => ({ phone: item.phone, code: item.code, readerType: item.readerType, platform: item.platform, opens: item.opens, notifications: item.notifications.size, lastOpen: item.lastOpen }))
          .sort((a, b) => b.opens - a.opens);

        // Tendencia diaria
        const dailyOpens = periodDays(range.from, range.to).map((date) => {
          const dayRows = notifications.filter((row) => datePart(openedAt(row)) === date);
          const users = new Map<string, NotificationPerson>();
          dayRows.forEach((row) => { const id = identity(row); if (id) users.set(id, person(row)); });
          return { date, opens: dayRows.length, uniqueUsers: users.size, users: [...users.values()] };
        });

        // Hora del día y día de la semana
        const hourly = Array.from({ length: 24 }, (_, hour) => ({ hour, label: `${String(hour).padStart(2, '0')}:00`, opens: 0 }));
        const weekdays = WEEKDAYS.map((name, day) => ({ day, name, opens: 0 }));
        const heatmap = WEEKDAYS.map((name) => ({ name, hours: Array(24).fill(0) as number[] }));
        notifications.forEach((row) => {
          const at = openedAt(row);
          const date = new Date(at.replace(' ', 'T'));
          if (Number.isNaN(date.getTime())) return;
          const hour = date.getHours();
          const day = date.getDay();
          hourly[hour].opens += 1;
          weekdays[day].opens += 1;
          heatmap[day].hours[hour] += 1;
        });
        // Lunes primero
        const weekdaysOrdered = [...weekdays.slice(1), weekdays[0]];
        const heatmapOrdered = [...heatmap.slice(1), heatmap[0]];

        const platforms = groupBy(notifications, platformOf);
        const readerTypes = groupBy(notifications, (row) => READER_TYPE_LABELS[row.reader_type] || row.reader_type || 'Sin tipo');
        const banks = groupBy(notifications, (row) => row.code || row.code_bbva || 'Sin banca');
        const sections = groupBy(notifications, (row) => row.section_name || 'Sin sección');
        const categories = groupBy(notifications, (row) => row.category_name || 'Sin categoría');
        const appVersions = groupBy(notifications, (row) => row.app_version || 'Sin versión').slice(0, 10);

        const uniqueUsers = userRanking.length;
        const peakHour = [...hourly].sort((a, b) => b.opens - a.opens)[0];
        const peakDay = [...weekdays].sort((a, b) => b.opens - a.opens)[0];
        const recurrentUsers = userRanking.filter((item) => item.notifications > 1).length;

        if (mounted) setState({
          loading: false, error: '', data: {
            period: range,
            notificationRanking, userRanking, dailyOpens,
            hourly, weekdays: weekdaysOrdered, heatmap: heatmapOrdered,
            platforms, readerTypes, banks, sections, categories, appVersions,
            metrics: {
              totalOpens: notifications.length,
              uniqueUsers,
              notifications: notificationRanking.length,
              opensPerUser: uniqueUsers ? notifications.length / uniqueUsers : 0,
              recurrentUsers,
              recurrentShare: uniqueUsers ? Math.round((recurrentUsers / uniqueUsers) * 100) : 0,
              mostOpened: notificationRanking[0] ?? null,
              peakHour: peakHour?.opens ? peakHour : null,
              peakDay: peakDay?.opens ? peakDay : null,
            },
          },
        });
      } catch (error: any) {
        if (mounted) setState({ loading: false, data: null, error: error?.response?.data?.message || error?.message || 'No se pudieron cargar las notificaciones.' });
      }
    };
    load();
    return () => { mounted = false; };
  }, [period]);
  return state;
};
