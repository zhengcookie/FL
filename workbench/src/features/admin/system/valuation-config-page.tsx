import { useState } from 'react'
import { useIsFetching, useQueryClient } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import { Page, PageHeader } from '@/components/page'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'
import { AlgorithmParamsTab } from './algorithm-params-tab'
import { OriginalPricesTab } from './original-prices-tab'
import { ALGORITHM_QUERY_KEY, ORIGINAL_PRICES_QUERY_KEY } from './valuation-queries'

type TabValue = 'originalPrices' | 'algorithm'

export function ValuationConfigPage() {
  const [activeTab, setActiveTab] = useState<TabValue>('originalPrices')
  const queryClient = useQueryClient()
  const fetching = useIsFetching({ queryKey: ['valuation'] }) > 0

  function onRefresh() {
    const key = activeTab === 'originalPrices' ? ORIGINAL_PRICES_QUERY_KEY : ALGORITHM_QUERY_KEY
    void queryClient.invalidateQueries({ queryKey: key })
  }

  return (
    <Page>
      <PageHeader
        title='残值评估配置'
        actions={
          <Button variant='outline' onClick={onRefresh} disabled={fetching}>
            <RefreshCw className={cn(fetching && 'animate-spin')} data-icon='inline-start' />
            刷新当前
          </Button>
        }
      />
      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as TabValue)}>
        <TabsList>
          <TabsTrigger value='originalPrices'>原价表</TabsTrigger>
          <TabsTrigger value='algorithm'>算法参数</TabsTrigger>
        </TabsList>
        <TabsContent value='originalPrices' forceMount hidden={activeTab !== 'originalPrices'}>
          <OriginalPricesTab />
        </TabsContent>
        <TabsContent value='algorithm' forceMount hidden={activeTab !== 'algorithm'}>
          <AlgorithmParamsTab active={activeTab === 'algorithm'} />
        </TabsContent>
      </Tabs>
    </Page>
  )
}
