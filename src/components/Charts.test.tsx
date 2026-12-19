import { describe, it, expect } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import { LazyArea, LazyAreaChart, LazyBar, LazyBarChart, LazyXAxis } from './Charts'

const data = [{ label: 'Jan', value: 2 }, { label: 'Feb', value: 5 }, { label: 'Mar', value: 3 }]

describe('lazy chart wrappers', () => {
  it('draws the line of an area chart', async () => {
    const { container } = render(
      <LazyAreaChart width={300} height={200} data={data}>
        <LazyXAxis dataKey="label" />
        <LazyArea dataKey="value" isAnimationActive={false} />
      </LazyAreaChart>,
    )
    await waitFor(() => expect(container.querySelector('path.recharts-area-curve')).not.toBeNull(), { timeout: 15000 })
    expect(container.querySelectorAll('.recharts-xAxis').length).toBe(1)
  }, 20000)

  it('draws the bars of a bar chart, and skips parts that are switched off', async () => {
    const showAxis = false
    const { container } = render(
      <LazyBarChart width={300} height={200} data={data}>
        {showAxis && <LazyXAxis dataKey="label" />}
        <LazyBar dataKey="value" isAnimationActive={false} />
      </LazyBarChart>,
    )
    await waitFor(() => expect(container.querySelectorAll('.recharts-bar-rectangle').length).toBe(3), { timeout: 15000 })
    expect(container.querySelectorAll('.recharts-xAxis').length).toBe(0)
  }, 20000)
})
