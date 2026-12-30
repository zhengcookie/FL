import { z } from 'zod'
import type { AdminCourseItem, CoursePayload, CourseType } from '@/api/admin'

export interface CourseDrawerDefaults {
  categoryId?: number | null
  specialtyId?: number | null
  levelId?: number | null
}

export interface CourseOption {
  course_id: number
  name: string
}

export interface DirectionOption {
  id: number
  name: string
  status: number
}

export const courseSchema = z.object({
  category_id: z.string().refine((value) => value !== '' && value !== '0', '请选择课程分类'),
  specialty_id: z.string(),
  level_id: z.string(),
  name: z.string().trim().min(1, '请输入课程名称').max(50, '课程名称不超过 50 个字符'),
  course_type: z.string().refine((value): boolean => value === 'video' || value === 'illustrated', '请选择课程类型'),
  theory_hours: z.number().min(0, '不能为负').max(999, '不能超过 999'),
  practice_hours: z.number().min(0, '不能为负').max(999, '不能超过 999'),
  duration: z.number().min(0, '不能为负'),
  points_price: z.string().refine(
    (value) => value.trim() === '' || (/^\d+$/.test(value.trim()) && Number(value) >= 1),
    '积分价须为 ≥1 的整数，留空=免费'
  ),
  certificate_template_id: z.string(),
  prerequisite_course_ids: z.array(z.number()),
  description: z.string().max(500, '简介不超过 500 个字符'),
  status: z.string(),
  is_hot: z.boolean(),
  is_featured: z.boolean(),
})

export type CourseFormValues = z.infer<typeof courseSchema>

export function emptyValues(defaults: CourseDrawerDefaults): CourseFormValues {
  return {
    category_id: defaults.categoryId != null ? String(defaults.categoryId) : '',
    specialty_id: defaults.specialtyId != null ? String(defaults.specialtyId) : '0',
    level_id: defaults.levelId != null ? String(defaults.levelId) : '0',
    name: '',
    course_type: '',
    theory_hours: 0,
    practice_hours: 0,
    duration: 0,
    points_price: '',
    certificate_template_id: '0',
    prerequisite_course_ids: [],
    description: '',
    status: '1',
    is_hot: false,
    is_featured: false,
  }
}

export function valuesFromCourse(source: AdminCourseItem): CourseFormValues {
  const categoryId = source.public_state?.category?.id ?? source.category_id
  return {
    category_id: categoryId != null ? String(categoryId) : '',
    specialty_id: source.specialty_id != null ? String(source.specialty_id) : '0',
    level_id: source.level_id != null ? String(source.level_id) : '0',
    name: source.name ?? '',
    course_type: source.course_type ?? '',
    theory_hours: source.theory_hours ?? 0,
    practice_hours: source.practice_hours ?? 0,
    duration: source.duration ?? 0,
    points_price: source.points_price != null ? String(source.points_price) : '',
    certificate_template_id: source.certificate_template_id != null ? String(source.certificate_template_id) : '0',
    prerequisite_course_ids: source.prerequisite_course_ids ?? [],
    description: source.description ?? '',
    status: String(source.status ?? 1),
    is_hot: !!source.is_hot,
    is_featured: !!source.is_featured,
  }
}

export function buildPayload(values: CourseFormValues): CoursePayload {
  return {
    name: values.name.trim(),
    category_id: Number(values.category_id),
    course_type: values.course_type as CourseType,
    status: Number(values.status),
    theory_hours: values.theory_hours,
    practice_hours: values.practice_hours,
    duration: values.duration,
    points_price: values.points_price.trim() === '' ? null : Number(values.points_price.trim()),
    certificate_template_id: Number(values.certificate_template_id) || 0,
    prerequisite_course_ids: values.prerequisite_course_ids,
    description: values.description,
    is_hot: values.is_hot,
    is_featured: values.is_featured,
    specialty_id: values.specialty_id === '0' || values.specialty_id === '' ? null : Number(values.specialty_id),
    level_id: values.level_id === '0' || values.level_id === '' ? null : Number(values.level_id),
  }
}