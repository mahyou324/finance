'use client';

import { Bar, BarChart, CartesianGrid, XAxis, YAxis, Tooltip, Legend } from 'recharts';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  ChartContainer,
  ChartTooltipContent,
  type ChartConfig,
  ChartLegendContent,
} from '@/components/ui/chart';

const defaultData = [
  { month: 'Jan', revenue: 0, expenses: 0 },
  { month: 'Fév', revenue: 0, expenses: 0 },
  { month: 'Mar', revenue: 0, expenses: 0 },
  { month: 'Avr', revenue: 0, expenses: 0 },
  { month: 'Mai', revenue: 0, expenses: 0 },
  { month: 'Juin', revenue: 0, expenses: 0 },
];

const chartConfig = {
  revenue: {
    label: 'Revenu',
    color: 'hsl(var(--chart-1))',
  },
  expenses: {
    label: 'Dépenses',
    color: 'hsl(var(--chart-2))',
  },
} satisfies ChartConfig;

type RevenueChartProps = {
  data?: { month: string; revenue: number; expenses: number }[];
};

export function RevenueChart({ data }: RevenueChartProps) {
  const chartData = data || defaultData;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Revenus vs Dépenses</CardTitle>
        <CardDescription>6 derniers mois (en DZD)</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-80 w-full">
          <BarChart data={chartData} accessibilityLayer>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="month"
              tickLine={false}
              tickMargin={10}
              axisLine={false}
              tickFormatter={(value) => value.slice(0, 3)}
            />
            <YAxis
              tickFormatter={(value) => `${Number(value) / 1000000}M`}
              tickLine={false}
              axisLine={false}
              width={80}
            />
            <Tooltip
              cursor={false}
              content={<ChartTooltipContent
                formatter={(value) => new Intl.NumberFormat('fr-DZ', { style: 'currency', currency: 'DZD' }).format(Number(value))}
                indicator="dot"
              />}
            />
            <Legend content={<ChartLegendContent />} />
            <Bar dataKey="revenue" fill="var(--color-revenue)" radius={4} />
            <Bar dataKey="expenses" fill="var(--color-expenses)" radius={4} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
