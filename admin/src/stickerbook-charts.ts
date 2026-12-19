import type { DecorationMetrics, StickerbookMetrics } from './types';

type ChartRow = [label: string, ...counts: number[]];
const themeSeries = ['스티커 획득', '테마 완료'];
const dailySeries = ['스티커북 열람', '단어 줍기 시도', '스티커 획득'];
const number = new Intl.NumberFormat('ko-KR');

function legend(series: string[]): HTMLElement {
  const list = document.createElement('ul');
  list.className = 'sticker-chart-legend';
  for (const [index, label] of series.entries()) {
    const item = document.createElement('li');
    item.dataset.series = String(index);
    item.textContent = label;
    list.append(item);
  }
  return list;
}

function chartPanel(title: string): HTMLElement {
  const section = document.createElement('section');
  section.className = 'sticker-chart-panel';
  const heading = document.createElement('h4');
  heading.textContent = title;
  section.append(heading);
  return section;
}

function themeChart(rows: ChartRow[], title = '테마별 수집', series = themeSeries): HTMLElement {
  const section = chartPanel(title);
  section.classList.toggle('single-series', series.length === 1);
  const scale = Math.max(1, ...rows.flatMap(([, ...counts]) => counts));
  const list = document.createElement('ul');
  list.className = 'sticker-theme-bars';
  list.style.setProperty('--theme-value-width', `${number.format(scale).length}ch`);
  for (const [label, ...counts] of rows) {
    const item = document.createElement('li');
    const name = document.createElement('strong');
    name.textContent = label;
    item.append(name);
    for (const [index, count] of counts.entries()) {
      const line = document.createElement('div');
      line.className = 'sticker-theme-line';
      line.dataset.series = String(index);
      line.setAttribute('role', 'img');
      line.setAttribute('aria-label', `${series[index]} ${number.format(count)}`);
      const track = document.createElement('span');
      track.className = 'sticker-theme-track';
      track.style.setProperty('--bar-width', `${(count / scale) * 100}%`);
      const bar = document.createElement('i');
      const value = document.createElement('span');
      value.className = 'sticker-theme-value';
      value.textContent = number.format(count);
      track.append(bar, value);
      line.append(track);
      item.append(line);
    }
    list.append(item);
  }
  section.append(legend(series), list);
  return section;
}

function dailyChart(
  rows: ChartRow[],
  title = '일별 이용 · 한국 시간',
  series = dailySeries,
  units = ['회', '회', '회'],
): HTMLElement {
  const section = chartPanel(title);
  if (!rows.length) {
    const message = document.createElement('p');
    message.className = 'section-message';
    message.textContent = '이 기간에 기록된 이용이 없어요.';
    section.append(message);
    return section;
  }
  const peak = Math.max(...rows.flatMap(([, ...counts]) => counts));
  const step = Math.max(1, Math.ceil(peak / 4));
  const plot = document.createElement('div');
  plot.className = 'sticker-daily-plot';
  const axis = document.createElement('div');
  axis.className = 'sticker-daily-axis';
  axis.setAttribute('aria-hidden', 'true');
  for (const tick of [step * 4, step * 3, step * 2, step, 0]) {
    const label = document.createElement('span');
    label.textContent = number.format(tick);
    axis.append(label);
  }
  const scroll = document.createElement('div');
  scroll.className = 'sticker-daily-scroll';
  scroll.tabIndex = 0;
  scroll.setAttribute('role', 'region');
  scroll.setAttribute('aria-label', title);
  const groups = document.createElement('div');
  groups.className = 'sticker-daily-groups';
  groups.style.setProperty('--day-count', String(rows.length));
  groups.style.setProperty('--series-count', String(series.length));
  groups.style.setProperty('--label-width', `${Math.max(10, number.format(peak).length * 6)}px`);
  for (const [date, ...counts] of rows) {
    const group = document.createElement('div');
    group.className = 'sticker-daily-group';
    const bars = document.createElement('div');
    bars.className = 'sticker-daily-bars';
    const description = counts
      .map((count, index) => `${series[index]} ${number.format(count)}${units[index]}`)
      .join(', ');
    bars.title = `${date} · ${description}`;
    bars.setAttribute('role', 'img');
    bars.setAttribute('aria-label', bars.title);
    for (const [index, count] of counts.entries()) {
      const bar = document.createElement('span');
      bar.dataset.series = String(index);
      bar.style.height = `${(count / (step * 4)) * 100}%`;
      const value = document.createElement('span');
      value.className = 'chart-value';
      value.textContent = number.format(count);
      bar.append(value);
      bars.append(bar);
    }
    const label = document.createElement('span');
    label.textContent = date.slice(5);
    group.append(bars, label);
    groups.append(group);
  }
  scroll.append(groups);
  plot.append(axis, scroll);
  section.append(legend(series), plot);
  return section;
}

function datedRows<T extends { date: string }>(
  data: T[],
  days: number,
  updatedAt: string,
  counts: (item: T | undefined) => number[],
): ChartRow[] {
  const byDate = new Map(data.map((day) => [day.date, day]));
  const today = new Date(Date.parse(updatedAt) + 9 * 60 * 60 * 1000);
  return data.length
    ? Array.from({ length: days }, (_, index) => {
        const date = new Date(today);
        date.setUTCDate(today.getUTCDate() - days + index + 1);
        const key = date.toISOString().slice(0, 10);
        return [key, ...counts(byDate.get(key))];
      })
    : [];
}

export function stickerbookCharts(data: StickerbookMetrics, days: number, updatedAt: string) {
  const charts = document.createElement('div');
  charts.className = 'stickerbook-charts';
  const themes: ChartRow[] = data.themes.map(({ name, acquisitions, completions }) => [
    name,
    acquisitions,
    completions,
  ]);
  const daily = datedRows(data.daily, days, updatedAt, (counts) => [
    counts?.opens ?? 0,
    counts?.attempts ?? 0,
    counts?.acquisitions ?? 0,
  ]);
  charts.append(themeChart(themes), dailyChart(daily));
  return charts;
}

export function decorationCharts(data: DecorationMetrics, days: number, updatedAt: string) {
  const charts = document.createElement('div');
  charts.className = 'stickerbook-charts';
  const themes: ChartRow[] = data.themes.map(({ name, placements }) => [name, placements]);
  const daily = datedRows(data.daily, days, updatedAt, (counts) => [
    counts?.installs ?? 0,
    counts?.placements ?? 0,
  ]);
  charts.append(
    themeChart(themes, '테마별 배치', ['스티커 배치']),
    dailyChart(
      daily,
      '일별 웹꾸 이용 · 한국 시간',
      ['웹꾸 이용 브라우저', '스티커 배치'],
      ['개', '회'],
    ),
  );
  return charts;
}
