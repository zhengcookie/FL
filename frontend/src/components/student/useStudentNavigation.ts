import { computed, type InjectionKey, type ComputedRef } from 'vue'
import { filterNavByCapability, roleNavigation, type NavItem } from '@/config/navigation'
import type { RouteName } from '@/config/pages'
import { useAuthStore } from '@/stores/auth'
import { holdsCapability } from '@/utils/authzRuntime'

type StudentLink = NavItem & { routeName: RouteName }
export const studentLinksKey: InjectionKey<ComputedRef<StudentLink[]>> = Symbol('studentLinks')

function flatten(items: NavItem[]): NavItem[] {
  return items.flatMap(item => [item, ...flatten(item.children ?? [])])
}

export function useStudentNavigation() {
  const auth = useAuthStore()
  const entries = computed(() => flatten(filterNavByCapability(roleNavigation.student, capability =>
    holdsCapability(auth.userInfo?.role, auth.capabilities, capability)
  )))
  const links = computed(() => entries.value.filter(
    (item): item is StudentLink => !!item.routeName
  ))
  const external = computed(() => entries.value.filter(item => item.externalUrl))
  return { links, external }
}
