import type { UseFormReturn } from 'react-hook-form'
import type { CertificateTemplate } from '@/api/training'
import { Checkbox } from '@/components/ui/checkbox'
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { PrerequisitePicker } from './course-prerequisite-picker'
import type { CourseFormValues, CourseOption, DirectionOption } from './course-drawer-schema'

export function CourseDrawerFormFields({
  form,
  categoryOptions,
  directions,
  levels,
  certificateTemplates,
  courseOptions,
  courseId,
  onSearchCourses,
}: {
  form: UseFormReturn<CourseFormValues>
  categoryOptions: { value: string; label: string }[]
  directions: DirectionOption[]
  levels: DirectionOption[]
  certificateTemplates: CertificateTemplate[]
  courseOptions: CourseOption[]
  courseId: number | null
  onSearchCourses: (keyword: string) => void
}) {
  return (
    <>
      <div className='grid gap-4 sm:grid-cols-2'>
        <FormField
          control={form.control}
          name='category_id'
          render={({ field }) => (
            <FormItem>
              <FormLabel>课程分类</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger className='w-full'>
                    <SelectValue placeholder='请选择课程分类' />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectGroup>
                    {categoryOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='name'
          render={({ field }) => (
            <FormItem>
              <FormLabel>课程名称</FormLabel>
              <FormControl>
                <Input placeholder='课程名称' maxLength={50} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='specialty_id'
          render={({ field }) => (
            <FormItem>
              <FormLabel>所属方向</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value='0'>未关联方向</SelectItem>
                    {directions.map((direction) => (
                      <SelectItem key={direction.id} value={String(direction.id)}>
                        {direction.name}{direction.status === 0 ? '（停用）' : ''}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
                <FormControl>
                  <SelectTrigger className='w-full'><SelectValue /></SelectTrigger>
                </FormControl>
              </Select>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='level_id'
          render={({ field }) => (
            <FormItem>
              <FormLabel>课程等级</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value='0'>未关联等级</SelectItem>
                    {levels.map((level) => (
                      <SelectItem key={level.id} value={String(level.id)}>
                        {level.name}{level.status === 0 ? '（停用）' : ''}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
                <FormControl>
                  <SelectTrigger className='w-full'><SelectValue /></SelectTrigger>
                </FormControl>
              </Select>
            </FormItem>
          )}
        />
      </div>

      <FormField
        control={form.control}
        name='course_type'
        render={({ field }) => (
          <FormItem>
            <FormLabel>课程类型</FormLabel>
            <FormControl>
              <RadioGroup value={field.value} onValueChange={field.onChange} className='flex flex-wrap gap-4'>
                <div className='flex items-center gap-2'>
                  <RadioGroupItem value='video' id='course-type-video' />
                  <Label htmlFor='course-type-video'>视频课程</Label>
                </div>
                <div className='flex items-center gap-2'>
                  <RadioGroupItem value='illustrated' id='course-type-illustrated' />
                  <Label htmlFor='course-type-illustrated'>图文课程（含 PPT）</Label>
                </div>
              </RadioGroup>
            </FormControl>
            <FormDescription>
              公开目录按类型分流。一门课的章节内容必须同质：视频课不能放图文章节，反之亦然。
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />

      <div className='grid gap-4 sm:grid-cols-2'>
        <FormField
          control={form.control}
          name='theory_hours'
          render={({ field }) => (
            <FormItem>
              <FormLabel>理论学时</FormLabel>
              <FormControl>
                <Input
                  type='number'
                  min={0}
                  max={999}
                  value={Number.isFinite(field.value) ? field.value : 0}
                  onChange={(event) => field.onChange(event.target.value === '' ? 0 : Number(event.target.value))}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='practice_hours'
          render={({ field }) => (
            <FormItem>
              <FormLabel>实操学时</FormLabel>
              <FormControl>
                <Input
                  type='number'
                  min={0}
                  max={999}
                  value={Number.isFinite(field.value) ? field.value : 0}
                  onChange={(event) => field.onChange(event.target.value === '' ? 0 : Number(event.target.value))}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='duration'
          render={({ field }) => (
            <FormItem>
              <FormLabel>课程时长（分钟）</FormLabel>
              <FormControl>
                <Input
                  type='number'
                  min={0}
                  step={10}
                  value={Number.isFinite(field.value) ? field.value : 0}
                  onChange={(event) => field.onChange(event.target.value === '' ? 0 : Number(event.target.value))}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='points_price'
          render={({ field }) => (
            <FormItem>
              <FormLabel>积分兑换价</FormLabel>
              <FormControl>
                <Input placeholder='留空 = 免费' inputMode='numeric' {...field} />
              </FormControl>
              <FormDescription>留空 = 免费</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <FormField
        control={form.control}
        name='certificate_template_id'
        render={({ field }) => (
          <FormItem>
            <FormLabel>证书模板</FormLabel>
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value='0'>不关联</SelectItem>
                  {certificateTemplates.map((template) => (
                    <SelectItem key={template.id} value={String(template.id)}>{template.name}</SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
              <FormControl>
                <SelectTrigger className='w-full'><SelectValue /></SelectTrigger>
              </FormControl>
            </Select>
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name='prerequisite_course_ids'
        render={({ field }) => (
          <FormItem>
            <FormLabel>前置课程</FormLabel>
            <PrerequisitePicker
              value={field.value}
              onChange={field.onChange}
              options={courseOptions}
              excludeId={courseId}
              onSearch={onSearchCourses}
            />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name='description'
        render={({ field }) => (
          <FormItem>
            <FormLabel>课程简介</FormLabel>
            <FormControl>
              <Textarea rows={2} maxLength={500} {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name='status'
        render={({ field }) => (
          <FormItem>
            <FormLabel>上架状态</FormLabel>
            <FormControl>
              <RadioGroup value={field.value} onValueChange={field.onChange} className='flex gap-4'>
                <div className='flex items-center gap-2'>
                  <RadioGroupItem value='1' id='course-status-on' />
                  <Label htmlFor='course-status-on'>上架</Label>
                </div>
                <div className='flex items-center gap-2'>
                  <RadioGroupItem value='0' id='course-status-off' />
                  <Label htmlFor='course-status-off'>下架</Label>
                </div>
              </RadioGroup>
            </FormControl>
          </FormItem>
        )}
      />

      <div className='grid gap-3 sm:grid-cols-2'>
        <FormField
          control={form.control}
          name='is_hot'
          render={({ field }) => (
            <FormItem className='flex items-center gap-2 space-y-0'>
              <FormControl>
                <Checkbox checked={field.value} onCheckedChange={(checked) => field.onChange(checked === true)} />
              </FormControl>
              <FormLabel className='font-normal'>热门</FormLabel>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='is_featured'
          render={({ field }) => (
            <FormItem className='flex items-center gap-2 space-y-0'>
              <FormControl>
                <Checkbox checked={field.value} onCheckedChange={(checked) => field.onChange(checked === true)} />
              </FormControl>
              <FormLabel className='font-normal'>精品</FormLabel>
            </FormItem>
          )}
        />
      </div>
    </>
  )
}