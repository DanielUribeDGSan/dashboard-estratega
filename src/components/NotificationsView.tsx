import React, { useState } from 'react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { BellRing, CalendarDays, Clock, Repeat, Smartphone, Trophy, Users, X } from 'lucide-react';
import { Card } from './ui/Card';
import { useNotificationsData } from '../hooks/useNotificationsData';
import { useChartLabelWidth } from '../hooks/useChartLabelWidth';
import { useRegisterDashboardExport } from './layout/DashboardExportContext';

const PALETTE = ['#001391', '#0c6dff', '#2dcccd', '#7a4ce0', '#f35b74', '#f8a541'];
const fmt = (value: number) => Number(value || 0).toLocaleString('es-MX');
const shortDate = (value: string) => {
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: 'short' }).format(date);
};
const dateTime = (value: string) => {
  const date = new Date(String(value).replace(' ', 'T'));
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(date);
};
const truncate = (value: unknown, max = 55) => {
  const text = String(value ?? '');
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
};

const RankingTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return <div className="max-w-sm rounded-xl bg-white p-4 text-xs shadow-xl ring-1 ring-slate-100">
    <b className="text-[#001391]">{point.title ?? point.name}</b>
    {point.section && <p className="mt-1 text-slate-500">{point.section} · {point.category}</p>}
    <p className="mt-2 flex justify-between gap-5"><span>Aperturas</span><b>{fmt(point.opens)}</b></p>
    <p className="flex justify-between gap-5"><span>Usuarios únicos</span><b>{fmt(point.uniqueUsers)}</b></p>
    {point.ios != null && <p className="flex justify-between gap-5"><span>iOS / Android</span><b>{fmt(point.ios)} / {fmt(point.android)}</b></p>}
    <p className="mt-2 text-[#0c6dff]">Clic para ver quién la abrió</p>
  </div>;
};

const Detail = ({ detail, close }: any) => detail ? <div className="fixed inset-0 z-50 grid place-items-center bg-[#001391]/25 p-4 backdrop-blur-sm" onClick={close}>
  <div className="max-h-[75vh] w-full max-w-lg overflow-auto rounded-3xl bg-white p-6 shadow-2xl" onClick={(event) => event.stopPropagation()}>
    <div className="mb-4 flex justify-between gap-3">
      <div><p className="text-xs font-bold uppercase text-[#0c6dff]">{detail.label}</p><h2 className="text-xl font-semibold text-[#001391]">{detail.title}</h2>
        {detail.subtitle && <p className="mt-1 text-xs text-slate-500">{detail.subtitle}</p>}</div>
      <button aria-label="Cerrar" onClick={close}><X /></button>
    </div>
    <div className="space-y-2">{detail.users?.map((item: any, index: number) => <div key={index} className="flex justify-between gap-3 rounded-xl bg-slate-50 p-3 text-sm">
      <span>{item.phone}</span><span className="flex gap-4"><b>{item.code}</b>{item.opens != null && <span className="text-slate-500">{item.opens} {item.opens === 1 ? 'apertura' : 'aperturas'}</span>}</span>
    </div>)}</div>
  </div>
</div> : null;

const ChartCard = ({ title, subtitle, children, className = '', height = 'min-h-[300px]' }: any) => <Card className={`flex min-h-[410px] min-w-0 flex-col ${className}`}>
  <h2 className="text-lg font-semibold text-[#001391]">{title}</h2><p className="mb-5 mt-1 text-xs text-slate-500">{subtitle}</p><div className={`${height} min-w-0 flex-1`}>{children}</div>
</Card>;

const Donut = ({ data }: { data: any[] }) => {
  const total = data.reduce((sum, item) => sum + item.opens, 0) || 1;
  return <div className="flex h-full flex-col">
    <div className="min-h-[200px] flex-1"><ResponsiveContainer width="100%" height="100%"><PieChart>
      <Pie data={data} dataKey="opens" nameKey="name" innerRadius="55%" outerRadius="85%" paddingAngle={2}>
        {data.map((_, index) => <Cell key={index} fill={PALETTE[index % PALETTE.length]} />)}
      </Pie>
      <Tooltip formatter={(value: any, name: any) => [`${fmt(value)} aperturas`, name]} />
    </PieChart></ResponsiveContainer></div>
    <div className="mt-3 space-y-2">{data.map((item, index) => <div key={item.name} className="flex items-center justify-between gap-3 text-sm">
      <span className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: PALETTE[index % PALETTE.length] }} />{item.name}</span>
      <span className="text-slate-500"><b className="text-slate-800">{Math.round((item.opens / total) * 100)}%</b> · {fmt(item.uniqueUsers)} usuarios</span>
    </div>)}</div>
  </div>;
};

const Heatmap = ({ data }: { data: Array<{ name: string; hours: number[] }> }) => {
  const max = Math.max(1, ...data.flatMap((row) => row.hours));
  return <div className="overflow-x-auto">
    <div className="min-w-[640px]">
      <div className="grid grid-cols-[44px_repeat(24,minmax(0,1fr))] gap-1 text-[10px] text-slate-400">
        <span />{Array.from({ length: 24 }, (_, hour) => <span key={hour} className="text-center">{hour % 3 === 0 ? hour : ''}</span>)}
      </div>
      {data.map((row) => <div key={row.name} className="mt-1 grid grid-cols-[44px_repeat(24,minmax(0,1fr))] gap-1">
        <span className="text-xs font-medium text-slate-500">{row.name}</span>
        {row.hours.map((value, hour) => <div key={hour} title={`${row.name} ${String(hour).padStart(2, '0')}:00 · ${value} aperturas`}
          className="aspect-square rounded-[4px]" style={{ background: value ? `rgba(12,109,255,${0.12 + (value / max) * 0.88})` : '#f1f4f9' }} />)}
      </div>)}
      <div className="mt-4 flex items-center justify-end gap-2 text-[11px] text-slate-500"><span>Menos</span>
        {[0.12, 0.35, 0.6, 0.85, 1].map((alpha) => <span key={alpha} className="size-3 rounded-[3px]" style={{ background: `rgba(12,109,255,${alpha})` }} />)}<span>Más</span></div>
    </div>
  </div>;
};

const HBar = ({ data, color, labelWidth, onPick }: any) => <ResponsiveContainer width="100%" height="100%">
  <BarChart data={data} layout="vertical" onClick={(state: any) => onPick?.(state?.activePayload?.[0]?.payload)} margin={{ left: 0, right: 16 }}>
    <CartesianGrid horizontal={false} stroke="#eef1f6" />
    <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} />
    <YAxis type="category" dataKey="name" width={labelWidth} tickFormatter={(value) => truncate(value, labelWidth < 150 ? 14 : 28)} axisLine={false} tickLine={false} />
    <Tooltip content={<RankingTooltip />} cursor={{ fill: '#f5f7fb' }} />
    <Bar dataKey="opens" fill={color} radius={[0, 7, 7, 0]} className="cursor-pointer" />
  </BarChart>
</ResponsiveContainer>;

export const NotificationsView: React.FC = () => {
  const { loading, error, data } = useNotificationsData();
  useRegisterDashboardExport(data);
  const [detail, setDetail] = useState<any>(null);
  const [showAllUsers, setShowAllUsers] = useState(false);
  const labelWidth = useChartLabelWidth(420, 260, 105);
  const smallLabelWidth = useChartLabelWidth(170, 140, 100);
  if (loading) return <div className="grid min-h-[65vh] place-items-center text-[#001391]">Preparando notificaciones…</div>;
  if (error || !data) return <Card className="mx-auto mt-20 max-w-xl text-center">{error}</Card>;

  const { metrics } = data;
  const openNotification = (point: any) => point && setDetail({
    label: 'Usuarios que abrieron la notificación', title: point.title,
    subtitle: [point.section, point.category].filter(Boolean).join(' · '), users: point.users,
  });
  const openGroup = (label: string) => (point: any) => point && setDetail({ label, title: point.name, users: point.users });
  const topNotifications = data.notificationRanking.slice(0, 15).map((item: any) => ({ ...item, name: item.title }));
  const usersToShow = showAllUsers ? data.userRanking : data.userRanking.slice(0, 15);

  return <div className="space-y-6 pb-8">
    <div><h1 className="text-2xl font-semibold text-[#001391]">Notificaciones</h1><p className="mt-1 text-sm text-slate-500">Aperturas de notificaciones push del {shortDate(data.period.from)} al {shortDate(data.period.to)}</p></div>
    {metrics.totalOpens === 0 ? <Card className="grid min-h-[420px] place-items-center text-center"><div><BellRing className="mx-auto text-blue-200" size={44} /><h2 className="mt-4 text-xl font-semibold text-[#001391]">No hay aperturas de notificaciones en este periodo</h2></div></Card> : <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ['Aperturas totales', fmt(metrics.totalOpens), `${fmt(metrics.notifications)} notificaciones distintas`, BellRing],
          ['Usuarios que abren', fmt(metrics.uniqueUsers), `${metrics.opensPerUser.toFixed(1)} aperturas por usuario`, Users],
          ['Más abierta', fmt(metrics.mostOpened?.uniqueUsers ?? 0), metrics.mostOpened ? `usuarios · ${metrics.mostOpened.title}` : 'Sin datos', Trophy],
          ['Usuarios recurrentes', `${metrics.recurrentShare}%`, `${fmt(metrics.recurrentUsers)} abrieron más de una notificación`, Repeat],
          ['Hora pico', metrics.peakHour?.label ?? '—', metrics.peakHour ? `${fmt(metrics.peakHour.opens)} aperturas a esa hora` : 'Sin datos', Clock],
          ['Día con más aperturas', metrics.peakDay?.name ?? '—', metrics.peakDay ? `${fmt(metrics.peakDay.opens)} aperturas` : 'Sin datos', CalendarDays],
          ['iOS', fmt(data.platforms.find((item: any) => item.name === 'iOS')?.opens ?? 0), `${fmt(data.platforms.find((item: any) => item.name === 'iOS')?.uniqueUsers ?? 0)} usuarios`, Smartphone],
          ['Android', fmt(data.platforms.find((item: any) => item.name === 'Android')?.opens ?? 0), `${fmt(data.platforms.find((item: any) => item.name === 'Android')?.uniqueUsers ?? 0)} usuarios`, Smartphone],
        ].map(([label, value, caption, Icon]: any) => <Card key={label}><div className="flex justify-between"><p className="text-xs font-bold uppercase text-slate-500">{label}</p><Icon size={18} className="text-[#0c6dff]" /></div><p className="mt-3 text-3xl font-semibold">{value}</p><p className="mt-2 line-clamp-2 text-xs text-slate-500">{caption}</p></Card>)}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <ChartCard className="xl:col-span-12" title="Notificaciones más abiertas" subtitle="Top 15 por usuarios únicos; clic en una barra para ver quién la abrió.">
          <div style={{ height: Math.max(300, topNotifications.length * 34) }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topNotifications} layout="vertical" onClick={(state: any) => openNotification(state?.activePayload?.[0]?.payload)} margin={{ left: 0, right: 16 }}>
                <CartesianGrid horizontal={false} stroke="#eef1f6" />
                <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" width={labelWidth} tickFormatter={(value) => truncate(value, labelWidth < 150 ? 14 : labelWidth < 300 ? 30 : 55)} axisLine={false} tickLine={false} />
                <Tooltip content={<RankingTooltip />} cursor={{ fill: '#f5f7fb' }} />
                <Legend formatter={(value) => value === 'uniqueUsers' ? 'Usuarios únicos' : 'Aperturas'} />
                <Bar dataKey="uniqueUsers" fill="#001391" radius={[0, 7, 7, 0]} className="cursor-pointer" />
                <Bar dataKey="opens" fill="#2dcccd" radius={[0, 7, 7, 0]} className="cursor-pointer" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard className="xl:col-span-8" title="Aperturas por día" subtitle="Aperturas totales y usuarios únicos que abrieron alguna notificación cada día.">
          <ResponsiveContainer width="100%" height="100%"><AreaChart data={data.dailyOpens} onClick={(state: any) => { const point = state?.activePayload?.[0]?.payload; if (point?.users?.length) setDetail({ label: 'Usuarios que abrieron notificaciones', title: shortDate(point.date), users: point.users }); }}>
            <defs><linearGradient id="notificationOpens" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f35b74" stopOpacity=".28" /><stop offset="1" stopColor="#f35b74" stopOpacity=".02" /></linearGradient></defs>
            <CartesianGrid vertical={false} stroke="#eef1f6" /><XAxis dataKey="date" tickFormatter={shortDate} minTickGap={24} axisLine={false} tickLine={false} /><YAxis allowDecimals={false} axisLine={false} tickLine={false} />
            <Tooltip labelFormatter={(value) => shortDate(String(value))} formatter={(value: any, name: any) => [fmt(value), name === 'opens' ? 'Aperturas' : 'Usuarios únicos']} />
            <Legend formatter={(value) => value === 'opens' ? 'Aperturas' : 'Usuarios únicos'} />
            <Area type="monotone" dataKey="opens" stroke="#f35b74" fill="url(#notificationOpens)" strokeWidth={3} />
            <Area type="monotone" dataKey="uniqueUsers" stroke="#001391" fill="transparent" strokeWidth={2} />
          </AreaChart></ResponsiveContainer>
        </ChartCard>
        <ChartCard className="xl:col-span-4" title="Plataforma" subtitle="Dispositivo desde el que se abrieron las notificaciones."><Donut data={data.platforms} /></ChartCard>

        <ChartCard className="xl:col-span-8" title="¿A qué hora abren las notificaciones?" subtitle="Aperturas por hora del día; útil para decidir el horario de envío.">
          <ResponsiveContainer width="100%" height="100%"><BarChart data={data.hourly}>
            <CartesianGrid vertical={false} stroke="#eef1f6" /><XAxis dataKey="label" interval={2} axisLine={false} tickLine={false} /><YAxis allowDecimals={false} axisLine={false} tickLine={false} />
            <Tooltip formatter={(value: any) => [fmt(value), 'Aperturas']} cursor={{ fill: '#f5f7fb' }} />
            <Bar dataKey="opens" radius={[6, 6, 0, 0]}>{data.hourly.map((item: any) => <Cell key={item.hour} fill={item.hour === metrics.peakHour?.hour ? '#f35b74' : '#0c6dff'} />)}</Bar>
          </BarChart></ResponsiveContainer>
        </ChartCard>
        <ChartCard className="xl:col-span-4" title="Día de la semana" subtitle="Aperturas acumuladas por día de la semana.">
          <ResponsiveContainer width="100%" height="100%"><BarChart data={data.weekdays}>
            <CartesianGrid vertical={false} stroke="#eef1f6" /><XAxis dataKey="name" axisLine={false} tickLine={false} /><YAxis allowDecimals={false} axisLine={false} tickLine={false} />
            <Tooltip formatter={(value: any) => [fmt(value), 'Aperturas']} cursor={{ fill: '#f5f7fb' }} />
            <Bar dataKey="opens" radius={[6, 6, 0, 0]}>{data.weekdays.map((item: any) => <Cell key={item.day} fill={item.day === metrics.peakDay?.day ? '#f35b74' : '#7a4ce0'} />)}</Bar>
          </BarChart></ResponsiveContainer>
        </ChartCard>

        <Card className="min-w-0 xl:col-span-12">
          <h2 className="text-lg font-semibold text-[#001391]">Mapa de calor: día y hora</h2>
          <p className="mb-5 mt-1 text-xs text-slate-500">Cruce de día de la semana y hora de apertura; los tonos más intensos son los mejores momentos.</p>
          <Heatmap data={data.heatmap} />
        </Card>

        <ChartCard className="xl:col-span-4" title="Tipo de lector" subtitle="Aperturas según el perfil del usuario."><Donut data={data.readerTypes} /></ChartCard>
        <ChartCard className="xl:col-span-4" title="Banca" subtitle="Aperturas por banca; clic para ver sus usuarios."><HBar data={data.banks} color="#001391" labelWidth={smallLabelWidth} onPick={openGroup('Usuarios de la banca')} /></ChartCard>
        <ChartCard className="xl:col-span-4" title="Sección y categoría" subtitle="Contenido al que llevan las notificaciones abiertas.">
          <div className="grid h-full grid-rows-2 gap-4">
            <HBar data={data.sections} color="#0c6dff" labelWidth={smallLabelWidth} onPick={openGroup('Usuarios por sección')} />
            <HBar data={data.categories} color="#2dcccd" labelWidth={smallLabelWidth} onPick={openGroup('Usuarios por categoría')} />
          </div>
        </ChartCard>

        <Card className="min-w-0 xl:col-span-12">
          <h2 className="text-lg font-semibold text-[#001391]">Detalle por notificación</h2>
          <p className="mb-5 mt-1 text-xs text-slate-500">Todas las notificaciones abiertas en el periodo; clic en una fila para ver sus usuarios.</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="border-b text-xs uppercase text-slate-500"><tr>
                <th className="py-3 pr-4">Notificación</th><th className="pr-4">Sección · Categoría</th><th className="pr-4 text-right">Usuarios</th><th className="pr-4 text-right">Aperturas</th>
                <th className="pr-4 text-right">iOS / Android</th><th className="pr-4 text-right">Reaperturas</th><th className="pr-4 text-right">Primer día</th><th className="pr-4">Primera apertura</th><th>Última apertura</th>
              </tr></thead>
              <tbody>{data.notificationRanking.map((item: any) => <tr key={item.key} onClick={() => openNotification(item)} className="cursor-pointer border-b border-slate-100 hover:bg-slate-50">
                <td className="max-w-xs py-3 pr-4 font-medium text-[#001391]">{item.title}{item.description && <p className="line-clamp-1 text-xs font-normal text-slate-500">{item.description}</p>}</td>
                <td className="pr-4 text-slate-500">{item.section} · {item.category}</td>
                <td className="pr-4 text-right font-semibold">{fmt(item.uniqueUsers)}</td>
                <td className="pr-4 text-right">{fmt(item.opens)}</td>
                <td className="pr-4 text-right text-slate-500">{fmt(item.ios)} / {fmt(item.android)}</td>
                <td className="pr-4 text-right text-slate-500" title="Porcentaje de aperturas repetidas por el mismo usuario">{item.reopenRate}%</td>
                <td className="pr-4 text-right text-slate-500" title="Porcentaje de aperturas ocurridas el primer día">{item.firstDayShare}%</td>
                <td className="pr-4 text-slate-500">{dateTime(item.firstOpen)}</td>
                <td className="text-slate-500">{dateTime(item.lastOpen)}</td>
              </tr>)}</tbody>
            </table>
          </div>
        </Card>

        <Card className="min-w-0 xl:col-span-12">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div><h2 className="text-lg font-semibold text-[#001391]">Usuarios que más abren notificaciones</h2><p className="mt-1 text-xs text-slate-500">{fmt(data.userRanking.length)} usuarios abrieron al menos una notificación.</p></div>
            {data.userRanking.length > 15 && <button onClick={() => setShowAllUsers((value) => !value)} className="cursor-pointer text-sm font-medium text-[#0c6dff]">{showAllUsers ? 'Ver menos' : `Ver los ${fmt(data.userRanking.length)}`}</button>}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b text-xs uppercase text-slate-500"><tr>
                <th className="py-3 pr-4">Teléfono</th><th className="pr-4">Banca</th><th className="pr-4">Tipo de lector</th><th className="pr-4">Plataforma</th><th className="pr-4 text-right">Aperturas</th><th className="pr-4 text-right">Notificaciones distintas</th><th>Última apertura</th>
              </tr></thead>
              <tbody>{usersToShow.map((item: any, index: number) => <tr key={`${item.phone}-${index}`} className="border-b border-slate-100">
                <td className="py-3 pr-4 font-medium">{item.phone}</td><td className="pr-4">{item.code}</td><td className="pr-4 text-slate-500">{item.readerType}</td><td className="pr-4 text-slate-500">{item.platform}</td>
                <td className="pr-4 text-right font-semibold">{fmt(item.opens)}</td><td className="pr-4 text-right">{fmt(item.notifications)}</td><td className="text-slate-500">{dateTime(item.lastOpen)}</td>
              </tr>)}</tbody>
            </table>
          </div>
        </Card>
      </div>
      <Detail detail={detail} close={() => setDetail(null)} />
    </>}
  </div>;
};
