import {
  Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import type { AdminCourseStat } from '@/api/admin'

const TOOLTIP_STYLE = {
  backgroundColor: 'var(--popover)',
  borderColor: 'var(--border)',
  borderRadius: 8,
  fontSize: 12,
  color: 'var(--popover-foreground)',
}
const LABEL_STYLE = { color: 'var(--popover-foreground)', fontSize: 12 }
const AXIS_TICK = { fontSize: 11, fill: 'var(--muted-foreground)' }

function shortName(name: string): string {
  const label = name || '未命名课程'
  return label.length > 8 ? label.slice(0, 8) + '...' : label
}

function progressColor(progress: number): string {
  if (progress >= 100) return 'var(--success)'
  if (progress >= 60) return 'var(--chart-1)'
  if (progress >= 30) return 'var(--warning)'
  return 'var(--destructive)'
}

/** 课程学习热度排行：学习人数与学习时长（分钟）双轴柱图，数据只来自 getStatistics。 */
export function CourseHeatChart({ rows }: { rows: AdminCourseStat[] }) {
  const data = [...rows]
    .sort((a, b) => (b.study_count ?? 0) - (a.study_count ?? 0))
    .map((course) => ({
      name: shortName(course.name),
      studyCount: course.study_count ?? 0,
      duration: course.total_duration ?? 0,
    }))
  return (
    <div className='h-[300px] w-full min-w-0'>
      <ResponsiveContainer width='100%' height='100%'>
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
          <CartesianGrid strokeDasharray='3 3' stroke='var(--border)' vertical={false} />
          <XAxis dataKey='name' tick={AXIS_TICK} angle={-20} textAnchor='end' height={64} interval={0} />
          <YAxis yAxisId='left' tick={AXIS_TICK} width={44} />
          <YAxis yAxisId='right' orientation='right' tick={AXIS_TICK} width={52} />
          <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={LABEL_STYLE} cursor={{ fill: 'var(--muted)' }} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar yAxisId='left' dataKey='studyCount' name='学习人数' fill='var(--chart-1)' radius={[4, 4, 0, 0]} maxBarSize={28} />
          <Bar yAxisId='right' dataKey='duration' name='学习时长(分钟)' fill='var(--chart-2)' radius={[4, 4, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** 课程平均进度对比：阈值配色，纵轴固定 0-100。 */
export function CourseProgressChart({ rows }: { rows: AdminCourseStat[] }) {
  const data = rows.map((course) => ({
    name: shortName(course.name),
    progress: Math.round((course.avg_progress ?? 0) * 100) / 100,
  }))
  return (
    <div className='h-[300px] w-full min-w-0'>
      <ResponsiveContainer width='100%' height='100%'>
        <BarChart data={data} margin={{ top: 20, right: 8, bottom: 4, left: 0 }}>
          <CartesianGrid strokeDasharray='3 3' stroke='var(--border)' vertical={false} />
          <XAxis dataKey='name' tick={AXIS_TICK} angle={-20} textAnchor='end' height={64} interval={0} />
          <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={AXIS_TICK} width={44} />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            labelStyle={LABEL_STYLE}
            cursor={{ fill: 'var(--muted)' }}
            formatter={(value) => [`${value}%`, '平均进度']}
          />
          <Bar dataKey='progress' radius={[4, 4, 0, 0]} maxBarSize={36}>
            <LabelList
              dataKey='progress'
              position='top'
              formatter={(value: unknown) => `${value}%`}
              style={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
            />
            {data.map((entry, index) => (
              <Cell key={index} fill={progressColor(entry.progress)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
